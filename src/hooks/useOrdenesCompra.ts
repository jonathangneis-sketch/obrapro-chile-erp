/**
 * ObraPro Chile — Hook: useOrdenesCompra
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type {
  OrdenCompra,
  OrdenCompraInput,
  EstadoOC,
  ItemOC,
  MonedaOC,
  TotalesOC,
} from "@/types/abastecimiento";
import { TRANSICIONES_OC } from "@/types/abastecimiento";
import {
  getOrdenesCompra,
  type FiltrosOC,
} from "@/lib/repositories/abastecimientoRepository";
import { calcularTotalesOC, calcularItemOC, puedeAprobar } from "@/lib/services/abastecimientoService";
import { abastecimientoApplicationService } from "@/lib/services/abastecimientoApplicationService";

interface UseOrdenesCompraReturn {
  ordenes: OrdenCompra[];
  loading: boolean;
  error: string | null;
  crear: (data: OrdenCompraInput) => Promise<string>;
  actualizarEstado: (id: string, estado: EstadoOC) => Promise<void>;
  calcularTotales: (items: ItemOC[], moneda?: MonedaOC) => TotalesOC;
  calcularItem: (
    cantidad: number,
    precio: number,
    descuento: number,
    moneda?: MonedaOC,
  ) => number;
  transicionesDisponibles: (oc: OrdenCompra) => EstadoOC[];
  recargar: () => void;
  filtrar: (f: FiltrosOC) => void;
}

export function useOrdenesCompra(): UseOrdenesCompraReturn {
  const { sesion, user } = useAuth();
  const orgId = sesion?.organizationId ?? "";
  const rol = sesion?.rol ?? "lector";

  const [ordenes, setOrdenes] = useState<OrdenCompra[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosOC>({});
  const [rev, setRev] = useState(0);

  const recargar = useCallback(() => setRev((r) => r + 1), []);
  const filtrar = useCallback((f: FiltrosOC) => setFiltros(f), []);

  const claveCarga = orgId ? `${orgId}:${JSON.stringify(filtros)}:${rev}` : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;
    getOrdenesCompra(orgId, filtros)
      .then((data) => {
        if (!cancelado) {
          setError(null);
          setOrdenes(data);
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

  // ── Cierre del circuito Compras → Presupuesto (07-ago-2026, atómico 13-ago-2026) ──
  // `crear` y `actualizarEstado` delegan en `abastecimientoApplicationService`
  // en vez de reimplementar la validación de ítems, el cálculo de totales y la
  // cascada de compromiso presupuestario acá. Antes esto vivía duplicado en
  // este hook (con un cast `as OrdenCompraInput` para forzar los totales, y sin
  // validar la máquina de estados antes de escribir `estado`), lo que ya había
  // divergido de la implementación centralizada.
  const crear = useCallback(
    async (data: OrdenCompraInput): Promise<string> => {
      if (!orgId || !user) throw new Error("Sin sesión activa");
      const oc = await abastecimientoApplicationService.crearOCValidada(
        data,
        orgId,
        user.uid,
      );
      recargar();
      return oc.id;
    },
    [orgId, user, recargar],
  );

  const actualizarEstado = useCallback(
    async (id: string, estado: EstadoOC): Promise<void> => {
      if (!orgId) throw new Error("Sin organización activa");
      if (estado === "APROBADA" && !puedeAprobar(rol)) {
        throw new Error("Sin permisos para aprobar OC");
      }
      const oc = ordenes.find((o) => o.id === id);
      if (!oc) {
        throw new Error(
          "Orden de compra no encontrada en la lista cargada; recarga e intenta de nuevo.",
        );
      }
      await abastecimientoApplicationService.transicionarEstadoOC(
        oc,
        estado,
        user?.uid || "sistema",
      );
      recargar();
    },
    [orgId, rol, user, recargar, ordenes],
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
