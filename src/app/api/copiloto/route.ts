/**
 * OBRAPRO CHILE — API: Copiloto IA
 * POST /api/copiloto
 * Body: { proyectoId, message, action? }  (la organizacion sale del JWT)
 *
 * ✅ Gemini 2.5 Flash — streaming SSE
 * ✅ Context builder: lee Firestore (presupuesto, APUs, partes, RDIs, pagos)
 * ✅ Health score calculado server-side
 * ✅ Rate limit 30 req/hora por IP · Auth Firebase · Sanitización
 *
 * Requiere: GEMINI_API_KEY en .env.local
 * Obtener gratis: https://aistudio.google.com/apikey
 */

import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";
import { NextRequest } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  checkRateLimitAsync,
  rateLimitHeaders,
} from "@/lib/security/rateLimit";
import {
  sanitizeString,
  sanitizeFirestoreValue,
} from "@/lib/security/sanitize";
import {
  getClientIP,
  rateLimitedResponse,
  badRequestResponse,
} from "@/lib/security/apiAuth";
// 🔐 Verificación criptográfica real del JWT de Firebase (reemplaza hasValidSession)
import { denyIfSinEscritura, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  modelosCandidatos,
  debeProbarOtroModelo,
  TIMEOUT_POR_MODELO_MS,
} from "@/lib/ai/asistentes/gemini";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";
import { consumirCuotaIA, devolverCuotaIA } from "@/lib/ai/asistentes/cuota";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";

/** Slug con que se cuenta el copiloto de obra en `uso_ia/{mes}.porAsistente`. */
const ASISTENTE_CUOTA = "copiloto";

const COPILOTO_RATE_LIMIT = { windowMs: 60 * 60_000, max: 60 }; // 60 req/hora
export const maxDuration = 60;

// ── Tipos de datos del proyecto ───────────────────────────────────────────────

interface ProyectoData {
  nombre: string;
  tipo: string;
  mandante?: string;
  ubicacion?: string;
  fechaInicio?: string;
  fechaTermino?: string;
  presupuesto: number;
  costoReal: number;
  avance: number;
  fase: string;
  superficie?: number;
}

interface APUItem {
  nombre: string;
  unidad: string;
  cantidad: number;
  costoDirecto: number;
  estado: string;
}

interface ParteDiario {
  fecha: string;
  condicionClimatica: string;
  actividades: string;
  totalTrabajadores: number;
  observaciones?: string;
}

interface RDIItem {
  numero: number;
  titulo: string;
  estado: string;
  fechaEmision: string;
  diasAbierto?: number;
}

interface EstadoPagoResumen {
  numero: number;
  monto: number;
  estado: string;
  fecha: string;
}

// ── Health Score (0-100) ──────────────────────────────────────────────────────

function calcularHealthScore(p: {
  presupuesto: number;
  costoReal: number;
  avance: number;
  rdisAbiertos: number;
  diasDesdeUltimoParteRel: number;
  montoFacturado: number;
  montoPendiente: number;
}): { score: number; breakdown: Record<string, number>; nivel: string } {
  // 1. Costo: variación presupuestal (40 pts)
  let costScore = 40;
  if (p.presupuesto > 0) {
    const variacion =
      (p.costoReal - p.presupuesto * (p.avance / 100)) / p.presupuesto;
    if (variacion <= 0) costScore = 40;
    else if (variacion <= 0.05) costScore = 35;
    else if (variacion <= 0.1) costScore = 28;
    else if (variacion <= 0.2) costScore = 18;
    else costScore = 8;
  }

  // 2. RDIs abiertos (20 pts)
  let rdiScore = 20;
  if (p.rdisAbiertos === 0) rdiScore = 20;
  else if (p.rdisAbiertos <= 2) rdiScore = 16;
  else if (p.rdisAbiertos <= 5) rdiScore = 11;
  else if (p.rdisAbiertos <= 10) rdiScore = 6;
  else rdiScore = 2;

  // 3. Regularidad partes diarios (20 pts)
  let parteScore = 20;
  const d = p.diasDesdeUltimoParteRel;
  if (d <= 1) parteScore = 20;
  else if (d <= 3) parteScore = 15;
  else if (d <= 7) parteScore = 8;
  else parteScore = 2;

  // 4. Cobro / Flujo (20 pts)
  let cobroScore = 20;
  const total = p.montoFacturado + p.montoPendiente;
  if (total > 0) {
    const ratio = p.montoFacturado / total;
    cobroScore = Math.round(ratio * 20);
  }

  const score = costScore + rdiScore + parteScore + cobroScore;
  const nivel =
    score >= 85
      ? "Excelente"
      : score >= 70
        ? "Bueno"
        : score >= 50
          ? "Atención"
          : "Crítico";
  return {
    score,
    breakdown: {
      costo: costScore,
      rdis: rdiScore,
      partes: parteScore,
      cobro: cobroScore,
    },
    nivel,
  };
}

