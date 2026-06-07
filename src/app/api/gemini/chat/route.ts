import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

/**
 * ObraPro Chile — Ruta de IA Académica (Gemini)
 * Usada por el módulo de Academia Técnica para consultas de asignaturas.
 */

export async function POST(req: Request) {
  // ── Rate Limiting ────────────────────────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(`gemini:${ip}`, RATE_LIMIT_CONFIGS.AI);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Demasiadas solicitudes. Intenta de nuevo en ${Math.ceil(rateLimit.resetInMs / 1000)} segundos.` },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rateLimit.resetInMs / 1000)),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }
  // ─────────────────────────────────────────────────────────────────────────────

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "API Key no configurada en el servidor." },
      { status: 500 }
    );
  }

  try {
    const { prompt, subject } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: "La consulta es requerida." }, { status: 400 });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });

    const systemPrompt = `Eres un Asistente Acad\u00e9mico de ObraPro Chile especializado en Ingenier\u00eda Civil en Construcci\u00f3n.
Est\u00e1s ayudando con la asignatura: ${subject || "Ingenier\u00eda General"}.
Responde de manera precisa y t\u00e9cnica, referenciando normativas chilenas cuando aplique (NCh, OGUC, RIDAA, RIC, DS N\u00b066, etc).`;

    const result = await model.generateContent(`${systemPrompt}\n\nConsulta: ${prompt}`);
    const text = result.response.text();

    return NextResponse.json({ text });
  } catch (error) {
    console.error("[Gemini Chat Error]:", error);
    return NextResponse.json(
      { error: "Error interno al contactar con el motor de IA." },
      { status: 500 }
    );
  }
}
