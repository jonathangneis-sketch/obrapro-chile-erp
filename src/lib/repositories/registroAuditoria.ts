/**
 * Registro de auditoría de los repositorios base (`audit_logs`).
 *
 * Módulo PURO: arma el documento que se guarda, sin hablar con Firebase.
 *
 * Qué se guarda y qué no:
 * `audit_logs` es una colección plana que cualquier miembro de la organización
 * puede leer (tenancy simple en `firestore.rules`). Copiar ahí el contenido
 * completo del documento —`payload` y `previousData`— filtraba a cualquier rol
 * las cifras de propuestas y oportunidades del CRM, que sus propias colecciones
 * reservan a Administrador, Super administrador y Gerente de proyecto.
 *
 * Por eso solo se guardan los NOMBRES de los campos tocados: sirve para saber
 * quién cambió qué, sin exponer los valores.
 */
export interface ContextoAuditoria {
  organizationId: string;
  userId: string;
}

export type AccionAuditoria = "CREATE" | "UPDATE" | "DELETE";

export interface RegistroAuditoria {
  organizationId: string;
  userId: string;
  action: AccionAuditoria;
  collection: string;
  documentId: string;
  /** Nombres de los campos que se escribieron (nunca sus valores). */
  camposModificados: string[];
  timestamp: string;
}

export function construirRegistroAuditoria(
  context: ContextoAuditoria,
  action: AccionAuditoria,
  collectionName: string,
  docId: string,
  payload: Record<string, unknown> | null,
  ahoraIso: string,
): RegistroAuditoria {
  const campos =
    action === "DELETE" || !payload ? [] : Object.keys(payload).sort();
  return {
    organizationId: context.organizationId,
    userId: context.userId,
    action,
    collection: collectionName,
    documentId: docId,
    camposModificados: campos,
    timestamp: ahoraIso,
  };
}
