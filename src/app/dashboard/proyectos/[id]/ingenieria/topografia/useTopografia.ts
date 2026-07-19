import { useState, useMemo, useCallback } from "react";
import {
  PuntoTopografico,
  MovimientoTierras,
} from "@/lib/domain/topografia/types";
import { TopografiaEngine } from "@/lib/engines/topografiaEngine";

export function useTopografia() {
  const [puntos, setPuntos] = useState<PuntoTopografico[]>([]);
  const [cotaRasante, setCotaRasante] = useState<number>(0);
  const [esponjamientoPct, setEsponjamientoPct] = useState<number>(25);

  const agregarPunto = useCallback((punto: Omit<PuntoTopografico, "id">) => {
    setPuntos((prev) => [...prev, { ...punto, id: crypto.randomUUID() }]);
  }, []);

  const actualizarPunto = useCallback(
    (id: string, updates: Partial<PuntoTopografico>) => {
      setPuntos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      );
    },
    [],
  );

  const eliminarPunto = useCallback((id: string) => {
    setPuntos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const limpiarPuntos = useCallback(() => {
    setPuntos([]);
  }, []);

  const importarPuntos = useCallback((nuevosPuntos: PuntoTopografico[]) => {
    setPuntos(nuevosPuntos);
  }, []);

  // Resultados calculados automáticamente al cambiar dependencias
  const resultadosPoligono = useMemo(() => {
    try {
      if (puntos.length < 3) return { area: 0, perimetro: 0 };
      return TopografiaEngine.calcularPoligono(puntos);
    } catch (error) {
      return { area: 0, perimetro: 0 };
    }
  }, [puntos]);

  const resultadosMovimiento = useMemo<MovimientoTierras>(() => {
    return TopografiaEngine.calcularMovimientoTierras(
      puntos,
      resultadosPoligono.area,
      cotaRasante,
      esponjamientoPct,
    );
  }, [puntos, resultadosPoligono.area, cotaRasante, esponjamientoPct]);

  return {
    puntos,
    cotaRasante,
    setCotaRasante,
    esponjamientoPct,
    setEsponjamientoPct,
    agregarPunto,
    actualizarPunto,
    eliminarPunto,
    limpiarPuntos,
    importarPuntos,
    resultadosPoligono,
    resultadosMovimiento,
  };
}
