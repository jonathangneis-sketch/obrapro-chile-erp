/**
 * POST /api/rrhh/liquidaciones/[id]/pagar
 *
 * Marca una liquidación EMITIDA como pagada. La organización sale del token
 * verificado (nunca del body) y la transición se valida en el servidor con la
 * misma función pura que usa la UI (`motivoNoPagable`).
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

const LIMITE_PAGO = { maxRequests: 120, windowMs: 60_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Falta el id de la liquidación." }, { status: 400 });
  }

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  const limite = await checkRateLimit(`pagar-liq:${sesion.uid}`, LIMITE_PAGO);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
  }

  try {
    const pagadaEn = new Date().toISOString();
    const r = await liquidacionAdminRepository.marcarPagada(id, sesion.organizationId, pagadaEn);
    if (!r.ok) {
      if (r.motivo === "no_encontrada") {
        return NextResponse.json(
          { error: "La liquidación no existe o no pertenece a tu organización." },
          { status: 404 },
        );
      }
      return NextResponse.json(
        { error: `No se puede marcar como pagada: ${r.detalle ?? "estado no válido"}.` },
        { status: 409 },
      );
    }

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "liquidacion_sueldo",
      entidadId: id,
      accion: "pagada",
      realizadoPor: sesion.uid,
      rolUsuario: sesion.rolAplicacion,
      valorNuevo: { estado: "pagada", pagadaEn },
      motivo: "Liquidación marcada como pagada",
      ipCliente: getClientIp(request),
    });

    return NextResponse.json({ ok: true, pagadaEn });
  } catch (error) {
    console.error("[api/rrhh/liquidaciones/pagar] Error:", error);
    return NextResponse.json({ error: "Error interno al marcar la liquidación como pagada." }, { status: 500 });
  }
}
