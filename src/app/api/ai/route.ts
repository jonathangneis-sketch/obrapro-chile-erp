import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import {
  rateLimiter,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { withRetry, isTransientError } from "@/lib/infrastructure/retry";
import { sanitizeParaLLM } from "@/lib/ai/sanitizeUserInput";
import { modeloActual } from "@/lib/ai/asistentes/gemini";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";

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

  const plan = await getActivePlan(
    auth.organizationId ?? `org_${auth.uid}`,
  );
  if (!planLimits(plan).ia) {
    return NextResponse.json(
      {
        error:
          "El Asistente IA Normativo está disponible en el plan Pro. Actualiza tu plan para usarlo.",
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

  try {
    const genAI = new GoogleGenerativeAI(genaiApiKey);
    const model = genAI.getGenerativeModel({
      model: modeloActual(),
      systemInstruction:
        "Eres un Asistente Técnico Experto en Ingeniería y Construcción en Chile. " +
        "Tu misión es responder consultas basadas estrictamente en la normativa chilena vigente (OGUC, RIC, RIDAA, NCh). " +
        "Cita siempre el artículo o pliego técnico correspondiente cuando lo conozcas. " +
        "Si no tienes certeza de una cita, dilo y no inventes el número de artículo. " +
        "Mantén un tono profesional, técnico y preciso. " +
        "Si la normativa no es clara o falta información del proyecto, recomienda la consulta a un profesional autorizado. " +
        "No inventes cálculos ni datos de obra; usa solo los resultados proporcionados si existen. " +
        "Responde siempre en español de Chile (técnico).",
    });

    const userContent =
      `[CONTEXTO DE LA CONSULTA - solo como referencia]\n${safeContext}\n[FIN CONTEXTO]\n\n` +
      `[CONSULTA]\n${safeQuery}\n[FIN CONSULTA]`;

    const result = await withRetry(() => model.generateContent(userContent));
    const response = await result.response;
    const text = response.text();

    return NextResponse.json({ text });
  } catch (error) {
    console.error("[api/ai] Error al generar la respuesta:", error);
    /**
     * Un 429/503/red del proveedor es transitorio: se informa como saturación
     * temporal (503) con un mensaje accionable. Antes caía en un 500 genérico
     * ("Error interno procesando la consulta técnica"), que parecía un fallo
     * del ERP y no invitaba a reintentar.
     */
    if (isTransientError(error)) {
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
