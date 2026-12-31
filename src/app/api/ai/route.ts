import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { denyIfSinEscritura, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  rateLimiter,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { isTransientError } from "@/lib/infrastructure/retry";
import { sanitizeParaLLM } from "@/lib/ai/sanitizeUserInput";
import {
  modelosCandidatos,
  debeProbarOtroModelo,
  TIMEOUT_POR_MODELO_MS,
} from "@/lib/ai/asistentes/gemini";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";
import { consumirCuotaIA, devolverCuotaIA } from "@/lib/ai/asistentes/cuota";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";

/** Slug con que se cuenta esta ruta en `uso_ia/{mes}.porAsistente`. */
const ASISTENTE_CUOTA = "normativo";

/**
 * ObraPro Chile - proxy del Asistente IA Normativo.
 *
 * Protege la API key de Gemini y aplica, en este orden:
 *  1. autenticación JWT de Firebase,
 *  2. rate limit por usuario e IP,
 *  3. plan activo de la organización (feature `ia`),
 *  4. validación y sanitización de la consulta.
 *
 * El gate de plan es server-side: la UI puede esconder el módulo, pero un
 * cliente manipulado no puede saltarse el límite.
 */

const MAX_PAYLOAD_CHARS = 4_000;

export async function POST(req: Request) {
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  // Mismo criterio de rol que los asistentes: solo lectura no genera y el
  // módulo «ia» de PERMISSIONS decide quién lo usa.
  if (denyIfSinEscritura(auth, "ia")) {
    return NextResponse.json({ error: "No tienes permiso para usar este asistente." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rateLimit = await rateLimiter.checkLimit(
    `ai:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.AI,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Demasiadas solicitudes. Intenta de nuevo en ${Math.ceil(rateLimit.resetInMs / 1000)} segundos.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rateLimit.resetInMs / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      },
    );
  }

  const orgId = auth.organizationId ?? `org_${auth.uid}`;
  const plan = await getActivePlan(orgId);
  if (!planLimits(plan).ia) {
    return NextResponse.json(
      {
        error:
          "El Asistente IA Normativo está disponible en el plan Constructora. Actualiza tu plan para usarlo.",
        upgrade: true,
      },
      { status: 403 },
    );
  }

  const genaiApiKey = process.env.GEMINI_API_KEY;
  if (!genaiApiKey) {
    console.error("[api/ai] GEMINI_API_KEY no configurada.");
    return NextResponse.json(
      { error: "El servicio de IA no está configurado en este entorno." },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "La solicitud no contiene un JSON válido." },
      { status: 400 },
    );
  }

  const { query, context } = (body ?? {}) as {
    query?: unknown;
    context?: unknown;
  };

  if (typeof query !== "string" || query.trim().length === 0) {
    return NextResponse.json(
      { error: "La consulta es requerida." },
      { status: 400 },
    );
  }

  const contexto =
    typeof context === "string" && context.trim().length > 0
      ? context
      : "Proyecto de ingeniería general.";

  if (query.length + contexto.length > MAX_PAYLOAD_CHARS) {
    return NextResponse.json(
      {
        error: `El tamaño de la consulta supera el límite de seguridad (${MAX_PAYLOAD_CHARS.toLocaleString("es-CL")} caracteres).`,
      },
      { status: 400 },
    );
  }

  const safeQuery = sanitizeParaLLM(query);
  const safeContext = sanitizeParaLLM(contexto);

  const sistema =
    "Eres un Asistente Técnico Experto en Ingeniería y Construcción en Chile. " +
    "Tu misión es responder consultas basadas estrictamente en la normativa chilena vigente (OGUC, RIC, RIDAA, NCh). " +
    "Cita siempre el artículo o pliego técnico correspondiente cuando lo conozcas. " +
    "Si no tienes certeza de una cita, dilo y no inventes el número de artículo. " +
    "Mantén un tono profesional, técnico y preciso. " +
    "Si la normativa no es clara o falta información del proyecto, recomienda la consulta a un profesional autorizado. " +
    "No inventes cálculos ni datos de obra; usa solo los resultados proporcionados si existen. " +
    "Responde siempre en español de Chile (técnico).";

  const userContent =
    `[CONTEXTO DE LA CONSULTA - solo como referencia]\n${safeContext}\n[FIN CONTEXTO]\n\n` +
    `[CONSULTA]\n${safeQuery}\n[FIN CONSULTA]`;

  // Cuota mensual de IA (IA-01): se consume ANTES de llamar al modelo y se
  // devuelve si el modelo falla sin entregar respuesta.
  const parametrosCuota = {
    organizationId: orgId,
    asistente: ASISTENTE_CUOTA,
    uid: auth.uid,
  };
  try {
    await consumirCuotaIA({ ...parametrosCuota, plan });
  } catch (err) {
    if (err instanceof ErrorAsistente) {
      return NextResponse.json(
        { error: err.message, upgrade: err.codigo === "plan_sin_ia" || undefined },
        { status: err.status },
      );
    }
    console.error("[api/ai] No se pudo verificar la cuota de IA:", err);
    return NextResponse.json(
      { error: "No pudimos verificar tu cuota de IA. Intenta de nuevo en unos minutos." },
      { status: 503 },
    );
  }

  try {
    const genAI = new GoogleGenerativeAI(genaiApiKey);

    /**
     * Si el modelo principal está saturado (503) o sin cuota (429), se prueba
     * el siguiente de la cadena. Es la diferencia entre un Asistente IA que
     * funciona siempre y uno que depende de que Google tenga capacidad justo
     * en ese minuto. Un 400/401/403 no se reintenta con otro modelo: el
     * problema no es la capacidad.
     */
    let ultimoError: unknown;
    for (const modelo of modelosCandidatos()) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelo,
          systemInstruction: sistema,
        });
        // Un modelo saturado puede colgar la conexión en vez de devolver 503.
        // Con este reloj se libera al usuario y se prueba el siguiente.
        const result = await model.generateContent(userContent, {
          timeout: TIMEOUT_POR_MODELO_MS,
        });
        const response = await result.response;
        const text = response.text();

        if (!text?.trim()) {
          throw Object.assign(
            new Error("El modelo devolvió una respuesta vacía."),
            { status: 503 },
          );
        }

        return NextResponse.json({ text });
      } catch (error) {
        ultimoError = error;
        if (!debeProbarOtroModelo(error)) throw error;
        console.warn(
          `[api/ai] ${modelo} no disponible; probando el siguiente modelo.`,
        );
      }
    }

    throw ultimoError;
  } catch (error) {
    console.error("[api/ai] Error al generar la respuesta:", error);
    await devolverCuotaIA(parametrosCuota);
    /**
     * Un 404/429/500/503/red del proveedor es transitorio: se informa como
     * saturación temporal (503) con un mensaje accionable. Antes caía en un
     * 500 genérico ("Error interno procesando la consulta técnica"), que
     * parecía un fallo del ERP y no invitaba a reintentar.
     */
    if (isTransientError(error) || debeProbarOtroModelo(error)) {
      return NextResponse.json(
        {
          error:
            "El servicio de IA está temporalmente saturado. Intenta de nuevo en unos minutos.",
          code: "unavailable",
        },
        { status: 503, headers: { "Retry-After": "30" } },
      );
    }
    return NextResponse.json(
      { error: "Error interno procesando la consulta técnica." },
      { status: 500 },
    );
  }
}
