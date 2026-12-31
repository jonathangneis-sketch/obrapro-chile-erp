import { NextResponse } from "next/server";
import { leerCuerpoJson, MENSAJE_CUERPO_NO_JSON } from "@/lib/infrastructure/leerCuerpoJson";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { denyIfSinEscritura, verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  modelosCandidatos,
  debeProbarOtroModelo,
} from "@/lib/ai/asistentes/gemini";
import { sanitizeString } from "@/lib/security/sanitize";
import { getActivePlan } from "@/lib/services/planService";
import { consumirCuotaIA, devolverCuotaIA } from "@/lib/ai/asistentes/cuota";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";

/** Tope de la consulta: evita gastar tokens con textos gigantes. */
const MAX_PROMPT_CHARS = 8_000;
const MAX_SUBJECT_CHARS = 120;
/** Slug con que se cuenta esta ruta en `uso_ia/{mes}.porAsistente`. */
const ASISTENTE_CUOTA = "academia";

/**
 * ObraPro Chile — Ruta de IA Académica (Gemini)
 * Usada por el módulo de Academia Técnica para consultas de asignaturas.
 */

export async function POST(req: Request) {
  // ── Auth ─────────────────────────────────────────────────────────────────────
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;
  // Mismo criterio de rol que los asistentes: solo lectura no genera y el
  // módulo «ia» de PERMISSIONS decide quién lo usa.
  if (denyIfSinEscritura(auth, "ia")) {
    return NextResponse.json({ error: "No tienes permiso para usar este asistente." }, { status: 403 });
  }

  // Consulta de pago por uso (cuota de Gemini): solo cuentas con organización.
  // Una sesión anónima (modo invitado) o sin organización no tiene plan ni
  // dueño a quien cargar el consumo, y el único freno era el rate limit.
  if (!auth.organizationId) {
    return NextResponse.json(
      { error: "Esta función requiere una cuenta con organización." },
      { status: 403 },
    );
  }

  // ── Rate Limiting — combinado por uid + ip ───────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit(
    `gemini:${auth.uid}:${ip}`,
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

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "API Key no configurada en el servidor." },
      { status: 500 },
    );
  }

  // Cuota consumida (para devolverla si el modelo falla sin responder).
  const parametrosCuota = {
    organizationId: auth.organizationId,
    asistente: ASISTENTE_CUOTA,
    uid: auth.uid,
  };
  let cuotaConsumida = false;

  try {
    const lectura = await leerCuerpoJson(req);
    if (!lectura.ok) {
      return NextResponse.json({ error: MENSAJE_CUERPO_NO_JSON }, { status: 400 });
    }
    const { prompt: promptCrudo, subject: subjectCrudo } = lectura.cuerpo as {
      prompt?: unknown;
      subject?: unknown;
    };

    if (typeof promptCrudo !== "string" || !promptCrudo.trim()) {
      return NextResponse.json(
        { error: "La consulta es requerida." },
        { status: 400 },
      );
    }
    if (promptCrudo.length > MAX_PROMPT_CHARS) {
      return NextResponse.json(
        {
          error: `La consulta no puede superar ${MAX_PROMPT_CHARS.toLocaleString("es-CL")} caracteres.`,
        },
        { status: 400 },
      );
    }
    const prompt = sanitizeString(promptCrudo, MAX_PROMPT_CHARS);
    const subject = sanitizeString(subjectCrudo, MAX_SUBJECT_CHARS);
    if (!prompt) {
      return NextResponse.json(
        { error: "La consulta es requerida." },
        { status: 400 },
      );
    }

    // Plan con IA + cuota mensual (IA-02): antes una organización free podía
    // consumir Gemini sin límite. Se consume ANTES de llamar al modelo.
    try {
      const plan = await getActivePlan(auth.organizationId);
      await consumirCuotaIA({ ...parametrosCuota, plan });
      cuotaConsumida = true;
    } catch (err) {
      if (err instanceof ErrorAsistente) {
        return NextResponse.json(
          { error: err.message, upgrade: err.codigo === "plan_sin_ia" || undefined },
          { status: err.status },
        );
      }
      throw err;
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    const systemPrompt = `Eres un Asistente Académico de ObraPro Chile especializado en Ingeniería Civil en Construcción.
Estás ayudando con la asignatura: ${subject || "Ingeniería General"}.
Responde de manera precisa y técnica, referenciando normativas chilenas cuando aplique (NCh, OGUC, RIDAA, RIC, DS N°066, etc).`;

    const contenido = `${systemPrompt}\n\nConsulta: ${prompt}`;

    let ultimoError: unknown;
    for (const modelo of modelosCandidatos()) {
      try {
        const model = genAI.getGenerativeModel({ model: modelo });
        const result = await model.generateContent(contenido);
        const text = result.response.text();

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
          `[gemini/chat] ${modelo} no disponible; probando el siguiente modelo.`,
        );
      }
    }
    throw ultimoError;
  } catch (error) {
    if (cuotaConsumida) await devolverCuotaIA(parametrosCuota);
    console.error("[gemini/chat] Error al contactar con el motor de IA:", error);
    return NextResponse.json(
      { error: "Error interno al contactar con el motor de IA." },
      { status: 500 },
    );
  }
}
