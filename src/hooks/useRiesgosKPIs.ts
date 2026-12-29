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
  /** Obra con más NC sin cerrar, para abrir la pantalla donde se resuelven. */
  obraPrincipal: { proyectoId: string; cantidad: number } | null;
  /** En cuántas obras hay NC sin cerrar. */
  obrasConNcr: number;
  loading: boolean;
  /** true si alguna fuente falló: el conteo puede estar incompleto. */
  incompleto: boolean;
}

/**
 * Lee todas las obras y una subcolección por obra: con 50 obras son 100 o más
 * lecturas por vuelta. A un minuto, una pestaña abierta gastaba 6.000 por hora
 * (la cuota gratuita es de 50.000 al día); a 5 minutos, 1.200.
 */
const REFRESCO_MS = 5 * 60_000;

const EMPTY: RiesgosKPIs = {
  ncrPendientes: 0,
  obraPrincipal: null,
  obrasConNcr: 0,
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
        proyectoId?: string;
      }>(organizationId);
      const ncrsData = lectura.items;

      const sinCerrar = ncrsData.filter(
        (d) => d.estado === "Abierta" || d.estado === "En revisión",
      );
      const porObra = new Map<string, number>();
      for (const d of sinCerrar) {
        if (d.proyectoId) porObra.set(d.proyectoId, (porObra.get(d.proyectoId) ?? 0) + 1);
      }
      const mayor = [...porObra].sort((a, b) => b[1] - a[1])[0];

      setData({
        ncrPendientes: sinCerrar.length,
        obraPrincipal: mayor ? { proyectoId: mayor[0], cantidad: mayor[1] } : null,
        obrasConNcr: porObra.size,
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
    const interval = setInterval(() => {
      // Una pestaña olvidada en segundo plano no lee.
      if (document.visibilityState !== "hidden") void fetchData();
    }, REFRESCO_MS);
    return () => clearInterval(interval);
  }, [fetchData]);

  return data;
}
