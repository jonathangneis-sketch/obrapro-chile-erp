/**
 * useRiesgosKPIs — ObraPro Chile
 * ─────────────────────────────────────────────────────────────────────────────
 * KPI de control de calidad del dashboard:
 *   - no_conformidades: NCRs en estado "Abierta" o "En revisión"
 *
 * Los RDI (Registros de Información) ya no se cuentan aquí: ninguna pantalla ni
 * ruta crea la colección `rdis`, así que ese conteo daba siempre 0 y se leía como
 * "sin riesgos". Vuelve cuando exista el módulo que los escribe.
 *
 * Regla de arquitectura: componentes NO llaman Firestore directamente.
 * Esta es la única fuente de lectura para estos conteos en el dashboard.
 */

import { useState, useEffect, useCallback } from "react";
import { DashboardRepository } from "@/lib/repositories/DashboardRepository";
import { useAuth } from "@/contexts/AuthContext";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

export interface RiesgosKPIs {
  ncrPendientes: number;
  loading: boolean;
  /** true si alguna fuente falló: el conteo puede estar incompleto. */
  incompleto: boolean;
}

const EMPTY: RiesgosKPIs = {
  ncrPendientes: 0,
  loading: false,
  incompleto: false,
};

export function useRiesgosKPIs(): RiesgosKPIs {
  const { user, sesion, loading: authLoading } = useAuth();
  const [data, setData] = useState<RiesgosKPIs>({ ...EMPTY, loading: true });

  const fetchData = useCallback(async () => {
    if (authLoading) return;

    if (!user || esSesionInvitada(user)) {
      setData(EMPTY);
      return;
    }

    const organizationId = sesion?.organizationId;
    if (!organizationId) {
      setData(EMPTY);
      return;
    }

    try {
      const lectura = await DashboardRepository.leerNoConformidades<{
        estado?: string;
      }>(organizationId);
      const ncrsData = lectura.items;

      const ncrPendientes = ncrsData.filter(
        (d) => d.estado === "Abierta" || d.estado === "En revisión",
      ).length;

      setData({
        ncrPendientes,
        loading: false,
        incompleto: lectura.fuentesConError.length > 0,
      });
    } catch {
      // Reglas no desplegadas o falla de red: no se pudo contar. Se marca como
      // incompleto para que la pantalla avise, en vez de mostrar un 0 que
      // parece "sin no conformidades".
      setData({ ...EMPTY, incompleto: true });
    }
  }, [user, sesion, authLoading]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return data;
}
