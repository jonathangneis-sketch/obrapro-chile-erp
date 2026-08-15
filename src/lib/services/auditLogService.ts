/**
 * Audit Log — registro inmutable de acciones críticas ("quién, qué, cuándo,
 * desde qué IP"), exigible en auditorías financieras/de gobernanza B2B.
 *
 * Generaliza el patrón ya usado en /api/asistencia/marcar/route.ts
 * (colección `audit_log_asistencia` bajo organizaciones/{orgId}) a cualquier
 * entidad. Server-side únicamente (Admin SDK vía `AuditLogRepository`) — nunca
 * importar desde código de cliente: un registro de auditoría escribible desde
 * el navegador no es confiable como evidencia, y además arrastraría
 * `firebase-admin` al bundle.
 *
 * Alcance actual: gobernanza de organización (invitar/unirse/revocar acceso —
 * /api/org/*, /api/auth/delete-account) y cambios de estado del módulo Legal
 * (`legalApplicationService`). Extender a más acciones críticas (aprobar EDP,
 * eliminar trabajador) requiere primero migrar esos flujos de escritura
 * directa desde cliente a rutas API con Admin SDK — no se puede registrar de
 * forma confiable una acción que el propio cliente ejecuta y reporta sobre sí
 * misma.
 *
 * La persistencia vive en `AuditLogRepository` (regla dura: Firestore solo
 * desde repositorios). Este archivo orquesta y define la política de fallo.
 */
import {
  auditLogRepository,
  type AuditLogEntry,
  type AuditLogRecord,
} from "@/lib/repositories/AuditLogRepository";

export type { AuditLogEntry, AuditLogRecord };

/**
 * Registra una entrada de auditoría de forma NO FATAL.
 *
 * Por qué no relanza: los 5 consumidores en producción son flujos de
 * gobernanza (invitar, unirse, revocar, eliminar cuenta) donde perder la línea
 * de bitácora es molesto pero perder la operación es peor — un usuario que no
 * puede completar su onboarding porque falló un log es un fallo mayor que un
 * registro faltante. Ese criterio se hereda de /api/asistencia/marcar.
 *
 * Los dominios donde la evidencia pesa más que la disponibilidad deben usar
 * `auditLogService.registrar()`, que sí propaga el error (ver más abajo).
 */
export async function registrarAuditoria(entry: AuditLogEntry): Promise<void> {
  try {
    await auditLogRepository.append(entry);
  } catch (err) {
    console.error("[auditLogService] No se pudo registrar auditoría:", err);
  }
}

export class AuditLogService {
  /**
   * Registra una entrada y PROPAGA cualquier fallo al llamador.
   *
   * Por qué falla en vez de tragarse el error, al revés que
   * `registrarAuditoria()`: esta variante es para dominios donde el registro
   * ES parte del acto, no un subproducto observable de él. En materia legal y
   * contractual, un cambio de estado sin autor ni fecha registrados no es un
   * cambio "casi bien hecho": es un cambio que no se puede defender ante un
   * tercero. Preferimos una operación que el usuario ve fallar y reintenta,
   * antes que un historial con huecos silenciosos que nadie descubre hasta que
   * hay un juicio.
   *
   * El llamador es responsable de traducir este fallo a un mensaje honesto
   * sobre qué alcanzó a persistirse (ver `legalApplicationService`).
   */
  async registrar(entrada: AuditLogEntry): Promise<void> {
    await auditLogRepository.append(entrada);
  }

  /**
   * Historial de auditoría de una entidad, más reciente primero.
   *
   * Recibe `organizationId` explícito y no lo deriva de una sesión ambiente
   * porque este servicio corre server-side en contextos sin request implícito
   * (rutas API, jobs). El llamador ya verificó la sesión y conoce el tenant;
   * pasarlo explícito evita que este servicio adivine mal a qué organización
   * pertenece la lectura, que en multi-tenant es una fuga de datos, no un bug
   * cosmético.
   */
  async listarPorEntidad(
    organizationId: string,
    entidadTipo: string,
    entidadId: string,
  ): Promise<AuditLogRecord[]> {
    return auditLogRepository.listByEntity(organizationId, entidadTipo, entidadId);
  }
}

export const auditLogService = new AuditLogService();
