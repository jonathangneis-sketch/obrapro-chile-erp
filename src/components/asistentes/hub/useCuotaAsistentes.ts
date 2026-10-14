"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { esCuotaAsistentes, type CuotaAsistentes } from "./cuota";

export type EstadoCuotaUI =
  | { estado: "cargando" }
  | { estado: "error" }
  | { estado: "listo"; cuota: CuotaAsistentes };

/**
 * Lee `GET /api/asistentes/cuota` una vez. Con `habilitado:false` (plan sin IA)
 * no pide nada. El servidor es quien aplica el plan y la cuota de verdad.
 */
export function useCuotaAsistentes(habilitado: boolean): EstadoCuotaUI {
  const { user } = useAuth();
  const [estado, setEstado] = useState<EstadoCuotaUI>({ estado: "cargando" });

  useEffect(() => {
    if (!habilitado || !user) return;
    let vigente = true;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/asistentes/cuota", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json: unknown = await res.json();
        if (!vigente) return;
        setEstado(
          res.ok && esCuotaAsistentes(json)
            ? { estado: "listo", cuota: json }
            : { estado: "error" },
        );
      } catch {
        if (vigente) setEstado({ estado: "error" });
      }
    })();
    return () => {
      vigente = false;
    };
  }, [habilitado, user]);

  return estado;
}
