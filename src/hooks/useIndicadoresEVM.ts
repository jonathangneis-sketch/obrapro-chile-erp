"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { evmService, type EVMKpis } from "@/lib/services/evmService";

/** CPI, SPI y valor ganado de la obra (mismo cálculo que la pantalla Ejecución). */
export function useIndicadoresEVM(proyectoId: string | undefined) {
  const { sesion, loading: cargandoSesion } = useAuth();
  const organizationId = sesion?.organizationId;
  const [kpis, setKpis] = useState<EVMKpis | null>(null);
  const [cargando, setCargando] = useState(Boolean(proyectoId));

  useEffect(() => {
    if (!proyectoId || cargandoSesion) return;
    let cancelado = false;
    evmService
      .calcularKpis(proyectoId, organizationId)
      .then((k) => {
        if (!cancelado) setKpis(k);
      })
      .catch((e) => console.error("[useIndicadoresEVM] no se pudieron calcular los índices:", e))
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId, organizationId, cargandoSesion]);

  return { kpis, cargando };
}