// ── Context Builder ───────────────────────────────────────────────────────────

class ProyectoNoAutorizadoError extends Error {
  constructor() {
    super("Proyecto no encontrado para la organización autenticada.");
    this.name = "ProyectoNoAutorizadoError";
  }
}

async function buildProjectContext(
  proyectoId: string,
  orgId: string,
): Promise<{
  context: string;
  health: ReturnType<typeof calcularHealthScore>;
}> {
  const safeId = sanitizeFirestoreValue(proyectoId, 64);
  const safeOrg = sanitizeFirestoreValue(orgId, 64);

  // Secciones del contexto que no se pudieron leer (IA-05): se avisan al modelo
  // para que no presente cifras vacías como si fueran completas.
  const faltantes: string[] = [];
  const registrarFalta = (seccion: string, err: unknown) => {
    faltantes.push(seccion);
    console.warn(
      `[copiloto] No se pudo leer ${seccion} (proyecto ${safeId}); el contexto queda incompleto:`,
      err instanceof Error ? err.message : err,
    );
  };

  // ── Proyecto base ──
  let proyecto: ProyectoData = {
    nombre: "Sin nombre",
    tipo: "Construcción",
    presupuesto: 0,
    costoReal: 0,
    avance: 0,
    fase: "planificacion",
  };
  try {
    // Admin SDK — el SDK cliente corriendo server-side sin sesión Firebase
    // Auth asociada quedaba sujeto a las Firestore Rules y probablemente
    // fallaba en silencio (auditoría ago-2026).
    const pSnap = await adminDb().collection("proyectos").doc(safeId).get();
    if (!pSnap.exists || pSnap.data()?.organizationId !== safeOrg) {
      throw new ProyectoNoAutorizadoError();
    }
    {
      const d = pSnap.data()!;
      proyecto = {
        nombre: String(d.nombre ?? ""),
        tipo: String(d.tipo ?? "Construcción"),
        mandante: String(d.mandante ?? ""),
        ubicacion: String(d.ubicacion ?? d.direccion ?? ""),
        fechaInicio: String(d.fechaInicio ?? d.inicio ?? ""),
        fechaTermino: String(d.fechaTermino ?? d.termino ?? ""),
        presupuesto: Number(d.presupuesto ?? d.presupuestoTotal ?? 0),
        costoReal: Number(d.costoReal ?? d.gastoActual ?? 0),
        avance: Number(d.avance ?? 0),
        fase: String(d.fase ?? "planificacion"),
        superficie: Number(d.superficie ?? 0),
      };
    }
  } catch (err) {
    if (err instanceof ProyectoNoAutorizadoError) throw err;
    // Se continúa con valores por defecto, pero se deja constancia.
    registrarFalta("los datos base del proyecto", err);
  }

  // ── APUs (top 8 por costo) ──
  const apus: APUItem[] = [];
  try {
    const apuSnap = await adminDb()
      .collection("apus")
      .where("organizationId", "==", safeOrg)
      .where("proyectoId", "==", safeId)
      .limit(30)
      .get();
    apuSnap.docs.forEach((d) => {
      const a = d.data();
      apus.push({
        nombre: String(a.nombre ?? ""),
        unidad: String(a.unidad ?? "m²"),
        cantidad: Number(a.cantidad ?? 0),
        costoDirecto: Number(a.costoDirecto ?? 0),
        estado: String(a.estado ?? "BORRADOR"),
      });
    });
    apus.sort((a, b) => b.costoDirecto - a.costoDirecto);
  } catch (err) {
    registrarFalta("los APUs", err);
  }

  // ── Partes diarios (últimos 15) ──
  const partes: ParteDiario[] = [];
  try {
    const partesSnap = await adminDb()
      .collection("proyectos")
      .doc(safeId)
      .collection("partes_diarios")
      .orderBy("fecha", "desc")
      .limit(15)
      .get();
    partesSnap.docs.forEach((d) => {
      const p = d.data();
      // El parte diario actual guarda `clima` como objeto, `avance[]`,
      // `asistencia[]` y `clima.novedades[]`; los campos planos de abajo son del
      // esquema antiguo y se conservan como respaldo.
      const climaObj =
        p.clima && typeof p.clima === "object"
          ? (p.clima as Record<string, unknown>)
          : null;
      const condicion =
        typeof climaObj?.condicion === "string"
          ? climaObj.condicion
          : typeof p.condicionClimatica === "string"
            ? p.condicionClimatica
            : typeof p.clima === "string"
              ? p.clima
              : "";
      const avance = Array.isArray(p.avance)
        ? (p.avance as Array<Record<string, unknown>>)
        : [];
      const actividades = avance.length
        ? avance
            .map((a) => `${String(a.nombre ?? "")} (${Number(a.cantidadHoy ?? 0)} ${String(a.unidad ?? "")})`.trim())
            .join("; ")
        : String(p.actividades ?? p.descripcionActividades ?? "");
      const asistencia = Array.isArray(p.asistencia)
        ? (p.asistencia as Array<Record<string, unknown>>)
        : null;
      const dotacion = asistencia
        ? asistencia.length
        : Number(p.totalTrabajadores ?? p.dotacion ?? 0);
      const novedades = Array.isArray(climaObj?.novedades)
        ? (climaObj.novedades as Array<Record<string, unknown>>)
            .map((n) => String(n.texto ?? ""))
            .filter(Boolean)
            .join("; ")
        : "";
      partes.push({
        fecha: String(p.fecha ?? ""),
        condicionClimatica: condicion,
        actividades: actividades.slice(0, 300),
        totalTrabajadores: Number.isFinite(dotacion) ? dotacion : 0,
        observaciones: (novedades || String(p.observaciones ?? "")).slice(0, 200),
      });
    });
  } catch (err) {
    registrarFalta("los partes diarios", err);
  }

  // ── RDIs ──
  const rdis: RDIItem[] = [];
  try {
    const rdisSnap = await adminDb()
      .collection("rdis")
      .where("organizationId", "==", safeOrg)
      .where("proyectoId", "==", safeId)
      .limit(30)
      .get();
    rdisSnap.docs.forEach((d) => {
      const r = d.data();
      const emision = r.fechaEmision ?? r.fecha ?? "";
      const dias = emision
        ? Math.floor((Date.now() - new Date(emision).getTime()) / 86_400_000)
        : 0;
      rdis.push({
        numero: Number(r.numero ?? 0),
        titulo: String(r.titulo ?? r.descripcion ?? "").slice(0, 100),
        estado: String(r.estado ?? "ABIERTO"),
        fechaEmision: emision,
        diasAbierto: dias,
      });
    });
  } catch (err) {
    registrarFalta("los RDIs", err);
  }

  // ── Estados de pago ──
  // Campos reales de EstadoDePago (@/types/finanzas): numeroEdp,
  // montoTotalCobrado, estadoPago ("pagado"|"pendiente"|"vencido"),
  // fechaEmision. Antes leía numero/monto/estado/fecha — campos que no
  // existen en el documento real, así que este contexto siempre quedaba
  // vacío/en cero (hallazgo de la auditoría 4-ago-2026).
  const pagos: EstadoPagoResumen[] = [];
  try {
    const pagosSnap = await adminDb()
      .collection("proyectos")
      .doc(safeId)
      .collection("estados_de_pago")
      .limit(20)
      .get();
    pagosSnap.docs.forEach((d) => {
      const e = d.data();
      pagos.push({
        numero: Number(e.numeroEdp ?? 0),
        monto: Number(e.montoTotalCobrado ?? e.montoNetoCobrado ?? 0),
        estado: String(e.estadoPago ?? e.flujoEstado ?? "pendiente"),
        fecha: String(e.fechaEmision ?? e.fechaCorte ?? ""),
      });
    });
  } catch (err) {
    registrarFalta("los estados de pago", err);
  }

  // ── Health Score ──
  const rdisAbiertos = rdis.filter(
    (r) => r.estado === "ABIERTO" || r.estado === "PENDIENTE",
  ).length;
  const ultimaParte = partes[0]?.fecha;
  const diasDesdeUltimoParteRel = ultimaParte
    ? Math.floor((Date.now() - new Date(ultimaParte).getTime()) / 86_400_000)
    : 30;
  const montoFacturado = pagos
    .filter((p) => p.estado === "pagado" || p.estado === "facturado")
    .reduce((s, p) => s + p.monto, 0);
  const montoPendiente = pagos
    .filter((p) => p.estado !== "pagado" && p.estado !== "facturado")
    .reduce((s, p) => s + p.monto, 0);

  const health = calcularHealthScore({
    presupuesto: proyecto.presupuesto,
    costoReal: proyecto.costoReal,
    avance: proyecto.avance,
    rdisAbiertos,
    diasDesdeUltimoParteRel,
    montoFacturado,
    montoPendiente,
  });

  // ── Armar contexto para Gemini ──
  const today = formatFechaConOpciones(new Date(), {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const clpFmt = (n: number) => `${formatCLPCanonical(Math.round(n))}`;
  const pctFmt = (n: number) => `${n.toFixed(1)}%`;

  const variacionCosto =
    proyecto.presupuesto > 0
      ? ((proyecto.costoReal - proyecto.presupuesto * (proyecto.avance / 100)) /
          proyecto.presupuesto) *
        100
      : 0;

  const notaIncompleto = faltantes.length
    ? `\n⚠️ CONTEXTO INCOMPLETO: no se pudieron leer ${faltantes.join(", ")}. ` +
      `Las cifras y listas de esas secciones aparecen vacías o en cero por una falla de lectura, NO porque no existan datos. ` +
      `Indícalo al usuario y no concluyas nada sobre esas secciones.\n`
    : "";

  const context = `=== CONTEXTO DEL PROYECTO — ${today} ===${notaIncompleto}

PROYECTO: ${proyecto.nombre}
Tipo: ${proyecto.tipo} | Fase: ${proyecto.fase} | Avance: ${pctFmt(proyecto.avance)}
Cliente/Mandante: ${proyecto.mandante || "No especificado"}
Ubicación: ${proyecto.ubicacion || "No especificada"}
Fechas: ${proyecto.fechaInicio || "—"} → ${proyecto.fechaTermino || "—"}
${proyecto.superficie ? `Superficie: ${proyecto.superficie} m²` : ""}

SALUD DEL PROYECTO: ${health.score}/100 (${health.nivel})
  - Desempeño de costo: ${health.breakdown.costo}/40 pts
  - RDIs sin resolver: ${health.breakdown.rdis}/20 pts
  - Regularidad partes: ${health.breakdown.partes}/20 pts
  - Cobro/flujo: ${health.breakdown.cobro}/20 pts

PRESUPUESTO Y COSTOS:
  Presupuesto total: ${clpFmt(proyecto.presupuesto)} (sin IVA)
  Costo real acumulado: ${clpFmt(proyecto.costoReal)}
  Avance físico: ${pctFmt(proyecto.avance)}
  Variación de costo: ${variacionCosto > 0 ? "+" : ""}${pctFmt(variacionCosto)} ${variacionCosto > 10 ? "⚠️ SOBRECOSTO" : variacionCosto < -5 ? "✅ Bajo presupuesto" : ""}

APUs PRINCIPALES (top ${Math.min(apus.slice(0, 8).length, 8)} por costo):
${
  apus
    .slice(0, 8)
    .map((a) => `  · ${a.nombre}: ${clpFmt(a.costoDirecto)} (${a.estado})`)
    .join("\n") || "  Sin APUs registradas"
}
  TOTAL APUs VIGENTES: ${clpFmt(apus.filter((a) => a.estado === "VIGENTE").reduce((s, a) => s + a.costoDirecto, 0))}

PARTES DIARIOS (últimos ${partes.length}):
${
  partes
    .slice(0, 8)
    .map(
      (p) =>
        `  [${p.fecha}] ${p.condicionClimatica} | ${p.totalTrabajadores} trabajadores\n    ${p.actividades}${p.observaciones ? `\n    OBS: ${p.observaciones}` : ""}`,
    )
    .join("\n") || "  Sin partes diarios registrados"
}

RDIs (${rdis.length} total · ${rdisAbiertos} abiertos):
${
  rdis
    .slice(0, 10)
    .map(
      (r) =>
        `  · RDI N°${r.numero}: ${r.titulo} [${r.estado}] — ${r.diasAbierto} días`,
    )
    .join("\n") || "  Sin RDIs registrados"
}

ESTADOS DE PAGO (${pagos.length} total):
  Facturado y cobrado: ${clpFmt(montoFacturado)}
  Pendiente de cobro: ${clpFmt(montoPendiente)}
${
  pagos
    .slice(0, 5)
    .map(
      (p) =>
        `  · EP N°${p.numero}: ${clpFmt(p.monto)} — ${p.estado} (${p.fecha})`,
    )
    .join("\n") || "  Sin estados de pago registrados"
}

=== FIN CONTEXTO ===`;

  return { context, health };
}

// ── Gemini Streaming ──────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `Eres el Asistente de Inteligencia de ObraPro Chile, el ERP líder para proyectos de construcción e ingeniería en Chile.

PERSONALIDAD: Directo, preciso, profesional. Hablas como un experto en gestión de proyectos chileno. Usas términos del rubro: partidas, APU, cubicaciones, Estado de Pago, RDI, Libro de Obras, etc.

CAPACIDADES:
• Analizas presupuesto vs. costo real e identificas desviaciones
• Detectas riesgos en el proyecto basándote en los datos concretos
• Redactas informes para el mandante en formato profesional
• Generas alertas de sobrecosto, RDIs sin resolver, atrasos
• Conoces la normativa chilena: NCh433, OGUC, RIC, RIDAA, Código del Trabajo

REGLAS CRÍTICAS:
1. USA SOLO los datos del contexto proporcionado. NUNCA inventes cifras.
2. Cuando detectes un problema, da el número exacto: "El sobrecosto es de $X (Y%)"
3. Responde siempre en español chileno formal pero directo
4. Si no tienes datos suficientes, dilo explícitamente
5. Para informes, usa formato estructurado con secciones claras`;

async function* streamGemini(
  context: string,
  userMessage: string,
  apiKey: string,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      { role: "user", parts: [{ text: context }] },
      {
        role: "model",
        parts: [
          {
            text: "Contexto del proyecto recibido y analizado. Listo para responder.",
          },
        ],
      },
      { role: "user", parts: [{ text: userMessage }] },
    ],
    generationConfig: {
      temperature: 0.7,
      topP: 0.9,
      maxOutputTokens: 4096,
      responseMimeType: "text/plain",
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
    ],
  };

  let ultimoError: unknown;

  /**
   * El fallback ocurre ANTES de emitir texto: si el modelo principal devuelve
   * 503/429/404, se prueba el siguiente sin que el usuario vea una respuesta a
   * medias. Una vez que el primer chunk salió ya no se puede reintentar con
   * otro modelo sin duplicar contenido, así que un corte a mitad de stream se
   * propaga como error.
   */
  for (const modelo of modelosCandidatos()) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:streamGenerateContent?key=${apiKey}&alt=sse`;

    /**
     * Reloj de PRIMER CONTENIDO, no del stream completo. Se cancela cuando
     * llega el primer texto: una respuesta larga puede tardar minutos en
     * terminar y no debe cortarse. Si el modelo abre la conexión y nunca
     * entrega contenido, el reloj dispara y se prueba el siguiente.
     */
    const control = new AbortController();
    const alAbortarRuta = () => control.abort(signal.reason);
    if (signal.aborted) alAbortarRuta();
    else signal.addEventListener("abort", alAbortarRuta, { once: true });

    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      let res: Response;
      try {
        timer = setTimeout(() => {
          control.abort(
            Object.assign(
              new Error(`El modelo ${modelo} no respondió a tiempo.`),
              { status: 503 },
            ),
          );
        }, TIMEOUT_POR_MODELO_MS);

        res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          /**
           * El límite total lo controla la ruta (50 s, por debajo de
           * maxDuration=60). Este controller agrega el corte por modelo y
           * sigue vinculado al aborto global/cliente.
           */
          signal: control.signal,
        });
      } catch (error) {
        ultimoError = error;
        if (!debeProbarOtroModelo(error)) throw error;
        console.warn(
          `[copiloto] ${modelo} no disponible; probando el siguiente modelo.`,
        );
        continue;
      }

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "Error desconocido");
        const error = Object.assign(
          new Error(`Gemini API error ${res.status}: ${errText.slice(0, 200)}`),
          { status: res.status },
        );
        ultimoError = error;
        if (!debeProbarOtroModelo(error)) throw error;
        console.warn(
          `[copiloto] ${modelo} no disponible (${res.status}); probando el siguiente modelo.`,
        );
        continue;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let emitido = false;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const json = line.slice(6).trim();
            if (!json || json === "[DONE]") continue;
            try {
              const parsed = JSON.parse(json) as {
                candidates?: { content?: { parts?: { text?: string }[] } }[];
              };
              const text =
                parsed.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
              if (text) {
                if (timer) {
                  clearTimeout(timer);
                  timer = undefined;
                }
                emitido = true;
                yield text;
              }
            } catch {
              /* skip malformed chunk */
            }
          }
        }
      } catch (error) {
        // Si ya salió texto no se puede reiniciar con otro modelo sin
        // duplicar la respuesta: se propaga el corte. Si no salió nada,
        // todavía es seguro hacer fallback.
        if (emitido) throw error;
        ultimoError = error;
        if (!debeProbarOtroModelo(error)) throw error;
        console.warn(
          `[copiloto] ${modelo} no entregó contenido; probando el siguiente modelo.`,
        );
        continue;
      }

      if (emitido) return;

      // 200 con cero texto: el modelo gastó el presupuesto en "thinking" o
      // bloqueó la salida. Todavía no se envió nada, así que es seguro probar
      // el siguiente modelo en vez de cerrar con una respuesta vacía.
      const error = Object.assign(
        new Error("El modelo no devolvió texto."),
        { status: 503 },
      );
      ultimoError = error;
      if (!debeProbarOtroModelo(error)) throw error;
      console.warn(
        `[copiloto] ${modelo} no devolvió texto; probando el siguiente modelo.`,
      );
    } finally {
      if (timer) clearTimeout(timer);
      signal.removeEventListener("abort", alAbortarRuta);
    }
  }

  throw ultimoError;
}

