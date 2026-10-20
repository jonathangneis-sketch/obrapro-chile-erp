import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { randomBytes } from "crypto";
import { json } from "@/lib/portal/perfil/respuesta";
import {
  etiquetaTipoDenuncia,
  notificarDenunciaKarinRecibida,
} from "@/lib/services/email/leyKarin";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { fechaCorta } from "@/lib/portal/fechas";

export const runtime = "nodejs";

const LIMITE_DENUNCIA = { maxRequests: 5, windowMs: 60_000 };

/**
 * GET /api/portal/ley-karin
 *
 * Datos para la pantalla:
 * 1. Enlace al canal interno (`/denuncia-karin?org=…`).
 * 2. Si se pasa `?token=KARIN-AAAA-XXXXX`, devuelve el estado público de la denuncia.
 * 3. Si no hay token, incluye las denuncias no anónimas del trabajador para consulta directa.
 */
export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  // Consulta puntual por código de seguimiento (anónimo o con sesión)
  if (token) {
    const limpio = token.trim().toUpperCase();
    if (!/^KARIN-\d{4}-[A-Z0-9]{5,12}$/.test(limpio)) {
      return json({
        ok: true,
        consulta: null,
        error: "Formato de código inválido (debe ser KARIN-AAAA-XXXXX).",
      });
    }

    const db = adminDb();
    const snap = await db
      .collection("denuncias_karin")
      .where("tokenSeguimiento", "==", limpio)
      .limit(1)
      .get();

    if (snap.empty) {
      return json({ ok: true, consulta: null, noEncontrado: true });
    }

    const doc = snap.docs[0].data();
    const orgDoc =
      (doc.organizationId as string | undefined) ??
      (doc.organizacionId as string | undefined);
    if (orgDoc && orgDoc !== sesion.organizationId) {
      // Aislamiento multitenant estricto
      return json({ ok: true, consulta: null, noEncontrado: true });
    }

    const estadoPublico =
      (doc.estadoPublico as string | undefined) || "recibida";
    return json({
      ok: true,
      consulta: {
        tokenSeguimiento: limpio,
        estadoPublico,
        tipo: (doc.tipo as string) || "acoso_laboral",
        tipoLabel: etiquetaTipoDenuncia(
          (doc.tipo as string) || "acoso_laboral",
        ),
        fecha: doc.fechaDenuncia ? fechaCorta(doc.fechaDenuncia) : null,
      },
    });
  }

  // Carga general de la pantalla
  const db = adminDb();
  let misDenuncias: {
    id: string;
    tokenSeguimiento: string;
    tipo: string;
    tipoLabel: string;
    estadoPublico: string;
    fecha: string;
  }[] = [];

  try {
    const snapPropias = await db
      .collection("denuncias_karin")
      .where("organizationId", "==", sesion.organizationId)
      .where("denuncianteId", "==", sesion.trabajadorId)
      .limit(10)
      .get();

    misDenuncias = snapPropias.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          tokenSeguimiento: (data.tokenSeguimiento as string) || "",
          tipo: (data.tipo as string) || "acoso_laboral",
          tipoLabel: etiquetaTipoDenuncia(
            (data.tipo as string) || "acoso_laboral",
          ),
          estadoPublico: (data.estadoPublico as string) || "recibida",
          fecha: fechaCorta(data.fechaDenuncia),
        };
      })
      .filter((d) => Boolean(d.tokenSeguimiento));
  } catch {
    // Si la colección no existe o no tiene registros, no interrumpe
  }

  return json({
    ok: true,
    canalInternoUrl: `/denuncia-karin?org=${encodeURIComponent(sesion.organizationId)}`,
    misDenuncias,
  });
}

const TIPOS_VALIDOS = [
  "acoso_laboral",
  "acoso_sexual",
  "violencia_trabajo",
] as const;

function generarTokenSeguimiento(): string {
  const anio = new Date().getFullYear();
  // Criptográficamente aleatorio (mismo formato que el canal público): el
  // código es la única llave de consulta del denunciante, no debe ser adivinable.
  const azar = randomBytes(5).toString("hex").toUpperCase();
  return `KARIN-${anio}-${azar}`;
}

/**
 * ⚠ CORREGIDO: esta ruta escribía en `denuncias_ley_karin` con una forma de
 * datos propia (`{ denunciante, incidente: {...} }`, sin token de
 * seguimiento). El resto del sistema — el panel de RRHH
 * (`dashboard/rrhh/ley-karin`) y el seguimiento público por token
 * (`/denuncia-karin`) — lee de `denuncias_karin` con la forma `DenunciaKarin`.
 * Con la colección equivocada, una denuncia enviada desde el portal quedaba
 * invisible para RRHH: parecía funcionar pero nadie la veía. Ahora escribe en
 * la colección canónica, con el mismo contrato, y genera el mismo formato de
 * token (`KARIN-AAAA-XXXXX`) que usa el canal público — así el trabajador
 * puede consultar el estado sin volver a iniciar sesión.
 */
