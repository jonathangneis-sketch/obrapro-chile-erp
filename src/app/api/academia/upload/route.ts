import { NextResponse } from "next/server";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

/**
 * API UPLOAD HANDLER (DMS)
 * Recibe archivos mediante FormData, lee sus bytes y simula la ingesta.
 */
export async function POST(req: Request) {
  // ── Auth ─────────────────────────────────────────────────────────────────────
  const auth = await verifyRequestAuth(req);
  if (auth.error !== null) return auth.error;
  const invitado = denyIfAnonimo(auth.payload);
  if (invitado) return invitado;

  // SEGURIDAD (07-ago-2026): la subida de archivos es una escritura. Un rol
  // `lector` ("solo visualización" en la UI de Equipo) no debe poder ingestar
  // documentos.
  const forbidden = denyIfReadOnly(auth.role);
  if (forbidden) return forbidden;

  // ── Rate Limiting ─────────────────────────────────────────────────────────────
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit(
    `upload:${auth.uid}:${ip}`,
    RATE_LIMIT_CONFIGS.UPLOAD,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Límite de subidas alcanzado. Intenta de nuevo en ${Math.ceil(rateLimit.resetInMs / 1000)} segundos.`,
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

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "La solicitud no contiene un formulario de subida válido." },
      { status: 400 },
    );
  }

  try {
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      return NextResponse.json(
        { error: "No se proporcionó ningún archivo para subir." },
        { status: 400 },
      );
    }
    const file = entry;

    // ── Validación de tipo de archivo ─────────────────────────────────────────
    const ALLOWED_MIME_TYPES = new Set([
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "application/msword",
      "text/plain",
      "image/png",
      "image/jpeg",
      "image/webp",
    ]);
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: `Tipo de archivo no permitido: ${file.type}` },
        { status: 415 },
      );
    }
    const MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "El archivo supera el límite de 20 MB." },
        { status: 413 },
      );
    }
    // ─────────────────────────────────────────────────────────────────────────

    await file.arrayBuffer();

    return NextResponse.json({
      success: true,
      fileName: file.name,
      size: file.size,
      type: file.type,
      url: `/uploads/simulated_${Date.now()}_${encodeURIComponent(file.name)}`,
    });
  } catch {
    return NextResponse.json(
      { error: "Error interno al procesar la subida del documento." },
      { status: 500 },
    );
  }
}
