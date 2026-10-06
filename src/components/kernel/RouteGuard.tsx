"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { moduloDeRuta } from "@/lib/domain/rbac/permissions";
import { toast } from "sonner";
import { ShieldAlert } from "lucide-react";

/**
 * RouteGuard intercepta la navegación a nivel de cliente para proteger
 * los módulos principales según el RBAC real (`PERMISSIONS`).
 */
export function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { canAccess } = usePermissions();
  const { loading, user } = useAuth();
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);

  useEffect(() => {
    // Si está cargando o no hay usuario autenticado (se manejará en DashboardShell)
    if (loading || !user) {
      setIsAuthorized(null);
      return;
    }

    // Módulo de permisos que protege la ruta. Ej: "/dashboard/rrhh/liquidaciones"
    // -> "rrhh"; "/dashboard/licitaciones-estudios" -> "licitaciones" (alias).
    const modulo = moduloDeRuta(pathname);
    if (modulo === null || modulo === "publico") {
      setIsAuthorized(true);
      return;
    }

    // Validar RBAC
    const acceso = canAccess(modulo);
    setIsAuthorized(acceso);

    if (!acceso) {
      console.warn(`[RBAC] Acceso denegado a módulo: ${modulo}`);
      toast.error("No tienes permisos para acceder a esta sección.", {
        icon: <ShieldAlert size={16} className="text-[var(--status-error)]" />,
      });
      // Redirigir al inicio del dashboard
      router.replace("/dashboard");
    }
  }, [pathname, canAccess, loading, user, router]);

  // Mostrar fallback o nada mientras evalúa para evitar parpadeo de UI no autorizada
  if (isAuthorized === false) {
    return null; // El redirect ya fue despachado
  }

  // Aún evaluando, o autorizado
  return <>{children}</>;
}
