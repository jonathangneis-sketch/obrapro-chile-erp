/**
 * ObraPro Chile — Rol de aplicación de cada miembro, fuente server-side.
 *
 * ┌─ POR QUÉ EXISTE ─────────────────────────────────────────────────────────┐
 * El rol de aplicación (`RolObrasPro`) de una persona vivía solo en
 * `usuarios/{uid}.rolAplicacion`, un documento que el propio usuario puede
 * escribir (`firestore.rules`: `allow write: if isSelf(uid)`). `/api/auth/claims`
 * lo acota por el techo del tenancy, pero DENTRO de ese techo cualquier editor
 * podía reasignarse: un administrador bajaba a alguien de ADMIN a BODEGUERO y
 * esa persona volvía a ADMIN editando su propio documento y refrescando el token.
 * Un cambio de rol que el afectado puede deshacer solo no es un cambio de rol.
 *
 * Esta colección la escribe ÚNICAMENTE el Admin SDK (invitación aceptada y
 * cambio de rol). No tiene regla propia en `firestore.rules` a propósito: cae en
 * el fallback `allow read, write: if false`, así que ningún cliente puede leerla
 * ni escribirla. `/api/auth/claims` la consulta primero y solo cae a
 * `usuarios/{uid}` para miembros anteriores a este registro.
 *
 * Id determinístico `${organizationId}_${uid}`: una persona tiene un solo rol por
 * organización y la escritura es idempotente.
 *
 * SERVER-ONLY: usa el Admin SDK. Nunca importar desde código de cliente.
 * └──────────────────────────────────────────────────────────────────────────┘
 */
import { adminDb } from "@/lib/firebaseAdmin";

export const COLECCION_ROLES_MIEMBROS = "roles_miembros";

function idRol(organizationId: string, uid: string): string {
  return `${organizationId}_${uid}`;
}

/** Rol de aplicación registrado para el miembro, o `undefined` si no hay registro. */
export async function getRolAplicacionMiembro(
  organizationId: string,
  uid: string,
): Promise<string | undefined> {
  const snap = await adminDb()
    .collection(COLECCION_ROLES_MIEMBROS)
    .doc(idRol(organizationId, uid))
    .get();
  if (!snap.exists) return undefined;
  const v = snap.data()?.rolAplicacion;
  return typeof v === "string" ? v : undefined;
}

/** Fija (o reemplaza) el rol de aplicación del miembro. */
export async function setRolAplicacionMiembro(
  organizationId: string,
  uid: string,
  rolAplicacion: string,
  actualizadoPor: string,
): Promise<void> {
  await adminDb()
    .collection(COLECCION_ROLES_MIEMBROS)
    .doc(idRol(organizationId, uid))
    .set({
      organizationId,
      uid,
      rolAplicacion,
      actualizadoPor,
      actualizadoEn: new Date().toISOString(),
    });
}

/**
 * Registra el rol solo si el miembro aún no tiene uno. `create` es atómico: si
 * un administrador lo fija al mismo tiempo, gana el del administrador.
 */
export async function registrarRolAplicacionSiFalta(
  organizationId: string,
  uid: string,
  rolAplicacion: string,
): Promise<void> {
  try {
    await adminDb()
      .collection(COLECCION_ROLES_MIEMBROS)
      .doc(idRol(organizationId, uid))
      .create({
        organizationId,
        uid,
        rolAplicacion,
        actualizadoPor: "sistema",
        actualizadoEn: new Date().toISOString(),
      });
  } catch (err) {
    const ALREADY_EXISTS = 6;
    if ((err as { code?: unknown }).code !== ALREADY_EXISTS) throw err;
  }
}

/** Borra el registro (al remover al miembro). Best-effort: nunca relanza. */
export async function deleteRolAplicacionMiembro(
  organizationId: string,
  uid: string,
): Promise<void> {
  try {
    await adminDb()
      .collection(COLECCION_ROLES_MIEMBROS)
      .doc(idRol(organizationId, uid))
      .delete();
  } catch (err) {
    console.error("[RolesMiembrosAdminRepository] No se pudo borrar el rol:", err);
  }
}
