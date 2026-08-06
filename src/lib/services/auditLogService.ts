/**
 * Audit Log — registro inmutable de acciones críticas ("quién, cuándo, desde
 * qué IP"), exigible en auditorías financieras/de gobernanza B2B.
 *
 * Generaliza el patrón ya usado en /api/asistencia/marcar/route.ts
 * (colección `audit_log_asistencia` bajo organizaciones/{orgId}) a cualquier
 * entidad. Server-side únicamente (Admin SDK) — nunca importar desde
 * código de cliente: un registro de auditoría escribible desde el navegador
 * no es confiable como evidencia.
 *
 * Alcance actual: acciones de gobernanza de organización (invitar/unirse/
 * revocar acceso — /api/org/*). Extender a más acciones críticas (aprobar
 * EDP, eliminar trabajador, subir contrato) requiere primero migrar esos
 * flujos de escritura directa desde cliente a rutas API con Admin SDK — no
 * se puede registrar de forma confiable una acción que el propio cliente
 * ejecuta y reporta sobre sí misma.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";

export interface AuditLogEntry {
  organizationId: string;
  /** Tipo de entidad afectada, ej. "invitacion", "membresia", "trabajador". */
  entidad: string;
  entidadId: string;
  /** Acción realizada, ej. "creado", "revocado", "aprobado", "eliminado". */
  accion: string;
  /** uid de quien ejecuta la acción. */
  realizadoPor: string;
  rolUsuario?: string | null;
  valorAnterior?: unknown;
  valorNuevo?: unknown;
  motivo?: string;
  ipCliente?: string | null;
}

/**
 * Registra una entrada de auditoría inmutable. No-fatal por diseño: un fallo
 * al escribir el log NUNCA debe bloquear la acción de negocio que lo originó
 * (ver mismo criterio en /api/asistencia/marcar). Se loguea el error para
 * monitoreo, pero la función no relanza la excepción.
 */
export async function registrarAuditoria(entry: AuditLogEntry): Promise<void> {
  try {
    const db = adminDb();
    await db
      .collection(`organizaciones/${entry.organizationId}/audit_log`)
      .add({
        entidad: entry.entidad,
        entidadId: entry.entidadId,
        accion: entry.accion,
        realizadoPor: entry.realizadoPor,
        rolUsuario: entry.rolUsuario ?? null,
        valorAnterior: entry.valorAnterior ?? null,
        valorNuevo: entry.valorNuevo ?? null,
        motivo: entry.motivo ?? null,
        ipCliente: entry.ipCliente ?? null,
        timestamp: FieldValue.serverTimestamp(),
      });
  } catch (err) {
    console.error("[auditLogService] No se pudo registrar auditoría:", err);
  }
}
