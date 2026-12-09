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
  const [estado, setEstado] = useState<{
    proyectoId: string;
    partidas: Partida[];
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!proyectoId) return;
    let cancelado = false;
    presupuestoMaestroService
      .listPartidas(proyectoId)
      .then((lista) => {
        if (cancelado) return;
        setEstado({
          proyectoId,
          partidas: [...lista].sort((a, b) =>
            (a.codigo ?? "").localeCompare(b.codigo ?? "", "es", { numeric: true }),
          ),
          error: null,
        });
      })
      .catch((e) => {
        if (!cancelado) {
          setEstado({
            proyectoId,
            partidas: [],
            error: mensajeErrorUsuario(e, "No se pudieron cargar las partidas"),
          });
        }
      });
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  const loading = Boolean(proyectoId) && estado?.proyectoId !== proyectoId;
  const partidas = proyectoId && estado?.proyectoId === proyectoId ? estado.partidas : [];
  const error = proyectoId && estado?.proyectoId === proyectoId ? estado.error : null;

  return { partidas, loading, error };
}
