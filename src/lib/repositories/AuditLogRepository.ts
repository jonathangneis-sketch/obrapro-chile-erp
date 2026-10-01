/**
 * ObraPro Chile — Repositorio de la bitácora de auditoría.
 *
 * ┌─ POR QUÉ EXISTE ESTE ARCHIVO ────────────────────────────────────────────┐
 * `auditLogService` ya existía (ago-2026) pero escribía a Firestore
 * directamente desde la capa de servicio, violando la regla dura del proyecto
 * ("Firestore solo desde `src/lib/repositories/`", CLAUDE.md + DATA_MODEL.md
 * §Reglas transversales 6). Este repositorio extrae esa persistencia sin
 * cambiar el contrato de datos ni la colección: es un refactor de capas, no
 * un hogar nuevo.
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * HOGAR ÚNICO: `organizaciones/{orgId}/audit_log`.
 * No se inventa una colección nueva a propósito. Esa ruta ya está declarada y
 * blindada en `firestore.rules` como append-only con `allow create: if false`
 * y excluida explícitamente del catch-all `{path=**}` — es decir, Firestore
 * RECHAZA cualquier escritura que no venga del Admin SDK. Crear una segunda
 * colección de auditoría (p. ej. la `audit_logs` plana de raíz, que sí es
 * escribible por el cliente) rompería la regla "un solo hogar por entidad" y,
 * peor, degradaría la evidencia: una bitácora que el propio cliente puede
 * escribir no sirve como prueba de nada.
 *
 * SERVER-ONLY. Usa el Admin SDK (`adminDb()`); nunca importar desde código de
 * cliente — arrastraría `firebase-admin` al bundle del navegador.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

/**
 * Entrada de auditoría tal como la escribe el llamador.
 *
 * Los nombres de campo (`entidad`, `realizadoPor`, `valorAnterior`…) se
 * mantienen EXACTAMENTE como los documentos ya persistidos por los 5
 * consumidores en producción (`/api/org/*`, `/api/auth/delete-account`).
 * Renombrarlos a un esquema "más lindo" partiría la colección en dos formatos
 * incompatibles y dejaría el historial existente ilegible para las consultas.
 */
export interface AuditLogEntry {
  organizationId: string;
  /** Tipo de entidad afectada, ej. "invitacion", "membresia", "legal_contrato". */
  entidad: string;
  entidadId: string;
  /** Acción realizada, en minúscula, ej. "creado", "revocado", "estado_actualizado". */
  accion: string;
  /** uid de quien ejecuta la acción. */
  realizadoPor: string;
  rolUsuario?: string | null;
  valorAnterior?: unknown;
  valorNuevo?: unknown;
  motivo?: string;
  ipCliente?: string | null;
}

/** Entrada ya persistida, con su id de documento y la fecha resuelta del servidor. */
export interface AuditLogRecord extends AuditLogEntry {
  id: string;
  /** `null` mientras el `serverTimestamp()` no ha sido resuelto por el servidor. */
  fecha: Date | null;
}

function comoString(valor: unknown, porDefecto: string): string {
  return typeof valor === "string" ? valor : porDefecto;
}

function comoStringONull(valor: unknown): string | null {
  return typeof valor === "string" ? valor : null;
}

function comoFecha(valor: unknown): Date | null {
  return valor instanceof Timestamp ? valor.toDate() : null;
}

export class AuditLogRepository {
  private coleccion(organizationId: string) {
    return adminDb().collection(`organizaciones/${organizationId}/audit_log`);
  }

