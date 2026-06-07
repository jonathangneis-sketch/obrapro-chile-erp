"use client";

import { useState, useEffect } from "react";

export interface ProyectoActivoMeta {
  id: string;
  nombre: string;
  direccion?: string;
  tipo?: string;
  cliente?: string;
  estado?: string;
  region?: string;
}

/**
 * Lee el proyecto activo desde localStorage["obraproActiveProject"].
 * Expone `meta` (datos del proyecto) y `proyectoId` (string | null).
 *
 * Uso en herramientas: usar `proyectoId` como clave para guardar/leer
 * el estado calculado con la key `proyecto_${proyectoId}_${tipo}`.
 */
export function useProyectoActivo() {
  const [meta, setMeta] = useState<ProyectoActivoMeta | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("obraproActiveProject");
      setMeta(raw ? (JSON.parse(raw) as ProyectoActivoMeta) : null);
    } catch {
      setMeta(null);
    }
  }, []);

  const proyectoId = meta?.id ?? null;

  return { meta, proyectoId };
}
