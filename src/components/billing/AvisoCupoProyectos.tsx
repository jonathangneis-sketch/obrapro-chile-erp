"use client";

import { useEffect, useState } from "react";
import { AvisoLimitePlan } from "@/components/billing/AvisoLimitePlan";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { ProyectoRepository } from "@/lib/repositories/ProyectoRepository";
import { mensajeLimiteProyectos, proyectoConsumeCupo } from "@/lib/domain/proyectos/cupoProyectos";
import { planConfig, planLimits } from "@/types/billing";

/** Avisa que no queda cupo de proyectos. Si no se puede contar, no dice nada. */
export function AvisoCupoProyectos() {
  const { plan, loading, maxProyectos } = usePlanCompartido();
  const [activos, setActivos] = useState<number | null>(null);
  const maximo = maxProyectos ?? planLimits(plan).maxProyectos;
  const hayTope = !loading && Number.isFinite(maximo);

  useEffect(() => {
    if (!hayTope) return;
    let vigente = true;
    ProyectoRepository.getAll()
      .then((lista) => {
        const n = lista.filter((p) => proyectoConsumeCupo(p as Parameters<typeof proyectoConsumeCupo>[0])).length;
        if (vigente) setActivos(n);
      })
      .catch((e) => console.error("[AvisoCupoProyectos]", e));
    return () => {
      vigente = false;
    };
  }, [hayTope]);

  if (!hayTope || activos === null || activos < maximo) return null;
  return <AvisoLimitePlan mensaje={mensajeLimiteProyectos(plan, planConfig(plan).nombre, maximo)} />;
}