// ── Route Handler ─────────────────────────────────────────────────────────────



export async function POST(req: NextRequest) {
  // 🔐 Verificación criptográfica JWT (Google JWKS) — no cookie-presence check
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const invitado = denyIfAnonimo(authResult.payload);
  if (invitado) return invitado;
  // Mismo criterio de rol que los asistentes: solo lectura no genera y el
  // módulo «proyectos» de PERMISSIONS decide quién lo usa.
  if (denyIfSinEscritura(authResult, "proyectos")) {
    return Response.json({ error: "No tienes permiso para usar este asistente." }, { status: 403 });
  }

  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`copiloto:${ip}`, COPILOTO_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  // Enforcement de plan server-side. La UI puede esconder el copiloto, pero un
  // cliente manipulado no debe poder consumir IA sin el feature habilitado.
  //
  // Falla CERRADO: sin organización en el claim (usuario legacy) no hay plan
  // que consultar, así que la IA no puede darse por habilitada. Antes el
  // chequeo era `if (orgId) {...}` y se omitía en silencio; el rechazo solo
  // llegaba después, de forma indirecta. Sin `upgrade: true`: el problema no es
  // el plan sino el claim, y la pantalla no debe ofrecer una mejora de plan.
  const orgId = authResult.organizationId;
  if (!orgId) {
    return Response.json(
      {
        error:
          "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión.",
      },
      { status: 403, headers: rateLimitHeaders(rl) },
    );
  }
  const plan = await getActivePlan(orgId);
  if (!planLimits(plan).ia) {
    return Response.json(
      {
        error:
          "El Copiloto IA esta disponible en el plan Constructora. Actualiza tu plan para usarlo.",
        upgrade: true,
      },
      { status: 403, headers: rateLimitHeaders(rl) },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error:
          "El copiloto no está disponible por ahora. El resto de ObraPro funciona con normalidad.",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return badRequestResponse("Body JSON inválido.");
  }

  const b = body as {
    proyectoId?: string;
    message?: string;
    action?: string;
  };
  const proyectoId = sanitizeFirestoreValue(b.proyectoId ?? "", 64);
  const message = sanitizeString(b.message ?? "", 1000);
  const action = sanitizeString(b.action ?? "", 50);

  // SEGURIDAD: orgId se deriva del claim JWT verificado (authResult), NUNCA
  // del body del cliente. Si aceptáramos b.orgId, cualquier usuario autenticado
  // (de cualquier organización) podría pedirle al copiloto el contexto
  // financiero/operacional de OTRA organización con solo cambiar ese campo en
  // el request. Mismo patrón que withOrganizationId() en lib/auth/apiAuth.ts.
  // (la ausencia de organización ya se rechazó arriba, antes del chequeo de plan)
  if (!proyectoId) return badRequestResponse("proyectoId requerido.");

  // Mensajes de acción rápida predefinidos
  const QUICK_MESSAGES: Record<string, string> = {
    health:
      "¿Cuál es la situación general del proyecto? Dame un diagnóstico completo con los puntos críticos que debo atender.",
    costo:
      "Analiza el desempeño de costos. ¿Estamos dentro del presupuesto? ¿En qué partidas hay mayor desviación? Dame números exactos.",
    resumen:
      "Genera un resumen ejecutivo de la semana para enviar al mandante. Incluye avance físico, actividades principales, alertas y próximos hitos.",
    alertas:
      "Identifica todos los riesgos y alertas actuales del proyecto. Priorízalos por impacto en plazo y costo.",
    informe:
      "Redacta un informe de avance completo para el mandante. Incluye introducción, estado del proyecto, actividades ejecutadas, financiero, problemas y próximos pasos.",
    rdis: "¿Cuál es el estado de los RDIs? ¿Hay alguno que esté bloqueando el avance o que lleve demasiado tiempo sin resolverse?",
  };

  const finalMessage =
    action && QUICK_MESSAGES[action]
      ? QUICK_MESSAGES[action]
      : message || "¿Cuál es el estado general del proyecto?";

  // Construir contexto y health score
  let context = "";
  let health: ReturnType<typeof calcularHealthScore> | null = null;
  try {
    const result = await buildProjectContext(proyectoId, orgId);
    context = result.context;
    health = result.health;
  } catch (err) {
    if (err instanceof ProyectoNoAutorizadoError) {
      return Response.json(
        { error: "Proyecto no encontrado." },
        { status: 404, headers: rateLimitHeaders(rl) },
      );
    }
    console.error("[copiloto] Error building context:", err);
    context = `Error al leer datos del proyecto. Responde indicando que no tienes datos suficientes.`;
  }

  // Si solo se pide el health score (sin mensaje)
  if (action === "health_score") {
    return Response.json(
      { health },
      {
        headers: rateLimitHeaders(rl),
      },
    );
  }

  // Cuota mensual de IA (IA-01): se consume ANTES de llamar al modelo, para que
  // dos solicitudes simultáneas no pasen el tope, y se devuelve si el modelo
  // falla sin entregar nada. El health score (arriba) no usa IA y no cuenta.
  const parametrosCuota = {
    organizationId: orgId,
    plan,
    asistente: ASISTENTE_CUOTA,
    uid: authResult.uid,
  };
  try {
    await consumirCuotaIA(parametrosCuota);
  } catch (err) {
    if (err instanceof ErrorAsistente) {
      return Response.json(
        { error: err.message, upgrade: err.codigo === "plan_sin_ia" || undefined },
        { status: err.status, headers: rateLimitHeaders(rl) },
      );
    }
    console.error("[copiloto] No se pudo verificar la cuota de IA:", err);
    return Response.json(
      { error: "No pudimos verificar tu cuota de IA. Intenta de nuevo en unos minutos." },
      { status: 503, headers: rateLimitHeaders(rl) },
    );
  }

  // Stream response
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      /** El cliente puede cerrar la pestaña: no reventar al escribir en un stream cerrado. */
      const enviar = (payload: string) => {
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          /* stream cancelado por el cliente */
        }
      };

      // Enviar health score primero como metadata
      if (health) {
        enviar(`data: ${JSON.stringify({ type: "health", health })}\n\n`);
      }

      const abortController = new AbortController();
      const alDesconectar = () =>
        abortController.abort(new Error("Cliente desconectado"));
      if (req.signal.aborted) alDesconectar();
      else req.signal.addEventListener("abort", alDesconectar);

      const timeoutId = setTimeout(() => {
        abortController.abort(new Error("Tiempo de espera agotado"));
      }, 50000);

      let entregado = false;
      try {
        for await (const chunk of streamGemini(
          context,
          finalMessage,
          apiKey,
          abortController.signal,
        )) {
          if (abortController.signal.aborted) {
            throw abortController.signal.reason || new Error("Tiempo de espera agotado");
          }
          entregado = true;
          enviar(`data: ${JSON.stringify({ type: "text", text: chunk })}\n\n`);
        }
      } catch (err: unknown) {
        // El usuario no recibió nada útil: se devuelve la consulta de la cuota.
        if (!entregado) {
          await devolverCuotaIA({
            organizationId: orgId,
            asistente: ASISTENTE_CUOTA,
            uid: authResult.uid,
          });
        }
        const error = err as {
          name?: string;
          code?: string;
          message?: string;
        };
        const mensaje = error.message ?? "";
        const desconectado = mensaje.includes("Cliente desconectado");
        const agotado =
          error.name === "TimeoutError" ||
          error.name === "AbortError" ||
          mensaje.includes("Tiempo de espera agotado") ||
          /abort/i.test(mensaje);
        const saturado =
          error.code === "unavailable" ||
          /Gemini API error (429|500|503)|UNAVAILABLE|high demand|overload/i.test(
            mensaje,
          );

        if (desconectado) {
          // El navegador ya no escucha: no hay a quién enviar el error.
        } else if (
          error.name === "QuotaExceededError" ||
          error.code === "quota_exceeded"
        ) {
          enviar(
            `data: ${JSON.stringify({ type: "error", error: "Cuota consumida. Intenta más tarde.", code: "quota_exceeded" })}\n\n`,
          );
        } else if (saturado) {
          enviar(
            `data: ${JSON.stringify({ type: "error", error: "El servicio de IA está temporalmente saturado. Intenta de nuevo en unos minutos.", code: "unavailable" })}\n\n`,
          );
        } else if (agotado) {
          enviar(
            `data: ${JSON.stringify({ type: "error", error: "La solicitud tardó demasiado. Intenta con una pregunta más breve." })}\n\n`,
          );
        } else {
          console.error("[copiloto] Error al generar la respuesta:", err);
          enviar(
            `data: ${JSON.stringify({ type: "error", error: "No se pudo generar la respuesta. Intenta de nuevo." })}\n\n`,
          );
        }
      } finally {
        clearTimeout(timeoutId);
        req.signal.removeEventListener("abort", alDesconectar);
      }

      enviar("data: [DONE]\n\n");
      try {
        controller.close();
      } catch {
        /* ya cerrado por cancelación */
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...rateLimitHeaders(rl),
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });
}
