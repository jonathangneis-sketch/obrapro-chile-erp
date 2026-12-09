/**
 * ObraPro Chile — Hook: useProveedores
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  Proveedor,
  ProveedorInput,
  EstadoProveedor,
  EspecialidadProveedor,
} from "@/types/abastecimiento";
import {
  getProveedores,
  createProveedor,
  updateProveedor,
  deleteProveedor,
  evaluarProveedor,
  type FiltrosProveedor,
} from "@/lib/repositories/abastecimientoRepository";

interface FiltrosUI {
  search: string;
  estado: EstadoProveedor | "";
  especialidad: EspecialidadProveedor | "";
}

interface UseProveedoresReturn {
  proveedores: Proveedor[];
  loading: boolean;
  error: string | null;
  filtros: FiltrosUI;
  setFiltros: (f: Partial<FiltrosUI>) => void;
  crear: (data: ProveedorInput) => Promise<string>;
  actualizar: (id: string, data: Partial<Proveedor>) => Promise<void>;
  eliminar: (id: string) => Promise<void>;
  evaluar: (id: string, rating: number) => Promise<void>;
  recargar: () => void;
}

export function useProveedores(): UseProveedoresReturn {
  const { sesion } = useAuth();
  const orgId = sesion?.organizationId ?? "";

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltrosState] = useState<FiltrosUI>({
    search: "",
    estado: "",
    especialidad: "",
  });
  const [rev, setRev] = useState(0);

  const setFiltros = useCallback((f: Partial<FiltrosUI>) => {
    setFiltrosState((prev) => ({ ...prev, ...f }));
  }, []);

  const recargar = useCallback(() => setRev((r) => r + 1), []);

  const claveCarga = orgId
    ? `${orgId}:${filtros.search}:${filtros.estado}:${filtros.especialidad}:${rev}`
    : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;
    const query: FiltrosProveedor = {
      ...(filtros.search ? { search: filtros.search } : {}),
      ...(filtros.estado ? { estado: filtros.estado as EstadoProveedor } : {}),
      ...(filtros.especialidad
        ? { especialidad: filtros.especialidad as EspecialidadProveedor }
        : {}),
    };
    getProveedores(orgId, query)
      .then((data) => {
        if (!cancelado) {
          setError(null);
          setProveedores(data);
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
    async (data: ProveedorInput): Promise<string> => {
      if (!orgId) throw new Error("Sin organización activa");
      const id = await createProveedor(orgId, data);
      recargar();
      return id;
    },
    [orgId, recargar],
  );

  const actualizar = useCallback(
    async (id: string, data: Partial<Proveedor>): Promise<void> => {
      if (!orgId) throw new Error("Sin organización activa");
      await updateProveedor(orgId, id, data);
      recargar();
    },
    [orgId, recargar],
  );

  const eliminar = useCallback(
    async (id: string): Promise<void> => {
      if (!orgId) throw new Error("Sin organización activa");
      await deleteProveedor(orgId, id);
      recargar();
    },
    [orgId, recargar],
  );

  const evaluar = useCallback(
    async (id: string, rating: number): Promise<void> => {
      if (!orgId) throw new Error("Sin organización activa");
      await evaluarProveedor(orgId, id, rating);
      recargar();
    },
    [orgId, recargar],
  );

  return {
    proveedores,
    loading,
    error,
    filtros,
    setFiltros,
    crear,
    actualizar,
    eliminar,
    evaluar,
    recargar,
  };
}
