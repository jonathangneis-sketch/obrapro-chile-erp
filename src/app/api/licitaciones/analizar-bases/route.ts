import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifyRequestAuth, denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { extraerPaginasPdf } from "@/lib/ai/asistentes/documentos";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  analizarBasesConIA,
  hashTextoBases,
  MAX_CHARS_TEXTO_GUARDADO,
  MIN_CHARS_TEXTO_VALIDO,
} from "@/lib/services/licitacionBasesAiService";
import { modeloActual } from "@/lib/ai/asistentes/gemini";
import { getActivePlan } from "@/lib/services/planService";
import { consumirCuotaIA, devolverCuotaIA } from "@/lib/ai/asistentes/cuota";
import { SUBCOL_ANALISIS } from "@/lib/domain/licitaciones/analisisBasesOrg";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";

/** Slug con que se cuenta esta ruta en `uso_ia/{mes}.porAsistente`. */
const ASISTENTE_CUOTA = "bases-licitacion";

/**
 * POST /api/licitaciones/analizar-bases
 *
 * Recibe el PDF de bases de una licitación (subido manualmente por el
 * usuario — ver comentario en licitacionBasesAiService.ts sobre por qué no
 * se puede auto-descargar desde la API de Mercado Público), extrae su texto
 * y genera un análisis real con Gemini: resumen ejecutivo, red flags,
 * checklist de habilitantes y criterios de evaluación.
 *
 * ── SEC-04 (auditoría 11-dic-2026) ───────────────────────────────────────────
 * El resultado se guarda POR ORGANIZACIÓN en
 * `organizaciones/{orgId}/analisis_licitaciones/{licitacionId}`, NUNCA en el
 * documento global `licitaciones/{id}`. Ese documento es un catálogo que ven
 * todas las organizaciones: antes, cualquier organización con IA podía subir un
 * PDF falso y dejar su "resumen" y sus "banderas rojas" como las que veían las
 * demás empresas que evalúan la misma licitación (y texto arbitrario que luego
 * leerían otros asistentes). Ahora lo escrito por una organización solo lo ve
 * ella (lo lee `getAnalisisBases`, en `actions/licitacionesSeguimiento.ts`).
 * El documento global solo lo escribe la sincronización con Mercado Público.
 *
 * FormData: { licitacionId: string, file: File (PDF), forzar?: "true" }
 * Devuelve: { ok, cached, analisis }
 */
export const runtime = "nodejs";
export const maxDuration = 60;

const COL_LICITACIONES = "licitaciones";
const MAX_BYTES_PDF = 15 * 1024 * 1024; // 15 MB — igual criterio que uploadDocumentoEmpresa

