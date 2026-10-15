import { NextResponse } from "next/server";

/**
 * Respuesta JSON del portal: nunca se guarda en caché (datos personales).
 * Una sola forma para todas las rutas de Perfil, Derechos, Empresa y Accidente.
 */
export function json(cuerpo: unknown, status = 200): NextResponse {
  return NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
}
