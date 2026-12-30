"use client";

/**
 * Plan de la organización, compartido por todo el panel.
 *
 * `useSubscription` hace un fetch a `/api/billing/status` en CADA componente
 * que lo usa. El menú lateral, la barra superior y el buscador necesitan el
 * plan a la vez; con este proveedor se pide una sola vez y los tres leen el
 * mismo valor. El enforcement real sigue siendo server-side: esto solo decide
 * qué candados se dibujan.
 */

import React, { createContext, useContext, useMemo } from "react";
import { useSubscription } from "@/hooks/useSubscription";
import type { Plan } from "@/types/billing";

interface PlanCompartido {
  plan: Plan;
  /**
   * true mientras el plan NO se conoce: cargando, o falló la carga (`error`).
   * Los consumidores no dibujan candados mientras sea true: con el plan
   * desconocido no se concede ni se quita nada (COB-12); el servidor aplica el
   * plan real en cada acción.
   */
  loading: boolean;
  /** true si la carga del plan falló. Mostrar `AvisoPlanNoVerificado`. */
  error?: boolean;
  /** Vuelve a pedir el plan. */
  reintentar?: () => void;
  /**
   * Tope de proyectos activos de esta suscripción (un `pro` anterior al tope de
   * 5 obras conserva ilimitados). Ausente = usar el del plan.
   */
  maxProyectos?: number;
  /** Prueba gratis en curso (30-dic-2026): días que quedan y fecha de término. */
  prueba?: { diasParaVencer: number | null; venceEn: string | null } | null;
  /** La prueba gratis terminó sin contratar un plan. */
  pruebaTerminada?: boolean;
}

const PlanContext = createContext<PlanCompartido | null>(null);

export function SubscriptionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { plan, loading, error, planConocido, reintentar, maxProyectos, fase, diasParaVencer, venceEn } =
    useSubscription();
  const valor = useMemo(
    () => ({
      plan,
      loading: loading || !planConocido,
      error,
      reintentar,
      maxProyectos,
      prueba: fase === "prueba" ? { diasParaVencer, venceEn } : null,
      pruebaTerminada: fase === "prueba_terminada",
    }),
    [plan, loading, planConocido, error, reintentar, maxProyectos, fase, diasParaVencer, venceEn],
  );
  return <PlanContext.Provider value={valor}>{children}</PlanContext.Provider>;
}

/**
 * Plan compartido. Fuera del proveedor devuelve "cargando" (sin plan), de modo
 * que ningún candado se dibuje por error.
 */
export function usePlanCompartido(): PlanCompartido {
  return useContext(PlanContext) ?? { plan: "free", loading: true };
}
