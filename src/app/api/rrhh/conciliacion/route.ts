/**
 * GET /api/rrhh/conciliacion — jornadas con horas extraordinarias pendientes
 * de aprobación.
 *
 * Corregido 28-ago-2026: usaba `db` del SDK CLIENTE (`@/lib/firebase`) dentro
 * de un route handler. Sin `window` esas consultas salen sin autenticar y
 * Firestore las rechaza con PERMISSION_DENIED, que el `catch` disfrazaba de
 * 500 genérico — la pantalla de conciliación se veía siempre vacía o con
 * "Error interno". Mismo bug que tenía la generación del archivo Previred.
 * Ver `AsistenciaAdminRepository`.
 */
import { NextRequest, NextResponse } from "next/server";
import { asistenciaAdminRepository } from "@/lib/repositories/AsistenciaAdminRepository";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    const resumenes = await asistenciaAdminRepository.listConHorasExtra(
      auth.sesion.organizationId,
    );
    return NextResponse.json(resumenes);
  } catch (error) {
    console.error("[api/rrhh/conciliacion GET] Error:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar las jornadas con horas extra." },
      { status: 500 },
    );
  }
}
