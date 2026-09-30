import { NextResponse } from "next/server";

/**
 * ⛔ RETIRADO (sep-2026) — este endpoint "sugería partidas con IA" armando una
 * lista fija (con cantidades inventadas) sobre el catálogo de la organización,
 * y si no había sesión válida usaba una organización por defecto (`demo-org-123`).
 * Ninguna pantalla lo usa. No reconectar sin reescribir con sesión obligatoria
 * (`verificarSesionStaff`) y un motor real detrás.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Endpoint no implementado." },
    { status: 501 },
  );
}
