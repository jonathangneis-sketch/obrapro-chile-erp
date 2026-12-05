import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import type { RolObrasPro } from "@/types/core";

export const runtime = "nodejs";

/**
 * SEC-04 (oct-2026): esta ruta llamaba a `verificarSesionStaff` SIN lista de
 * roles, así que bastaba con cualquier sesión de staff para escribir en la
 * ficha de un trabajador — incluidos `ITO` (que por definición es "solo
 * lectura + observaciones"), `CLIENTE` y `SUBCONTRATISTA`, que no deberían ver
 * datos de personal de la empresa contratante.
 *
 * La entrega de EPP es un hecho de seguridad del trabajador: lo registra quien
 * lo entrega (RR.HH. o la jefatura en terreno), no quien consulta.
 * Fail-closed: si el claim de rol falta, se rechaza.
 */
const ROLES_QUE_REGISTRAN_EPP: readonly RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
  "JEFE_TERRENO",
];

/**
 * POST /api/rrhh/trabajadores/[id]/epp
 *
 * Registra la entrega de elementos de protección personal.
 *
 * Antes escribía con el SDK de CLIENTE (`@/lib/firebase`) desde un route
 * handler: sin `request.auth` server-side, Firestore Rules lo rechazaba (o,
 * si las reglas eran laxas, escribía sin quedar sujeto a ellas). Además
 * apuntaba a `organizaciones/{orgId}/trabajadores/{id}` — una subcolección
 * heredada que ya no es la fuente de verdad (la canónica es la colección
 * plana `trabajadores`, ver `RRHHDocumentosRepository`) — así que la entrega
 * quedaba guardada donde ninguna otra pantalla la busca. `fechaEntregaEPP`
 * la pone el servidor: nunca se confía en una fecha que mande el cliente.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const authResult = await verificarSesionStaff(req, ROLES_QUE_REGISTRAN_EPP);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: "No autorizado" },
        { status: authResult.status },
      );
    }
    // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
    const accesoModulo = await verificarModuloDelPlan(authResult.sesion.organizationId, "rrhh");
    if (!accesoModulo.ok) {
      return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
    }
    const sesion = authResult.sesion;

    const cuerpo = (await req.json().catch(() => null)) as {
      eppDetalle?: unknown;
    } | null;
    if (!cuerpo || typeof cuerpo !== "object") {
      return NextResponse.json(
        { error: "El cuerpo de la solicitud no es válido." },
        { status: 400 },
      );
    }
    const eppDetalle = cuerpo.eppDetalle;
    const detalleValido =
      eppDetalle === undefined ||
      eppDetalle === null ||
      (typeof eppDetalle === "string" && eppDetalle.length <= 2000) ||
      (Array.isArray(eppDetalle) &&
        eppDetalle.length <= 100 &&
        eppDetalle.every((x) => typeof x === "string" && x.length <= 200));
    if (!detalleValido) {
      return NextResponse.json(
        { error: "El detalle de EPP no tiene un formato válido." },
        { status: 400 },
      );
    }
    const ahora = new Date().toISOString();

    const actualizado = await liquidacionAdminRepository.actualizarTrabajador(
      id,
      sesion.organizationId,
      {
        "seguridad.eppEntregado": true,
        "seguridad.fechaEntregaEPP": ahora,
        "seguridad.eppDetalle": eppDetalle ?? null,
        // Campo legado, mantenido por compatibilidad con lecturas antiguas.
        fechaEntregaEPP: ahora,
      },
    );

    if (!actualizado) {
      return NextResponse.json(
        { error: "El trabajador no existe." },
        { status: 404 },
      );
    }

    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad: "trabajador",
      entidadId: id,
      accion: "epp_entregado",
      realizadoPor: sesion.uid,
      valorNuevo: { eppDetalle },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(`Error POST /api/rrhh/trabajadores/epp:`, error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
