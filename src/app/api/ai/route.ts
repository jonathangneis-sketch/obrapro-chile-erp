import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import {
  rateLimiter,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";
import { withRetry } from "@/lib/infrastructure/retry";
import { jwtVerify, createRemoteJWKSet } from "jose";

/**
 * ObraPro Chile — AI PROXY ROUTE
 *
 * Esta ruta protege la API Key de Gemini ejecutando las consultas en el servidor.
 */

const GENAI_API_KEY = process.env.GEMINI_API_KEY;
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

// Cache the JWKS
const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export async function POST(req: Request) {
  // ── Auth Validation ───────────────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      { error: "No autorizado. Token faltante." },
      { status: 401 },
    );
  }

  const token = authHeader.split("Bearer ")[1];
  let uid: string;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    uid = payload.sub ?? "anon";
  } catch {
    return NextResponse.json(
      { error: "Token inválido o expirado." },
      { status: 401 },
    );
  }
  // ─────────────────────────────────────────────────────────────────────────

  // ── Rate Limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = await rateLimiter.checkLimit(
    `ai:${uid}:${ip}`,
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
  // ─────────────────────────────────────────────────────────────────────────

  if (!GENAI_API_KEY) {
    return NextResponse.json(
      { error: "API Key no configurada en el servidor." },
      { status: 500 },
    );
  }

  try {
    const { query, context } = await req.json();

    if (!query) {
      return NextResponse.json(
        { error: "La consulta es requerida." },
        { status: 400 },
      );
    }

    // ── Payload size ─────────────────────────────────────────────────────────
    const payloadSize = query.length + (context?.length || 0);
    if (payloadSize > 4000) {
      return NextResponse.json(
        {
          error:
            "El tamaño de la consulta supera el límite de seguridad (4000 caracteres).",
        },
        { status: 400 },
      );
    }

    // ── Sanitización anti prompt-injection ───────────────────────────────────
    const sanitize = (s: string): string =>
      s
        .replace(/<\|(?:system|im_start|im_end|endoftext)\|>/gi, "")
        .replace(/\[(?:SYSTEM|INST|\/INST)\]/gi, "")
        .replace(
          /(?:ignora|ignore|olvida|forget|disregard)\s+(?:todo|all|las instrucciones|instructions|previous|anterior)/gi,
          "[filtrado]",
        )
        .trim();

    const safeQuery = sanitize(String(query));
    const safeContext = sanitize(
      String(context || "Proyecto de ingeniería general."),
    );
    // ─────────────────────────────────────────────────────────────────────────

    const genAI = new GoogleGenerativeAI(GENAI_API_KEY);
    // systemInstruction aísla las instrucciones del sistema del contenido de usuario
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      systemInstruction:
        "Eres un Asistente Técnico Experto en Ingeniería y Construcción en Chile. " +
        "Tu misión es responder consultas basadas estrictamente en la normativa chilena vigente (OGUC, RIC, RIDDA, NCh). " +
        "Cita siempre el artículo o pliego técnico correspondiente. " +
        "Mantén un tono profesional, técnico y preciso. " +
        "Si la normativa no es clara, recomienda la consulta a un profesional autorizado. " +
        "No inventes cálculos; usa los resultados proporcionados si existen. " +
        "Responde siempre en español de Chile (técnico).",
    });

    // Delimitadores explícitos para que el modelo no confunda datos con instrucciones
    const userContent =
      `[CONTEXTO DEL PROYECTO — solo como referencia]\n${safeContext}\n[FIN CONTEXTO]\n\n` +
      `[CONSULTA]\n${safeQuery}\n[FIN CONSULTA]`;

    const result = await withRetry(() => model.generateContent(userContent));
    const response = await result.response;
    const text = response.text();

    return NextResponse.json({ text });
  } catch {
    return NextResponse.json(
      { error: "Error interno procesando la consulta técnica." },
      { status: 500 },
    );
  }
}
