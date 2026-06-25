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

import { useState, useEffect, useCallback } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';

export interface RiesgosKPIs {
  rdiAbiertas: number;
  ncrPendientes: number;
  loading: boolean;
}

const EMPTY: RiesgosKPIs = {
  rdiAbiertas: 0,
  ncrPendientes: 0,
  loading: false,
};

export function useRiesgosKPIs(): RiesgosKPIs {
  const { user, sesion, loading: authLoading } = useAuth();
  const [data, setData] = useState<RiesgosKPIs>({ ...EMPTY, loading: true });

  const fetchData = useCallback(async () => {
    if (authLoading) return;

    if (!user || user.isAnonymous || user.uid.startsWith('demo-')) {
      setData(EMPTY);
      return;
    }

    const organizationId = sesion?.organizationId;
    if (!organizationId) {
      setData(EMPTY);
      return;
    }

    try {
      const [rdiSnap, ncrSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'rdis'),
            where('organizationId', '==', organizationId),
            where('estado', '==', 'Abierta')
          )
        ),
        getDocs(
          query(
            collection(db, 'no_conformidades'),
            where('organizationId', '==', organizationId),
            where('estado', 'in', ['Abierta', 'En revisión'])
          )
        ),
      ]);

      setData({
        rdiAbiertas: rdiSnap.size,
        ncrPendientes: ncrSnap.size,
        loading: false,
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
