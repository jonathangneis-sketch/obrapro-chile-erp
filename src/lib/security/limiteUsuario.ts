/**
 * Topes por persona, empresa o destinatario sobre el limitador de siempre
 * (el middleware solo limita por IP). Devuelven la respuesta 429 o `null`.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";

const UNA_HORA = 60 * 60_000;

export async function limitar(clave: string, maximo: number, windowMs = 60_000): Promise<NextResponse | null> {
  const rl = await checkRateLimit(clave, { maxRequests: maximo, windowMs });
  if (rl.allowed) return null;
  return NextResponse.json(
    { error: "Hiciste demasiadas solicitudes seguidas. Espera un momento e inténtalo de nuevo." },
    { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetInMs ?? windowMs) / 1000))) } },
  );
}

/** Envío de correos de invitación: tope por empresa y por destinatario. */
export async function limitarInvitacion(organizationId: string, email: string): Promise<NextResponse | null> {
  // El correo va como huella: no queda un dato personal en las claves.
  const destino = createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
  return (
    (await limitar(`invitacion-empresa:${organizationId}`, 40, UNA_HORA)) ??
    (await limitar(`invitacion-destino:${destino}`, 5, UNA_HORA))
  );
}
