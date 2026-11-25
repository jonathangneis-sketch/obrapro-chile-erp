import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import {
  modelosCandidatos,
  debeProbarOtroModelo,
} from "@/lib/ai/asistentes/gemini";

/**
 * ObraPro Chile — Ruta de IA Académica (Gemini)
 * Usada por el módulo de Academia Técnica para consultas de asignaturas.
 */

export async function POST(req: Request) {
  // ── Auth ─────────────────────────────────────────────────────────────────────
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;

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

  try {
    const { prompt, subject } = await req.json();

    if (!prompt) {
      return NextResponse.json(
        { error: "La consulta es requerida." },
        { status: 400 },
      );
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
  } catch {
    return NextResponse.json(
      { error: "Error interno al contactar con el motor de IA." },
      { status: 500 },
    );
  }
}
