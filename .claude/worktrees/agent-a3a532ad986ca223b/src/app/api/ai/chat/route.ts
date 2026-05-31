import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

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
  try {
    // 1. ValidaciÃ³n de API Key (Manejo de Errores)
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
      return NextResponse.json(
        { error: "Internal Server Error: Missing GROQ_API_KEY environment variable." },
        { status: 500 }
      );
    }

    // ExtracciÃ³n de parÃ¡metros de entrada
    const body = await req.json();
    const prompt = body.prompt || "";
    const contexto = body.contexto || "Sin contexto de proyecto.";

    // 2. IntegraciÃ³n Groq API (OpenAI Compatible)
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${groqApiKey}`,
      },
      // 3. LÃ³gica del Payload
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          { 
            role: "system", 
            content: "Eres un Docente Virtual e Ingeniero Revisor en Chile (RIC, RIDDA, OGUC). Responde de forma tÃ©cnica y concisa." 
          },
          { 
            role: "user", 
            content: `Contexto: ${contexto}\n\nConsulta: ${prompt}` 
          }
        ],
        temperature: 0.3
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Groq API Response Error]:", response.status, errorText);
      return NextResponse.json(
        { error: `Error desde el proveedor de IA: ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    
    // 4. Respuesta
    const respuesta = data.choices?.[0]?.message?.content || "No se generÃ³ respuesta.";

    return NextResponse.json({ respuesta });

  } catch (error) {
    console.error("[AI Chat Route Error]:", error);
    return NextResponse.json(
      { error: "Error interno al contactar con el motor de Inteligencia Artificial." },
      { status: 500 }
    );
  }
}
