"use client";

/**
 * Partidas del presupuesto de un proyecto, para imputar costo (OC, solicitud,
 * salida de bodega, uso de maquinaria). Sin `partidaId` el costo no llega al
 * Cost Ledger ni a la partida: por eso estos selectores son parte del flujo,
 * no un adorno.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useEffect, useState } from "react";
import {
  presupuestoMaestroService,
  type Partida,
} from "@/lib/services/presupuestoMaestroService";

export function usePartidasProyecto(proyectoId: string | null | undefined): {
  partidas: Partida[];
  loading: boolean;
  error: string | null;
} {
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!proyectoId) {
      setPartidas([]);
      setError(null);
      return;
    }
    let cancelado = false;
    setLoading(true);
    setError(null);
    presupuestoMaestroService
      .listPartidas(proyectoId)
      .then((lista) => {
        if (cancelado) return;
        setPartidas(
          [...lista].sort((a, b) =>
            (a.codigo ?? "").localeCompare(b.codigo ?? "", "es", { numeric: true }),
          ),
        );
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeErrorUsuario(e, "No se pudieron cargar las partidas"));
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  return { partidas, loading, error };
}
