/**
 * Sesión invitada (recorrido sin cuenta).
 *
 * Única regla para decidir si el usuario actual es un invitado: sesión
 * anónima de Firebase o UID con el prefijo reservado del recorrido guiado.
 * Antes estaba copiada en más de veinte pantallas y hooks; cualquier cambio
 * del prefijo ahora se hace solo aquí.
 */

/** Prefijo reservado para los UID del recorrido guiado sin cuenta. */
export const PREFIJO_UID_INVITADO = "demo-";

interface UsuarioMinimo {
  uid?: string | null;
  isAnonymous?: boolean | null;
}

/** true si no hay sesión real (anónima o del recorrido guiado). */
export function esSesionInvitada(user: UsuarioMinimo | null | undefined): boolean {
  if (!user) return false;
  if (user.isAnonymous) return true;
  return typeof user.uid === "string" && user.uid.startsWith(PREFIJO_UID_INVITADO);
}
