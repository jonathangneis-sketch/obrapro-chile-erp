import { useAuth } from "@/contexts/AuthContext";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { RolObrasPro } from "@/types/core";

export function usePermissions() {
  const { sesion } = useAuth();

  // Asumimos que el RolObrasPro está guardado en el JWT bajo claims.role o en session.rol
  const currentRole =
    ((sesion as { rol?: string })?.rol as RolObrasPro) || "CLIENTE";

  const canAccess = (modulo: string): boolean => {
    if (!PERMISSIONS[modulo]) return false;
    return PERMISSIONS[modulo].includes(currentRole);
  };

  const canWrite = (modulo: string): boolean => {
    if (!canAccess(modulo)) return false;
    if (currentRole === "ITO" || currentRole === "CLIENTE") return false;
    return true;
  };

  const getRole = (): RolObrasPro => currentRole;

  return {
    canAccess,
    canWrite,
    getRole,
  };
}
