/**
 * ObraPro Chile — Structured API Error Handling
 *
 * Patrón para manejar errores en API routes sin exponer stack traces al cliente.
 *
 * Principios:
 *   - El cliente recibe SOLO un mensaje genérico + un requestId para correlación.
 *   - El servidor loguea contexto completo + stack para debugging.
 *   - Nunca se serializa `error.stack` ni `error.message` técnico en la response.
 *
 * Uso:
 *   try { ... }
 *   catch (error) {
 *     return handleApiError("invite/create", error, request);
 *   }
 */

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";

/** Nivel de severidad del error para el log. */
type Severity = "warn" | "error" | "critical";

/** Categorías de error que distinguen el mensaje al cliente. */
export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly clientMessage?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Loguea un error en el servidor y retorna una NextResponse segura al cliente.
 *
 * @param context  - Identificador del endpoint (ej. "org/invite", "org/join")
 * @param error    - El error capturado en el catch
 * @param req      - El NextRequest (para loguear método + path)
 * @param severity - Nivel de log (default: "error")
 */
export function handleApiError(
  context: string,
  error: unknown,
  req?: NextRequest,
  severity: Severity = "error",
): NextResponse {
  const requestId = randomUUID();
  const method = req?.method ?? "UNKNOWN";
  const path = req?.nextUrl?.pathname ?? "UNKNOWN";

  // Extraer información del error de forma segura
  const isApiError = error instanceof ApiError;
  const statusCode = isApiError ? error.statusCode : 500;
  const serverMessage = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  // Log server-side con contexto completo (NUNCA sale al cliente)
  const logPayload = {
    requestId,
    context,
    method,
    path,
    statusCode,
    message: serverMessage,
    ...(stack && { stack }),
    timestamp: new Date().toISOString(),
  };

  if (severity === "critical") {
    console.error("[API CRITICAL]", JSON.stringify(logPayload));
  } else if (severity === "warn") {
    console.warn("[API WARN]", JSON.stringify(logPayload));
  } else {
    console.error("[API ERROR]", JSON.stringify(logPayload));
  }

  // Respuesta al cliente: solo el mensaje genérico + requestId para soporte
  const clientMessage = isApiError
    ? (error.clientMessage ?? "Error al procesar la solicitud")
    : "Error interno del servidor";

  return NextResponse.json(
    {
      error: clientMessage,
      requestId, // Permite correlacionar con logs del servidor sin exponer detalles
    },
    { status: statusCode },
  );
}

/**
 * Respuesta de error de validación (400) — no loguea en server (no es un bug).
 */
export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

/**
 * Respuesta de no autorizado (401).
 */
export function unauthorized(message = "No autorizado"): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

/**
 * Respuesta de prohibido (403).
 */
export function forbidden(message = "Permisos insuficientes"): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

/**
 * Respuesta de rate limit (429).
 */
export function tooManyRequests(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: "Demasiados intentos. Espera un momento antes de reintentar." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}
