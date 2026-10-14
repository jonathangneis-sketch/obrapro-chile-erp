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
  /** true mientras no llegó la respuesta del servidor. */
  loading: boolean;
}

const PlanContext = createContext<PlanCompartido | null>(null);

export function SubscriptionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { plan, loading } = useSubscription();
  const valor = useMemo(() => ({ plan, loading }), [plan, loading]);
  return <PlanContext.Provider value={valor}>{children}</PlanContext.Provider>;
}

/**
 * Plan compartido. Fuera del proveedor devuelve "cargando" (sin plan), de modo
 * que ningún candado se dibuje por error.
 */
export function usePlanCompartido(): PlanCompartido {
  return useContext(PlanContext) ?? { plan: "free", loading: true };
}