export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(
    `ley-karin-portal:${sesion.uid}`,
    LIMITE_DENUNCIA,
  );
  if (!limite.allowed) {
    return json(
      { error: "Demasiados envíos seguidos. Espera un minuto." },
      429,
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) ?? {};
    const { tipo, anonima, denunciadoNombre, denunciadoCargo, descripcion } =
      body;

    if (typeof descripcion !== "string" || !descripcion.trim()) {
      return json({ error: "Falta la descripción de los hechos." }, 400);
    }
    if (!tipo || !TIPOS_VALIDOS.includes(tipo)) {
      return json({ error: "Falta el tipo de denuncia." }, 400);
    }

    const esAnonima = anonima !== false;
    const db = adminDb();

    // Aunque sea anónima para RRHH, se guarda igual el trabajadorId internamente
    // NO — a propósito no se guarda: ver criterio de `denuncianteId` más abajo.
    let denuncianteExtra: Record<string, string> = {};
    if (!esAnonima) {
      const trabajadorSnap = await db
        .collection("trabajadores")
        .doc(sesion.trabajadorId)
        .get();
      const td = trabajadorSnap.data();
      denuncianteExtra = {
        denuncianteNombre: `${td?.nombres ?? ""} ${td?.apellidos ?? ""}`.trim(),
        denuncianteRut: td?.rut ?? "",
        denuncianteEmail: td?.emailEmpresa ?? td?.emailPersonal ?? "",
      };
    }

    const tokenSeguimiento = generarTokenSeguimiento();

    const docRef = await db.collection("denuncias_karin").add({
      organizacionId: sesion.organizationId,
      organizationId: sesion.organizationId,
      tipo,
      anonima: esAnonima,
      tokenSeguimiento,
      estadoPublico: "recibida",
      // Opcional si es anónima — mismo criterio que el canal público.
      denuncianteId: esAnonima ? null : sesion.trabajadorId,
      ...denuncianteExtra,
      denunciadoNombre:
        typeof denunciadoNombre === "string" ? denunciadoNombre.trim() : "",
      denunciadoCargo:
        typeof denunciadoCargo === "string" ? denunciadoCargo.trim() : "",
      descripcion: descripcion.trim(),
      testigos: [],
      evidenciaUrls: [],
      estado: "ingresada",
      medidasResguardo: "",
      fechaDenuncia: FieldValue.serverTimestamp(),
      registradoPor: esAnonima ? "auto" : sesion.trabajadorId,
      canal: "portal_trabajador",
    });

    // ── Aviso a RRHH ─────────────────────────────────────────────────────────
    // La Ley 21.719 obliga a la empresa a accionar dentro de 3 días hábiles
    // desde la denuncia. El aviso va en el MISMO instante en que la denuncia
    // queda registrada: un correo que llega al día siguiente ya come un día
    // de plazo legal.
    //
    // Si el correo falla, la denuncia YA quedó guardada y el panel de RRHH la
    // muestra igual: el aviso es una ayuda, no la condición para que el hecho
    // quede registrado.
    const orgSnap = await db
      .collection("organizaciones")
      .doc(sesion.organizationId)
      .get();
    const orgData = orgSnap.exists ? orgSnap.data() : undefined;
    const emailRRHH: string | null =
      (typeof orgData?.emailRrhh === "string" && orgData.emailRrhh.trim()) ||
      (typeof orgData?.emailContacto === "string" &&
        orgData.emailContacto.trim()) ||
      (typeof orgData?.emailAdmin === "string" && orgData.emailAdmin.trim()) ||
      null;

    if (emailRRHH) {
      try {
        await notificarDenunciaKarinRecibida({
          destinatario: emailRRHH,
          empresaNombre:
            orgData?.razonSocial ?? orgData?.nombre ?? "tu empresa",
          tipoLabel: etiquetaTipoDenuncia(tipo),
          tokenSeguimiento,
          descripcion: descripcion.trim(),
          anonima: esAnonima,
          fecha: fechaCorta(new Date()),
          panelUrl: `${resolverAppOrigin(request)}/dashboard/rrhh/ley-karin`,
        });
      } catch (err) {
        console.error("[api/portal/ley-karin] Error notificando a RRHH:", err);
      }
    } else {
      console.warn(
        `[api/portal/ley-karin] organización ${sesion.organizationId} sin correo de RRHH configurado (emailRrhh/emailContacto/emailAdmin) — nadie fue notificado.`,
      );
    }

    return json({ ok: true, id: docRef.id, tokenSeguimiento });
  } catch (error) {
    console.error("[api/portal/ley-karin POST] Error:", error);
    return json({ error: "No se pudo enviar la denuncia." }, 500);
  }
}
