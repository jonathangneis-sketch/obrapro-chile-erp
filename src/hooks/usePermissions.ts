import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import type { RolObrasPro } from "@/types/core";

export function usePermissions() {
  const { sesion } = useAuth();

  /**
   * Rol granular de aplicación (RolObrasPro) — controla show/hide de módulos en UI.
   * Viene de `usuarios/{uid}.rolAplicacion` resuelto en AuthContext.
   * Fallback a "CLIENTE" (mínimo privilegio) si la sesión aún no está lista.
   */
  const currentRole: RolObrasPro = sesion?.rolAplicacion ?? "CLIENTE";

  /**
   * ¿Puede el usuario acceder a un módulo?
   * Comprueba el PERMISSIONS map con el rolAplicacion granular.
   */
  const canAccess = (modulo: string): boolean => {
    if (!PERMISSIONS[modulo]) return false;
    return PERMISSIONS[modulo].includes(currentRole);
  };

  /**
   * ¿Puede el usuario escribir en un módulo?
   * Doble check: el rolAplicacion tiene acceso al módulo Y
   * el rolTenancy no es "lector" (enforcement real en Firestore).
   * ITO y CLIENTE son siempre solo-lectura a nivel de aplicación.
   */
  const canWrite = (modulo: string): boolean => {
    if (!canAccess(modulo)) return false;
    if (sesion?.rolTenancy === "lector") return false;
    if (currentRole === "ITO" || currentRole === "CLIENTE") return false;
    return true;
  };

  /** Retorna el rol granular actual para uso en labels y condicionales de UI. */
  const getRole = (): RolObrasPro => currentRole;

  /**
   * ¿Es el usuario de solo lectura a nivel de tenancy?
   * Usar para deshabilitar formularios y botones de acción de forma global.
   */
  const isReadOnly = (): boolean => sesion?.rolTenancy === "lector";

  return {
    canAccess,
    canWrite,
    getRole,
    isReadOnly,
  };
}
