/**
 * ObraPro Chile — Hook: useSolicitudes
 *
 * Igual que `useOrdenesCompra`, este hook NO reimplementa reglas de negocio:
 * delega en `solicitudesApplicationService` para que la validación de ítems y
 * la máquina de estados vivan en un solo lugar. La lección viene del bug de
 * aprobación de OC (ago-2026): cuando un hook duplica la lógica del service,
 * las dos copias divergen y una de ellas termina saltándose un efecto crítico.
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  SolicitudMaterial,
  SolicitudMaterialInput,
  EstadoSolicitud,
} from "@/types/abastecimiento";
import {
  getSolicitudes,
  type FiltrosSolicitud,
} from "@/lib/repositories/solicitudesRepository";
import { solicitudesApplicationService } from "@/lib/services/solicitudesApplicationService";

interface UseSolicitudesReturn {
  solicitudes: SolicitudMaterial[];
  loading: boolean;
  error: string | null;
  crear: (data: SolicitudMaterialInput) => Promise<string>;
  transicionar: (
    solicitud: SolicitudMaterial,
    estado: EstadoSolicitud,
    extra?: { motivoRechazo?: string },
  ) => Promise<void>;
  recargar: () => void;
  filtrar: (f: FiltrosSolicitud) => void;
}

export function useSolicitudes(): UseSolicitudesReturn {
  const { sesion, user } = useAuth();
  const orgId = sesion?.organizationId ?? "";

  const [solicitudes, setSolicitudes] = useState<SolicitudMaterial[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosSolicitud>({});
  const [rev, setRev] = useState(0);

  const recargar = useCallback(() => setRev((r) => r + 1), []);
  const filtrar = useCallback((f: FiltrosSolicitud) => setFiltros(f), []);

  const claveCarga = orgId ? `${orgId}:${JSON.stringify(filtros)}:${rev}` : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;
    getSolicitudes(orgId, filtros)
      .then((data) => {
        if (!cancelado) {
          setError(null);
          setSolicitudes(data);
        }
      })
      .catch((e) => {
        if (!cancelado) setError(mensajeErrorUsuario(e));
      })
      .finally(() => {
        if (!cancelado) setCargadoPara(claveCarga);
      });
    return () => {
      cancelado = true;
    };
  }, [claveCarga, orgId, filtros]);

  const crear = useCallback(
    async (data: SolicitudMaterialInput): Promise<string> => {
      if (!orgId || !user) throw new Error("Sin sesión activa");
      const id = await solicitudesApplicationService.crearSolicitudValidada(
        data,
        orgId,
        user.uid,
        user.displayName || user.email || "Sin nombre",
      );
      recargar();
      return id;
    },
    [orgId, user, recargar],
  );

  const transicionar = useCallback(
    async (
      solicitud: SolicitudMaterial,
      estado: EstadoSolicitud,
      extra?: { motivoRechazo?: string },
    ): Promise<void> => {
      await solicitudesApplicationService.transicionarSolicitud(
        solicitud,
        estado,
        user?.uid || "sistema",
        extra,
      );
      recargar();
    },
    [user, recargar],
  );

  return { solicitudes, loading, error, crear, transicionar, recargar, filtrar };
}
