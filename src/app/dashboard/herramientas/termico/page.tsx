"use client";

/**
 * Herramienta - Analisis Termico de Envolvente
 * Motor: NCh 853 / Res. Exenta MINVU N1636/2019 / PDA
 *
 * Persistencia: useEstadoHerramienta -> Firestore (debounced 800ms)
 * UI: MemoriaTermica (Zustand) - no requiere cambios en el componente.
 */

import { useEffect, useRef } from "react";
import MemoriaTermica from "@/components/engineering/thermal/MemoriaTermica";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useThermalStore } from "@/hooks/useThermalStore";
import type {
  ElementoTermico,
  ZonaTermicaLetra,
  ThermalNetworkResult,
} from "@/lib/domain/thermal/types";

interface ThermalPersistedState {
  comuna: string;
  zonaTermica: ZonaTermicaLetra;
  isPDA: boolean;
  elementos: ElementoTermico[];
  resultado: ThermalNetworkResult | null;
}

const THERMAL_DEFAULT: ThermalPersistedState = {
  comuna: "Santiago",
  zonaTermica: "D",
  isPDA: false,
  elementos: [],
  resultado: null,
};

export default function TermicoPage() {
  const { proyectoId } = useProyectoActivo();

  const { estado, setEstado, cargando } = useEstadoHerramienta<ThermalPersistedState>(
    proyectoId ?? "global",
    "termico",
    THERMAL_DEFAULT,
  );

  const inicializado = useRef(false);
  useEffect(() => {
    if (cargando || inicializado.current) return;
    inicializado.current = true;
    const { elementos, comuna, zonaTermica, isPDA } = estado;
    if (elementos && elementos.length > 0) {
      useThermalStore.setState({ elementos, comuna, zonaTermica, isPDA, resultado: null });
    }
  }, [cargando, estado]);

  useEffect(() => {
    const unsub = useThermalStore.subscribe((state) => {
      if (!inicializado.current) return;
      setEstado({
        comuna: state.comuna,
        zonaTermica: state.zonaTermica,
        isPDA: state.isPDA,
        elementos: state.elementos,
        resultado: state.resultado,
      });
    });
    return unsub;
  }, [setEstado]);

  if (cargando) {
    return (
      <div
        className="flex items-center justify-center h-[calc(100vh-4rem)]"
        style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-6 h-6 rounded-full border-2 animate-spin"
            style={{
              borderColor: "var(--border-default)",
              borderTopColor: "var(--primary)",
            }}
          />
          <span>Cargando calculo termico...</span>
        </div>
      </div>
    );
  }

  return <MemoriaTermica />;
}
