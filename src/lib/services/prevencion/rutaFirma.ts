/** Piezas comunes de las rutas de registros con firma (solo servidor). */
import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { ErrorFirma } from "@/lib/domain/prevencion/firma/reglas";
import { ROLES_PREVENCION } from "@/lib/domain/prevencion/firma/permisos";
import type { ActorPrevencion } from "./firmaSesionService";

/** Exige sesión del panel y un rol que opere en obra. La empresa sale del token. */
export async function conActor(
  req: Request,
  contexto: string,
  hacer: (actor: ActorPrevencion) => Promise<Response>,
): Promise<Response> {
  const auth = await verificarSesionStaff(req, ROLES_PREVENCION);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { uid, organizationId, rolAplicacion, email } = auth.sesion;
  return responder(contexto, async () => {
    const usuario = await adminAuth().getUser(uid).catch(() => null);
    return hacer({ uid, organizationId, rolAplicacion, nombre: (usuario?.displayName || email || "Usuario").slice(0, 120) });
  });
}

/**
 * Rutas del QR: sin sesión, con tope por IP antes de consultar nada. Una
 * cuadrilla completa comparte la IP de la obra; por eso el tope es holgado.
 */
export async function conTopePublico(
  req: Request,
  contexto: string,
  max: number,
  hacer: (ip: string) => Promise<Response>,
): Promise<Response> {
  const ip = getClientIp(req);
  const rl = await checkRateLimitAsync(`${contexto}:${ip}`, { windowMs: 60_000, max });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Hay muchas solicitudes desde esta red. Espera un minuto e inténtalo de nuevo." },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  }
  return responder(contexto, () => hacer(ip));
}

export async function responder(contexto: string, hacer: () => Promise<Response>): Promise<Response> {
  try {
    return await hacer();
  } catch (err) {
    if (err instanceof ErrorFirma) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(`[${contexto}]`, err);
    return NextResponse.json({ error: "No se pudo completar. Inténtalo de nuevo." }, { status: 500 });
  }
}

/** Cuerpo JSON; un cuerpo roto es un error de la solicitud, no del servidor. */
export async function leerJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ErrorFirma("Solicitud no válida.", 400);
  }
}

export function responderPdf(bytes: Buffer, nombre: string): Response {
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nombre.replace(/[^\w.-]+/g, "-")}"`,
      // Trae RUT y firmas: ningún intermediario debe guardarlo.
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
