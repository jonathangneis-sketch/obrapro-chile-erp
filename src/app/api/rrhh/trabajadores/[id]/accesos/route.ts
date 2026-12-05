/**
 * GET /api/rrhh/trabajadores/[id]/accesos
 *
 * Últimos accesos (y intentos fallidos o bloqueados) al Portal del Trabajador,
 * para que RR.HH. detecte «alguien intentó entrar a la cuenta de Fulano a las
 * 3 am». Los datos ya vienen enmascarados (RUT parcial, IP truncada).
 * Solo roles de nómina; el repositorio filtra por la organización de la sesión.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { portalSeguridadRepository } from "@/lib/repositories/PortalSeguridadRepository";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  try {
    const accesos = await portalSeguridadRepository.listarAccesos(
      auth.sesion.organizationId,
      id,
      20,
    );
    return NextResponse.json({ accesos });
  } catch (error) {
    console.error("[api/rrhh/trabajadores/accesos] Error:", error);
    return NextResponse.json(
      { error: "No se pudo leer el registro de accesos." },
      { status: 500 },
    );
  }
}
