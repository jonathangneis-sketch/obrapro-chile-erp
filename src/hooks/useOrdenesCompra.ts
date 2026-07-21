/**
 * ObraPro Chile — Hook: useOrdenesCompra
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  OrdenCompra,
  OrdenCompraInput,
  EstadoOC,
  ItemOC,
  TotalesOC,
} from "@/types/abastecimiento";
import { TRANSICIONES_OC } from "@/types/abastecimiento";
import {
  getOrdenesCompra,
  createOrdenCompra,
  updateOrdenCompra,
  type FiltrosOC,
} from "@/lib/repositories/abastecimientoRepository";
import {
  calcularTotalesOC,
  calcularItemOC,
  puedeAprobar,
} from "@/lib/services/abastecimientoService";

interface UseOrdenesCompraReturn {
  ordenes: OrdenCompra[];
  loading: boolean;
  error: string | null;
  crear: (data: OrdenCompraInput) => Promise<string>;
  actualizarEstado: (id: string, estado: EstadoOC) => Promise<void>;
  calcularTotales: (items: ItemOC[]) => TotalesOC;
  calcularItem: (cantidad: number, precio: number, descuento: number) => number;
  transicionesDisponibles: (oc: OrdenCompra) => EstadoOC[];
  recargar: () => void;
  filtrar: (f: FiltrosOC) => void;
}

export function useOrdenesCompra(): UseOrdenesCompraReturn {
  const { sesion, user } = useAuth();
  const orgId = sesion?.organizationId ?? "";
  const rol = sesion?.rol ?? "lector";

  const [ordenes, setOrdenes] = useState<OrdenCompra[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosOC>({});
  const [rev, setRev] = useState(0);

  const recargar = useCallback(() => setRev((r) => r + 1), []);
  const filtrar = useCallback((f: FiltrosOC) => setFiltros(f), []);

  useEffect(() => {
    if (!orgId) return;
    setLoading(true);
    setError(null);
    getOrdenesCompra(orgId, filtros)
      .then(setOrdenes)
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [orgId, filtros, rev]);

  const crear = useCallback(
    async (data: OrdenCompraInput): Promise<string> => {
      if (!orgId || !user) throw new Error("Sin sesión activa");
      const totales = calcularTotalesOC(data.items);
      const id = await createOrdenCompra(orgId, user.uid, {
        ...data,
        ...totales,
      } as OrdenCompraInput);
      recargar();
      return id;
    },
    [orgId, user, recargar],
  );

  const actualizarEstado = useCallback(
    async (id: string, estado: EstadoOC): Promise<void> => {
      if (!orgId) throw new Error("Sin organización activa");
      if (estado === "APROBADA" && !puedeAprobar(rol)) {
        throw new Error("Sin permisos para aprobar OC");
      }
      const patch: Partial<OrdenCompra> = { estado };
      if (estado === "APROBADA" && user) patch.aprobadoPor = user.uid;
      await updateOrdenCompra(orgId, id, patch);
      recargar();
    },
    [orgId, rol, user, recargar],
  );

  const transicionesDisponibles = useCallback(
    (oc: OrdenCompra): EstadoOC[] => {
      const todas = TRANSICIONES_OC[oc.estado] ?? [];
      return todas.filter((t) => {
        if (t === "APROBADA") return puedeAprobar(rol);
        if (t === "ANULADA") return rol === "owner";
        return true;
      });
    },
    [rol],
  );

  return {
    ordenes,
    loading,
    error,
    crear,
    actualizarEstado,
    calcularTotales: calcularTotalesOC,
    calcularItem: calcularItemOC,
    transicionesDisponibles,
    recargar,
    filtrar,
  };
}
