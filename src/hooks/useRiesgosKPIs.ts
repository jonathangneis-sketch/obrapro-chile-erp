/**
 * useRiesgosKPIs — ObraPro Chile
 * ─────────────────────────────────────────────────────────────────────────────
 * KPIs de control de riesgos del dashboard:
 *   - rdis: Registros de Información (RDIs) abiertos
 *   - no_conformidades: NCRs en estado "Abierta" o "En revisión"
 *
 * Regla de arquitectura: componentes NO llaman Firestore directamente.
 * Esta es la única fuente de lectura para estos conteos en el dashboard.
 */

import { useState, useEffect, useCallback } from "react";
import { db } from "@/lib/firebase";
import { DashboardRepository } from "@/lib/repositories/DashboardRepository";
import { useAuth } from "@/contexts/AuthContext";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

export interface RiesgosKPIs {
  rdiAbiertas: number;
  ncrPendientes: number;
  loading: boolean;
  /** true si alguna fuente falló: el conteo puede estar incompleto. */
  incompleto: boolean;
}

const EMPTY: RiesgosKPIs = {
  rdiAbiertas: 0,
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
      const [rdisData, lectura] = await Promise.all([
        DashboardRepository.getRdis<{ estado?: string }>(organizationId),
        DashboardRepository.leerNoConformidades<{ estado?: string }>(
          organizationId,
        ),
      ]);
      const ncrsData = lectura.items;

      const rdiAbiertas = rdisData.filter(
        (d) => d.estado === "Abierta",
      ).length;
      const ncrPendientes = ncrsData.filter(
        (d) => d.estado === "Abierta" || d.estado === "En revisión",
      ).length;

      setData({
        rdiAbiertas,
        ncrPendientes,
        loading: false,
        incompleto: lectura.fuentesConError.length > 0,
      });
    } catch {
      // Reglas no desplegadas o colecciones vacías → degradar silenciosamente
      setData(EMPTY);
    }
  }, [user, sesion, authLoading]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60_000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return data;
}
