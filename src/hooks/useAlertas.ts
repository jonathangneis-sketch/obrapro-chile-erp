import { useState, useEffect } from "react";
import { Alerta } from "@/types/core";
import { AlertaRepository } from "@/lib/repositories/AlertaRepository";

export const useAlertas = (organizationId: string | undefined) => {
  const [alertas, setAlertas] = useState<Alerta[]>([]);

  useEffect(() => {
    if (!organizationId) return;

    const unsubscribe = AlertaRepository.subscribeAlertas(
      organizationId,
      (data) => setAlertas(data),
    );

    return () => unsubscribe();
  }, [organizationId]);

  return {
    alertas,
    alertasCriticas: alertas.filter((a) => a.nivel === "critico"),
    totalSinResolver: alertas.length,
    resolverAlerta: async (id: string) => {
      // Stub
    },
    ignorarAlerta: async (id: string) => {
      // Stub
    },
  };
};
