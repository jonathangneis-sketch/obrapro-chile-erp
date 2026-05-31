import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

/**
 * ESTUDIOS MVP — AI PROXY ROUTE
 * 
 * Esta ruta protege la API Key de Gemini ejecutando las consultas en el servidor.
 */

const GENAI_API_KEY = process.env.GEMINI_API_KEY;

export async function POST(req: Request) {
  // ── Rate Limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(`ai:${ip}`, RATE_LIMIT_CONFIGS.AI);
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
  // ─────────────────────────────────────────────────────────────────────────

  if (!GENAI_API_KEY) {
    return NextResponse.json(
      { error: "API Key no configurada en el servidor." },
      { status: 500 }
    );
  }

  try {
    const { query, context } = await req.json();

    if (!query) {
      return NextResponse.json(
        { error: "La consulta es requerida." },
        { status: 400 }
      );
    }

    const genAI = new GoogleGenerativeAI(GENAI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
      Eres un Asistente Técnico Experto en Ingeniería y Construcción en Chile.
      Tu misión es responder consultas basadas estrictamente en la normativa chilena vigente (OGUC, RIC, RIDDA, NCh).
      
      CONTEXTO DEL PROYECTO:
      ${context || "Proyecto de ingeniería general."}
      
      CONSULTA:
      ${query}
      
      INSTRUCCIONES:
      1. Cita siempre el artículo o pliego técnico correspondiente si es posible.
      2. Mantén un tono profesional, técnico y preciso.
      3. Si la normativa no es clara, indícalo y recomienda la consulta a un profesional autorizado.
      4. No inventes cálculos; usa los resultados proporcionados si existen.
      5. Responde siempre en español de Chile (técnico).
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    return NextResponse.json({ text });
  } catch (error) {
    console.error("🔥 Error en API AI Route:", error);
    return NextResponse.json(
      { error: "Error interno procesando la consulta técnica." },
      { status: 500 }
    );
  }
}
