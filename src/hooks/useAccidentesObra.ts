"use client";

/** Accidentes de la obra desde el servidor. `null` es «no se sabe», nunca «cero». */
import { useCallback, useEffect, useState } from "react";
import { accidentesObraClient, type ListaAccidentes } from "@/lib/services/accidentesObraClient";
import type { AccidenteObra } from "@/lib/domain/prevencion/accidentes";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

export function useAccidentesObra(proyectoId: string) {
  const [datos, setDatos] = useState<ListaAccidentes | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(
    () =>
      accidentesObraClient.listar(proyectoId).then(
        (l) => { setDatos(l); setError(null); },
        (e: unknown) => setError(mensajeErrorUsuario(e, "No se pudieron cargar los accidentes. Revisa tu conexión.")),
      ),
    [proyectoId],
  );
  useEffect(() => { if (proyectoId) void cargar(); }, [cargar, proyectoId]);

  /** Pone en la lista el registro que devolvió el servidor. */
  const poner = useCallback(
    (a: AccidenteObra) =>
      setDatos((p) => p && { ...p, accidentes: [a, ...p.accidentes.filter((x) => x.id !== a.id)].sort((x, y) => y.fecha.localeCompare(x.fecha)) }),
    [],
  );
  return { datos, error, cargar, poner };
}
