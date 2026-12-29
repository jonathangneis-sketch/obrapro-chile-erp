"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { AvisoPlanModulo } from "@/components/billing/AvisoPlanModulo";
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

  // Sin usuario o cargando: DashboardShell decide (loader, login o sesión de
  // demostración). El guard solo actúa sobre un usuario ya resuelto.
  const evaluable = !loading && !!user;

  // Módulo de permisos que protege la ruta. Ej: "/dashboard/rrhh/liquidaciones"
  // -> "rrhh"; "/dashboard/licitaciones-estudios" -> "licitaciones" (alias).
  const modulo = moduloDeRuta(pathname);
  const autorizado =
    !evaluable || modulo === null || modulo === "publico" || canAccess(modulo);

  /**
   * La decisión se calcula EN EL RENDER, no en un efecto. Antes se guardaba en
   * un estado que arrancaba en `null` y se resolvía en un useEffect; mientras
   * tanto se montaba la página no autorizada, que alcanzaba a disparar sus
   * consultas (permission-denied en consola, y en Cumpleaños una excepción sin
   * capturar) antes de la redirección. Auditoría de pantallas, 26-nov-2026.
   */
  useEffect(() => {
    if (autorizado) return;
    console.warn(`[RBAC] Acceso denegado a módulo: ${modulo}`);
    toast.error("No tienes permisos para acceder a esta sección.", {
      icon: <ShieldAlert size={16} className="text-[var(--status-error)]" />,
    });
    router.replace("/dashboard");
  }, [autorizado, modulo, router]);

  if (!autorizado) return null; // La redirección ya fue despachada
  return (
    <>
      {evaluable && <AvisoPlanModulo modulo={modulo} ruta={pathname} />}
      {children}
    </>
  );
}
