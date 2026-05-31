import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp, RATE_LIMIT_CONFIGS } from "@/lib/infrastructure/rateLimiter";

/**
 * API UPLOAD HANDLER (DMS)
 * Recibe archivos mediante FormData, lee sus bytes y simula la ingesta.
 */
export async function POST(req: NextRequest) {
  // ── Rate Limiting ────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = checkRateLimit(`upload:${ip}`, RATE_LIMIT_CONFIGS.UPLOAD);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: `Límite de subidas alcanzado. Intenta de nuevo en ${Math.ceil(rateLimit.resetInMs / 1000)} segundos.` },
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
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    
    if (!file) {
      return NextResponse.json(
        { error: "No se proporcionó ningún archivo para subir." },
        { status: 400 }
      );
    }

    // Leemos los bytes del archivo para simular procesamiento e ingesta reales
    const _bytes = await file.arrayBuffer();

    return NextResponse.json({
      success: true,
      fileName: file.name,
      size: file.size,
      type: file.type,
      url: `/uploads/simulated_${Date.now()}_${encodeURIComponent(file.name)}`
    });
  } catch (error) {
    console.error("[Upload API Error]:", error);
    return NextResponse.json(
      { error: "Error interno al procesar la subida del documento." },
      { status: 500 }
    );
  }
}
