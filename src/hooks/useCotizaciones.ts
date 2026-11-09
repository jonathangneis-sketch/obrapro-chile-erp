/**
 * ObraPro Chile — Hook: useCotizaciones
 *
 * Delega en `solicitudesApplicationService` toda la lógica de negocio
 * (recálculo de totales de oferta, máquina de estados, control de
 * justificación al apartarse de la recomendación). Ver la nota de
 * `useSolicitudes` sobre por qué el hook no duplica esas reglas.
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  Cotizacion,
  OfertaProveedor,
  CriterioAdjudicacion,
  SolicitudMaterial,
} from "@/types/abastecimiento";
import {
  getCotizaciones,
  type FiltrosCotizacion,
} from "@/lib/repositories/solicitudesRepository";
import { solicitudesApplicationService } from "@/lib/services/solicitudesApplicationService";
import type { ResultadoComparacion } from "@/lib/domain/abastecimiento/comparacionOfertas";

interface UseCotizacionesReturn {
  cotizaciones: Cotizacion[];
  loading: boolean;
  error: string | null;
  declararDesierta: (cotizacion: Cotizacion, solicitudId: string | null) => Promise<void>;
  abrir: (
    solicitud: SolicitudMaterial,
    proveedoresInvitados: string[],
    cierraEn: Date | null,
  ) => Promise<string>;
  registrarOferta: (
    cotizacion: Cotizacion,
    oferta: Omit<OfertaProveedor, "total">,
  ) => Promise<void>;
  comparar: (
    cotizacion: Cotizacion,
    criterio?: CriterioAdjudicacion,
  ) => ResultadoComparacion;
  adjudicar: (
    cotizacion: Cotizacion,
    solicitud: SolicitudMaterial,
    proveedorId: string,
    criterio: CriterioAdjudicacion,
    justificacion?: string,
  ) => Promise<string>;
  recargar: () => void;
  filtrar: (f: FiltrosCotizacion) => void;
}

export function useCotizaciones(): UseCotizacionesReturn {
  const { sesion, user } = useAuth();
  const orgId = sesion?.organizationId ?? "";

  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosCotizacion>({});
  const [rev, setRev] = useState(0);

  const recargar = useCallback(() => setRev((r) => r + 1), []);
  const filtrar = useCallback((f: FiltrosCotizacion) => setFiltros(f), []);

  useEffect(() => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    getCotizaciones(orgId, filtros)
      .then(setCotizaciones)
      .catch((e) => setError(mensajeErrorUsuario(e)))
      .finally(() => setLoading(false));
  }, [orgId, filtros, rev]);

  const abrir = useCallback(
    async (
      solicitud: SolicitudMaterial,
      proveedoresInvitados: string[],
      cierraEn: Date | null,
    ): Promise<string> => {
      if (!orgId || !user) throw new Error("Sin sesión activa");
      const id = await solicitudesApplicationService.abrirCotizacion(
        solicitud,
        proveedoresInvitados,
        cierraEn,
        orgId,
        user.uid,
      );
      recargar();
      return id;
    },
    [orgId, user, recargar],
  );

  const registrarOferta = useCallback(
    async (
      cotizacion: Cotizacion,
      oferta: Omit<OfertaProveedor, "total">,
    ): Promise<void> => {
      await solicitudesApplicationService.registrarOferta(cotizacion, oferta);
      recargar();
    },
    [recargar],
  );

  const comparar = useCallback(
    (cotizacion: Cotizacion, criterio: CriterioAdjudicacion = "ponderado") =>
      solicitudesApplicationService.compararOfertas(cotizacion, criterio),
    [],
  );

  const adjudicar = useCallback(
    async (
      cotizacion: Cotizacion,
      solicitud: SolicitudMaterial,
      proveedorId: string,
      criterio: CriterioAdjudicacion,
      justificacion?: string,
    ): Promise<string> => {
      const ocId = await solicitudesApplicationService.adjudicarYGenerarOC(
        cotizacion,
        solicitud,
        proveedorId,
        criterio,
        user?.uid || "sistema",
        justificacion,
      );
      recargar();
      return ocId;
    },
    [user, recargar],
  );

  const declararDesierta = useCallback(
    async (cotizacion: Cotizacion, solicitudId: string | null): Promise<void> => {
      await solicitudesApplicationService.declararDesierta(cotizacion, solicitudId);
      recargar();
    },
    [recargar],
  );

  return {
    cotizaciones,
    loading,
    error,
    declararDesierta,
    abrir,
    registrarOferta,
    comparar,
    adjudicar,
    recargar,
    filtrar,
  };
}
