import { NextResponse } from "next/server";

/**
 * ⛔ RETIRADO (sep-2026) — este endpoint respondía `success: true` sin enviar
 * ningún correo (el envío real estaba comentado y solo se esperaba 1 segundo),
 * y no exigía sesión. Ninguna pantalla lo usa. Los correos reales salen por los
 * servicios de `src/lib/services/email/` desde rutas autenticadas
 * (p. ej. /api/rrhh/finiquitos/[id]/notificar). No reconectar sin reescribir.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Endpoint no implementado: no se envió ningún correo." },
    { status: 501 },
  );
}
