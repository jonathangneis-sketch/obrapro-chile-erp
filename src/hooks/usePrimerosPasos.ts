"use client";

/**
 * usePrimerosPasos — estado real de la guía de primeros pasos del Inicio.
 *
 * Reutiliza las obras que ya trae `useDashboardData` (no relee la lista) y
 * suma solo lo que falta: perfil de la empresa, partidas por obra y dotación.
 * Si cualquier lectura falla, `estado` queda en null y se deja el error en
 * consola: la guía no se muestra. Mejor nada que información falsa.
 */
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { reunirEstadoPrimerosPasos } from "@/lib/services/primerosPasosService";
import type { EstadoPrimerosPasos } from "@/lib/domain/onboarding/primerosPasos";

export interface EntradaHookPrimerosPasos {
  totalProyectos: number;
  idsProyectos: string[];
  /** La lista de obras se leyó sin errores. */
  proyectosDisponibles: boolean;
  /** El rol puede abrir RR.HH. (si no, no se consulta la dotación). */
  puedeVerRrhh: boolean;
}

export interface ResultadoHookPrimerosPasos {
  estado: EstadoPrimerosPasos | null;
  cargando: boolean;
}

export function usePrimerosPasos(entrada: EntradaHookPrimerosPasos): ResultadoHookPrimerosPasos {
  const { user, sesion, loading: authLoading } = useAuth();
  const { totalProyectos, proyectosDisponibles, puedeVerRrhh } = entrada;
  const claveObras = entrada.idsProyectos.join(",");
  const organizationId = sesion?.organizationId ?? null;
  const habilitado =
    !authLoading && !!user && !esSesionInvitada(user) && !!organizationId && proyectosDisponibles;

  const [resultado, setResultado] = useState<{
    clave: string;
    estado: EstadoPrimerosPasos | null;
  } | null>(null);
  const claveActual = habilitado
    ? `${organizationId}|${totalProyectos}|${claveObras}|${puedeVerRrhh}`
    : "";

  useEffect(() => {
    if (!habilitado || !organizationId) return;
    let cancelado = false;
    reunirEstadoPrimerosPasos({
      organizationId,
      cantidadObras: totalProyectos,
      idsObras: claveObras ? claveObras.split(",") : [],
      consultarTrabajadores: puedeVerRrhh,
    })
      .then((estado) => {
        if (!cancelado) setResultado({ clave: claveActual, estado });
      })
      .catch((err) => {
        console.error("[usePrimerosPasos] No se pudo leer el estado de la cuenta:", err);
        if (!cancelado) setResultado({ clave: claveActual, estado: null });
      });
    return () => {
      cancelado = true;
    };
  }, [habilitado, organizationId, totalProyectos, claveObras, puedeVerRrhh, claveActual]);

  const vigente = resultado !== null && resultado.clave === claveActual;
  return {
    estado: habilitado && vigente ? resultado.estado : null,
    cargando: habilitado && !vigente,
  };
}