export async function POST(req: Request) {
  // ── Auth ─────────────────────────────────────────────────────────────────
  // Gasta cuota de IA: una sesión revocada no debe poder seguir usándola.
  const auth = await verifyRequestAuth(req, { comprobarRevocacion: true });
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;

  const forbidden = denyIfSinEscritura(auth, "licitaciones");
  if (forbidden) return forbidden;

  // ── Rate limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`bases-ia:${auth.uid}:${ip}`, RATE_LIMIT_CONFIGS.BASES_IA);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Demasiadas solicitudes. Intenta de nuevo en ${Math.ceil(rl.resetInMs / 1000)} segundos.` },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rl.resetInMs / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  try {
    const formData = await req.formData();
    const licitacionId = String(formData.get("licitacionId") ?? "").trim();
    const forzar = String(formData.get("forzar") ?? "") === "true";
    const file = formData.get("file") as File | null;

    if (!licitacionId) {
      return NextResponse.json({ error: "Falta licitacionId." }, { status: 400 });
    }
    // Es un id de documento: sin separadores de ruta ni largos absurdos.
    if (licitacionId.length > 200 || licitacionId.includes("/")) {
      return NextResponse.json({ error: "licitacionId inválido." }, { status: 400 });
    }
    if (!file) {
      return NextResponse.json({ error: "Falta el archivo de bases (PDF)." }, { status: 400 });
    }
    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: `Solo se aceptan archivos PDF (recibido: ${file.type || "desconocido"}).` },
        { status: 415 },
      );
    }
    if (file.size > MAX_BYTES_PDF) {
      return NextResponse.json(
        { error: "El PDF supera el límite de 15 MB." },
        { status: 413 },
      );
    }

    const db = adminDb();
    const licRef = db.collection(COL_LICITACIONES).doc(licitacionId);
    const licSnap = await licRef.get();
    if (!licSnap.exists) {
      return NextResponse.json({ error: "Licitación no encontrada." }, { status: 404 });
    }

    // Análisis de ESTA organización (nunca el del documento global).
    const orgId = auth.organizationId ?? `org_${auth.uid}`;
    const analisisRef = db
      .collection("organizaciones")
      .doc(orgId)
      .collection(SUBCOL_ANALISIS)
      .doc(licitacionId);
    const analisisPrevio = (await analisisRef.get()).data() ?? {};

    // ── Extraer texto del PDF ────────────────────────────────────────────
    // `extraerPaginasPdf` copia a un Uint8Array plano antes de parsear:
    // pdf-parse (pdf.js 1.x) con un Buffer de Node falla en frío ("bad XRef
    // entry") o devuelve páginas vacías. No pasar el Buffer directo.
    const bytes = new Uint8Array(await file.arrayBuffer());
    let texto: string;
    try {
      // Sin tope práctico de páginas: el límite real es MAX_BYTES_PDF (15 MB).
      const paginas = await extraerPaginasPdf(bytes, { maxPaginas: 2000, maxBytes: MAX_BYTES_PDF });
      texto = paginas
        .map((p) => p.texto)
        .join("\n\n")
        .trim();
    } catch {
      return NextResponse.json(
        { error: "No se pudo leer el PDF. ¿Está dañado o protegido con contraseña?" },
        { status: 422 },
      );
    }

    if (texto.length < MIN_CHARS_TEXTO_VALIDO) {
      // Caso típico: PDF escaneado sin capa de texto (OCR pendiente — fuera
      // de alcance de este patch, ver CHANGELOG).
      return NextResponse.json(
        {
          error:
            "El PDF no contiene texto extraíble (parece un documento escaneado). Sube una versión con texto seleccionable.",
        },
        { status: 422 },
      );
    }

    const hash = hashTextoBases(texto);
    const yaAnalizado = analisisPrevio.analisisIA?.hashTexto === hash;

    if (yaAnalizado && !forzar) {
      return NextResponse.json({
        ok: true,
        cached: true,
        analisis: {
          resumenIA: analisisPrevio.resumenIA,
          redFlags: analisisPrevio.redFlags ?? [],
          habilitantes: analisisPrevio.habilitantes ?? [],
          criteriosEvaluacion: analisisPrevio.criteriosEvaluacion ?? [],
        },
        analisisIA: analisisPrevio.analisisIA,
      });
    }

    // Plan con IA + cuota mensual (IA-03). Solo se descuenta cuando de verdad
    // se va a llamar al modelo (el resultado en caché de arriba no cuesta), y
    // se devuelve si el modelo falla. Sin organización en el claim se usa la
    // organización personal, que no tiene plan con IA (402).
    const parametrosCuota = { organizationId: orgId, asistente: ASISTENTE_CUOTA, uid: auth.uid };
    try {
      const plan = await getActivePlan(orgId);
      await consumirCuotaIA({ ...parametrosCuota, plan });
    } catch (err) {
      if (err instanceof ErrorAsistente) {
        return NextResponse.json(
          { error: err.message, upgrade: err.codigo === "plan_sin_ia" || undefined },
          { status: err.status },
        );
      }
      throw err;
    }

    let analisis: Awaited<ReturnType<typeof analizarBasesConIA>>;
    try {
      analisis = await analizarBasesConIA(texto);
    } catch (err) {
      await devolverCuotaIA(parametrosCuota);
      throw err;
    }
    const analisisIA = {
      generadoEn: new Date().toISOString(),
      modelo: analisis.modeloUsado ?? modeloActual(),
      hashTexto: hash,
      generadoPorUid: auth.uid,
    };

    await analisisRef.set(
      {
        organizationId: orgId,
        licitacionId,
        actualizadoEn: new Date().toISOString(),
        basesExtraidas: true,
        textoBases: texto.slice(0, MAX_CHARS_TEXTO_GUARDADO),
        resumenIA: analisis.resumenIA,
        redFlags: analisis.redFlags,
        habilitantes: analisis.habilitantes,
        // Solo pisar criteriosEvaluacion si la IA encontró alguno explícito
        // en las bases — no borrar criterios que el usuario haya cargado
        // manualmente en la pestaña "Criterios" con un arreglo vacío.
        ...(analisis.criteriosEvaluacion.length > 0
          ? { criteriosEvaluacion: analisis.criteriosEvaluacion }
          : {}),
        analisisIA,
      },
      { merge: true },
    );

    return NextResponse.json({ ok: true, cached: false, analisis, analisisIA });
  } catch (error) {
    console.error("[analizar-bases] Error:", error);
    return NextResponse.json(
      { error: "Error interno al analizar las bases." },
      { status: 500 },
    );
  }
}
