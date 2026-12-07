"use client";

/**
 * usePlanLimits — DEPRECADO
 *
 * Este archivo era un simulador local (mock) que almacenaba el plan en
 * localStorage. Ha sido reemplazado por `useSubscription` (conectado al
 * backend real de Firestore + Flow).
 *
 * Este shim existe SOLO para no romper imports residuales durante la
 * migración. Eliminar una vez que no exista ningún import de este archivo.
 *
 * @deprecated Usa `useSubscription` o `useProGate` en su lugar.
 */
import { useSubscription } from "./useSubscription";

export type PlanLevel = "free" | "pro" | "enterprise";

/** @deprecated Usa useSubscription */
export function usePlanLimits() {
  const sub = useSubscription();
  return {
    planName: sub.plan.toUpperCase() as string,
    canAutomateApu: sub.isPro,
    canExportPdf: sub.canExportPdf,
    maxProjects: sub.maxProyectos,
    // simulateUpgrade queda como no-op para no romper código legacy
    simulateUpgrade: (_plan: string) => {
      void _plan;
      console.warn(
        "[usePlanLimits] simulateUpgrade() está deprecado y ya no tiene efecto. " +
        "Para actualizar el plan, usa el Checkout de Flow en /dashboard/billing."
      );
    },
    limits: {
      canAutomateApu: sub.isPro,
      canExportPdf: sub.canExportPdf,
      maxProjects: sub.maxProyectos,
      hasPrioritySupport: false,
      allowsPrivateDatabase: false,
    },
  };
}
