/**
 * useDashboardData — ObraPro Chile
 * ─────────────────────────────────────────────────────────────────────────────
 * Hook canónico para el dashboard principal. Todas las lecturas de Firestore
 * del dashboard pasan POR AQUÍ — los componentes no llaman Firestore directamente.
 *
 * Fuentes de datos:
 *   - proyectos          → conteo por fase + presupuesto + avance
 *   - partes_diarios     → última fecha de parte por proyecto (actividad reciente)
 *   - apus               → suma de costoDirecto como proxy del volumen APU de la org
 *
 * Regla de tenancy: siempre filtra por organizationId de useAuth().sesion.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';

// ── Tipos públicos del hook ───────────────────────────────────────────────────

export interface ProyectoResumen {
  id: string;
  nombre: string;
  /** Campo `presupuesto` del documento (puede ser número o undefined). */
  presupuesto: number;
  /** Campo `avance` del documento (0–100). */
  avance: number;
  /** Fase: "estudio" | "licitacion" | "ejecucion" */
  fase: string;
  /** Última fecha de parte diario registrada (YYYY-MM-DD), o null si no hay. */
  ultimaParte: string | null;
}

export interface AlertaPlazo {
  proyectoId: string;
  nombre: string;
  /** Días restantes hasta el vencimiento DOM (puede ser negativo = vencido). */
  diasRestantes: number;
  tipo: 'observaciones_dom';
}

export interface DashboardData {
  /** Proyectos con fase === "ejecucion" */
  proyectosActivos: number;
  /** Proyectos con fase === "estudio" | "licitacion" (etapas previas) */
  proyectosEnEstudio: number;
  /** Suma de field `presupuesto` de todos los proyectos de la org (CLP). */
  presupuestoTotal: number;
  /** Avance promedio de proyectos en ejecución (0–100). */
  avancePromedio: number;
  /** Top 5 proyectos por presupuesto (para "Obras Activas" en el panel derecho). */
  topProyectos: ProyectoResumen[];
  /** Suma de `costoDirecto` de todos los APUs vigentes de la org (CLP). */
  totalCostoDirectoAPUs: number;
  /** Alertas de plazos DOM próximos (Ley 21.718). */
  alertasPlazos: AlertaPlazo[];
  loading: boolean;
  error: string | null;
}

// ── Estado inicial ────────────────────────────────────────────────────────────

const INITIAL_STATE: DashboardData = {
  proyectosActivos: 0,
  proyectosEnEstudio: 0,
  presupuestoTotal: 0,
  avancePromedio: 0,
  topProyectos: [],
  totalCostoDirectoAPUs: 0,
  alertasPlazos: [],
  loading: true,
  error: null,
};

const EMPTY_STATE: DashboardData = {
  ...INITIAL_STATE,
  loading: false,
};

// ── Hook principal ────────────────────────────────────────────────────────────

export function useDashboardData(): DashboardData {
  const { user, sesion, loading: authLoading } = useAuth();
  const [data, setData] = useState<DashboardData>(INITIAL_STATE);

  const fetchData = useCallback(async () => {
    // Esperar auth
    if (authLoading) return;

    if (!user) {
      setData({ ...EMPTY_STATE, error: 'No autenticado' });
      return;
    }

    // Invitado/demo: mostrar vacío sin tocar Firestore
    const isGuest = user.isAnonymous || user.uid.startsWith('demo-');
    if (isGuest) {
      setData(EMPTY_STATE);
      return;
    }

    const organizationId = sesion?.organizationId;
    if (!organizationId) {
      setData({ ...EMPTY_STATE, error: 'Sin organización asignada' });
      return;
    }

    try {
      // ── CONSULTA 1: Proyectos de la organización ─────────────────────────
      const proyectosSnap = await getDocs(
        query(
          collection(db, 'proyectos'),
          where('organizationId', '==', organizationId)
        )
      );

      let proyectosActivos = 0;
      let proyectosEnEstudio = 0;
      let presupuestoTotal = 0;
      let avanceSum = 0;
      let avanceCount = 0;

      const todosLosProyectos: ProyectoResumen[] = [];

      for (const docSnap of proyectosSnap.docs) {
        const p = docSnap.data();
        const fase: string = p.fase ?? '';
        const presupuesto: number = typeof p.presupuesto === 'number' ? p.presupuesto : 0;
        const avance: number = typeof p.avance === 'number' ? p.avance : 0;

        // Conteo por fase (campos canónicos del tipo Project)
        if (fase === 'ejecucion') {
          proyectosActivos++;
          avanceSum += avance;
          avanceCount++;
        } else if (fase === 'estudio' || fase === 'licitacion') {
          proyectosEnEstudio++;
        }

        presupuestoTotal += presupuesto;

        todosLosProyectos.push({
          id: docSnap.id,
          nombre: p.nombre ?? 'Sin nombre',
          presupuesto,
          avance,
          fase,
          ultimaParte: null, // Se rellena en consulta 2
        });
      }

      const avancePromedio = avanceCount > 0 ? avanceSum / avanceCount : 0;

      // ── CONSULTA 2: Último parte diario por proyecto ─────────────────────
      // Obtenemos los últimos 50 partes de la org (ordenados desc por fecha)
      // y luego localmente resolvemos el ms reciente por proyecto.
      const partesSnap = await getDocs(query(
        collection(db, 'partes_diarios'),
        where('organizationId', '==', organizationId),
        orderBy('fecha', 'desc'),
        limit(50)
      ));
      const ultimaPorProyecto: Record<string, string> = {};
      for (const doc of partesSnap.docs) {
        const d = doc.data();
        if (d.proyectoId && !ultimaPorProyecto[d.proyectoId]) {
          ultimaPorProyecto[d.proyectoId] = d.fecha;
        }
      }
      const ultimaParte = Object.values(ultimaPorProyecto)[0] ?? null;

      setData({
        proyectosActivos,
        proyectosEnEstudio,
        totalPresupuesto,
        avancePromedio: Math.round(avancePromedio),
        ultimaParte,
        totalCostoDirectoAPUs,
      });
    } catch (err) {
      console.error('[useDashboardData]', err);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return { ...data, loading, refresh: fetchData };
}
