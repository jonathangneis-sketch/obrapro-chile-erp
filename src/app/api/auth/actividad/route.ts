import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { auditLogRepository } from "@/lib/repositories/AuditLogRepository";
import { handleApiError } from "@/lib/infrastructure/apiError";

/**
 * GET /api/auth/actividad
 *
 * Últimas acciones registradas en la bitácora de la organización realizadas POR
 * el usuario autenticado (alimenta el "Registro de actividad" de Mi Cuenta). Solo
 * devuelve SUS propias acciones: el uid y la organización salen del token
 * verificado, no de la URL.
 *
 * Reemplaza una consulta directa desde el navegador a
 * `organizaciones/{id}/audit_log`, que las reglas restringen a owner/editor: para
 * un lector o un ITO la lista salía vacía sin ningún aviso.
 */
export async function GET(request: NextRequest) {
  const ses = await verificarSesionStaff(request);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  const { uid, organizationId } = ses.sesion;

  try {
    const registros = await auditLogRepository.listByActor(organizationId, uid, 30);
    return NextResponse.json({
      actividades: registros.map((r) => ({
        id: r.id,
        accion: r.accion,
        entidad: r.entidad,
        entidadId: r.entidadId,
        fecha: r.fecha ? r.fecha.toISOString() : null,
      })),
    });
  } catch (error) {
    return handleApiError("auth/actividad", error, request);
  }
}
