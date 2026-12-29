/**
 * useVencimientosRRHH — ObraPro Chile
 * ─────────────────────────────────────────────────────────────────────────────
 * Lee /api/rrhh/vencimientos una sola vez para todo el hub de RRHH: el KPI
 * "Cumplimiento Legal" y el panel "Alertas y Eventos" consumen el mismo dato.
 *
 * ⚠ Si la lectura falla, `error` queda con un mensaje y las listas vacías NO
 * deben mostrarse como "no hay alertas": un falso "todo en orden" en
 * cumplimiento laboral es peor que decir que no se pudo verificar.
 */
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  AlertaVencimientoRRHH,
  CumpleanosRRHH,
} from "@/lib/services/vencimientosRRHHService";

export interface VencimientosRRHH {
  loading: boolean;
  /** Mensaje si la lectura falló; null si se leyó bien. */
  error: string | null;
  alertas: AlertaVencimientoRRHH[];
  cumpleanos: CumpleanosRRHH[];
  /** vencidos + críticos + urgentes: lo que requiere acción ya. */
  pendientes: number;
  trabajadoresAfectados: number;
  /** El plan no incluye Capital Humano (402): no es una falla. */
  sinPlan?: boolean;
}

export const MENSAJE_SIN_PLAN_RRHH = "Tu plan no incluye Capital Humano.";

const INICIAL: VencimientosRRHH = {
  loading: true,
  error: null,
  alertas: [],
  cumpleanos: [],
  pendientes: 0,
  trabajadoresAfectados: 0,
};

/**
 * @param habilitado `false` para no consultar (rol sin acceso a RRHH: la ruta
 *   respondería 403). La ficha de obra la usa con todos los roles y antes
 *   dejaba un 403 en consola a cada jefe de terreno (auditoría 26-nov-2026).
 */
export function useVencimientosRRHH(habilitado = true): VencimientosRRHH {
  const { user, loading: authLoading } = useAuth();
  const [datos, setDatos] = useState<VencimientosRRHH>(INICIAL);

  useEffect(() => {
    if (authLoading || !habilitado || !user) return;
    let cancelado = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/rrhh/vencimientos", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 402) {
          if (!cancelado) {
            setDatos({ ...INICIAL, loading: false, error: MENSAJE_SIN_PLAN_RRHH, sinPlan: true });
          }
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const alertas: AlertaVencimientoRRHH[] = data.alertas ?? [];
        const urgentes = alertas.filter(
          (a) => a.nivel === "vencido" || a.nivel === "critico" || a.nivel === "urgente",
        );
        if (!cancelado) {
          setDatos({
            loading: false,
            error: null,
            alertas,
            cumpleanos: data.cumpleanos ?? [],
            pendientes: urgentes.length,
            trabajadoresAfectados: new Set(urgentes.map((a) => a.trabajadorId)).size,
          });
        }
      } catch (e) {
        console.error("[useVencimientosRRHH]", e);
        if (!cancelado) {
          setDatos({ ...INICIAL, loading: false, error: "No se pudieron verificar los vencimientos." });
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [user, authLoading, habilitado]);

  if (!authLoading && !habilitado) {
    return { ...INICIAL, loading: false, error: "Sin acceso a RRHH." };
  }
  if (!authLoading && !user) {
    return { ...INICIAL, loading: false, error: "Sesión no iniciada." };
  }
  return datos;
}