  /**
   * Agrega una entrada. Solo `add` — nunca `set` sobre un id conocido ni
   * `update`: la bitácora es append-only por diseño (mismo criterio que
   * `audit_log_asistencia`). Un id determinístico aquí sería contraproducente:
   * permitiría sobrescribir un registro previo, que es justo lo que una
   * auditoría debe impedir. La única clave natural de una acción es "ocurrió",
   * y ocurre una vez.
   *
   * `timestamp` se sella con `serverTimestamp()` y no con la hora del
   * llamador: la fecha de un registro de auditoría no puede depender del reloj
   * de quien está siendo auditado.
   */
  async append(entry: AuditLogEntry): Promise<void> {
    await this.coleccion(entry.organizationId).add({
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
  }

  /**
   * Historial completo de una entidad, más reciente primero.
   *
   * El orden se resuelve en memoria y NO con un `orderBy("timestamp")` en la
   * consulta: dos filtros de igualdad los sirve Firestore con índices de campo
   * único (merge join), mientras que agregar el `orderBy` exigiría desplegar
   * un índice compuesto sobre una subcolección. El historial de UNA entidad se
   * mide en decenas de registros, así que ordenar en memoria evita un
   * `FAILED_PRECONDITION` en producción a cambio de un costo despreciable.
   *
   * El `organizationId` acota la consulta a la subcolección del tenant: la
   * ruta misma es la barrera multi-tenant, no un `where` que se pueda omitir.
   */
  async listByEntity(
    organizationId: string,
    entidad: string,
    entidadId: string,
  ): Promise<AuditLogRecord[]> {
    const snap = await this.coleccion(organizationId)
      .where("entidad", "==", entidad)
      .where("entidadId", "==", entidadId)
      .get();

    const registros: AuditLogRecord[] = snap.docs.map((documento) => {
      const data: Record<string, unknown> = documento.data();
      return {
        id: documento.id,
        organizationId,
        entidad: comoString(data.entidad, entidad),
        entidadId: comoString(data.entidadId, entidadId),
        accion: comoString(data.accion, "desconocida"),
        realizadoPor: comoString(data.realizadoPor, "desconocido"),
        rolUsuario: comoStringONull(data.rolUsuario),
        valorAnterior: data.valorAnterior ?? null,
        valorNuevo: data.valorNuevo ?? null,
        motivo: comoStringONull(data.motivo) ?? undefined,
        ipCliente: comoStringONull(data.ipCliente),
        fecha: comoFecha(data.timestamp),
      };
    });

    // Las entradas sin `fecha` resuelta van al final: son escrituras cuyo
    // serverTimestamp aún no confirma el servidor, no las más antiguas.
    return registros.sort((a, b) => {
      if (a.fecha === null) return 1;
      if (b.fecha === null) return -1;
      return b.fecha.getTime() - a.fecha.getTime();
    });
  }

  /**
   * Últimas acciones realizadas POR una persona dentro de la organización
   * (p. ej. el "Registro de actividad" de Mi Cuenta), más reciente primero.
   *
   * Un solo filtro de igualdad (`realizadoPor`) → no requiere índice compuesto;
   * el orden se resuelve en memoria, igual que `listByEntity`. Se leen a lo más
   * `maxLeidos` documentos: suficiente para el historial reciente de una persona.
   * Antes esta pantalla consultaba la subcolección desde el navegador, donde las
   * reglas (`audit_log`: solo owner/editor) la dejaban vacía para cualquier
   * lector — y el error se tragaba con un console.error.
   */
  async listByActor(
    organizationId: string,
    uid: string,
    limite = 30,
    maxLeidos = 300,
  ): Promise<AuditLogRecord[]> {
    const snap = await this.coleccion(organizationId)
      .where("realizadoPor", "==", uid)
      .limit(maxLeidos)
      .get();

    const registros: AuditLogRecord[] = snap.docs.map((documento) => {
      const data: Record<string, unknown> = documento.data();
      return {
        id: documento.id,
        organizationId,
        entidad: comoString(data.entidad, "desconocida"),
        entidadId: comoString(data.entidadId, ""),
        accion: comoString(data.accion, "desconocida"),
        realizadoPor: comoString(data.realizadoPor, uid),
        rolUsuario: comoStringONull(data.rolUsuario),
        valorAnterior: null,
        valorNuevo: null,
        motivo: comoStringONull(data.motivo) ?? undefined,
        ipCliente: null,
        fecha: comoFecha(data.timestamp),
      };
    });

    return registros
      .sort((a, b) => {
        if (a.fecha === null) return 1;
        if (b.fecha === null) return -1;
        return b.fecha.getTime() - a.fecha.getTime();
      })
      .slice(0, limite);
  }
}

export const auditLogRepository = new AuditLogRepository();
