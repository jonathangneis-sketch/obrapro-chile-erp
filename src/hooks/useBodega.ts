/**
 * ObraPro Chile — Hook: useBodega
 * Suscripción reactiva a inventario + movimientos, con alertas derivadas.
 */

"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import * as svc from "@/lib/services/bodegaService";
import {
  crearItemBodegaAction,
  actualizarItemBodegaAction,
  registrarEntradaAction,
  registrarSalidaAction,
  registrarAjusteAction,
  procesarRecepcionOCAction,
  type ResultadoRecepcionOC,
} from "@/app/actions/bodegaActions";
import type {
  ItemBodega,
  ItemBodegaInput,
  MovimientoBodega,
  AlertaBodega,
  RecepcionOC,
} from "@/types/bodega";

interface UseBodegaReturn {
  items: ItemBodega[];
  movimientos: MovimientoBodega[];
  alertas: AlertaBodega[];
  valorTotal: number;
  loading: boolean;
  error: string | null;

  crearItem: (input: ItemBodegaInput) => Promise<void>;
  editarItem: (
    itemId: string,
    patch: Partial<
      Pick<
        ItemBodega,
        | "nombre"
        | "unidad"
        | "stockCritico"
        | "precioUnitarioRef"
        | "categoria"
        | "descripcion"
      >
    >,
  ) => Promise<void>;
  entrar: (itemId: string, cantidad: number, obs?: string) => Promise<void>;
  salir: (
    itemId: string,
    cantidad: number,
    partidaId: string,
    partidaCodigo: string,
    obs?: string,
  ) => Promise<void>;
  ajustar: (itemId: string, nuevoStock: number, obs?: string) => Promise<void>;
  recibirOC: (
    recepcion: Omit<RecepcionOC, "fechaRecepcion">,
  ) => Promise<ResultadoRecepcionOC>;
}

export function useBodega(proyectoId: string): UseBodegaReturn {
  const { sesion, user } = useAuth();

  const [items, setItems] = useState<ItemBodega[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoBodega[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Suscripciones ─────────────────────────────────────────────────────────

  useEffect(() => {
    if (!proyectoId) return;
    setLoading(true);

    setError(null);
    // Los callbacks de error evitan el loader infinito si falla el permiso/red.
    const unsubItems = svc.subscribeItemsBodega(
      proyectoId,
      (data) => {
        setItems(data);
        setLoading(false);
      },
      (e) => {
        setError(mensajeErrorUsuario(e, "No se pudo cargar la bodega"));
        setLoading(false);
      },
    );

    const unsubMovs = svc.subscribeMovimientos(
      proyectoId,
      setMovimientos,
      100,
      (e) => setError(mensajeErrorUsuario(e, "No se pudieron cargar los movimientos")),
    );

    return () => {
      unsubItems();
      unsubMovs();
    };
  }, [proyectoId]);

  // ── Derivados ─────────────────────────────────────────────────────────────

  const alertas = svc.calcularAlertas(items);
  const valorTotal = svc.calcularValorInventario(items);

  // ── Helpers de identidad ──────────────────────────────────────────────────

  const responsableUid = sesion?.uid ?? user?.uid ?? "anon";
  const responsableNombre = user?.displayName ?? sesion?.uid ?? "Usuario";

  // ── Mutaciones ────────────────────────────────────────────────────────────

  const crearItem = useCallback(
    async (input: ItemBodegaInput) => {
      try {
        const idToken = await user?.getIdToken();
        if (!idToken) throw new Error("No autenticado");
        const res = await crearItemBodegaAction(idToken, proyectoId, input);
        if (!res.ok) throw new Error(res.error);
      } catch (e) {
        setError(mensajeErrorUsuario(e, "Error al crear ítem"));
        throw e;
      }
    },
    [proyectoId, user],
  );

  const editarItem = useCallback(
    async (
      itemId: string,
      patch: Parameters<typeof actualizarItemBodegaAction>[3],
    ) => {
      try {
        const idToken = await user?.getIdToken();
        if (!idToken) throw new Error("No autenticado");
        const res = await actualizarItemBodegaAction(idToken, proyectoId, itemId, patch);
        if (!res.ok) throw new Error(res.error);
      } catch (e) {
        setError(mensajeErrorUsuario(e, "Error al actualizar ítem"));
        throw e;
      }
    },
    [proyectoId, user],
  );

  const entrar = useCallback(
    async (itemId: string, cantidad: number, obs?: string) => {
      try {
        const idToken = await user?.getIdToken();
        if (!idToken) throw new Error("No autenticado");
        const res = await registrarEntradaAction(
          idToken,
          proyectoId,
          itemId,
          cantidad,
          responsableUid,
          responsableNombre,
          { observacion: obs },
        );
        if (!res.ok) throw new Error(res.error);
      } catch (e) {
        setError(mensajeErrorUsuario(e, "Error al registrar entrada"));
        throw e;
      }
    },
    [proyectoId, responsableUid, responsableNombre, user],
  );

  const salir = useCallback(
    async (
      itemId: string,
      cantidad: number,
      partidaId: string,
      partidaCodigo: string,
      obs?: string,
    ) => {
      try {
        const idToken = await user?.getIdToken();
        if (!idToken) throw new Error("No autenticado");
        const res = await registrarSalidaAction(
          idToken,
          proyectoId,
          itemId,
          cantidad,
          responsableUid,
          responsableNombre,
          partidaId,
          partidaCodigo,
          obs,
        );
        if (!res.ok) throw new Error(res.error);
      } catch (e) {
        setError(mensajeErrorUsuario(e, "Error al registrar salida"));
        throw e;
      }
    },
    [proyectoId, responsableUid, responsableNombre, user],
  );

  const ajustar = useCallback(
    async (itemId: string, nuevoStock: number, obs?: string) => {
      try {
        const idToken = await user?.getIdToken();
        if (!idToken) throw new Error("No autenticado");
        const res = await registrarAjusteAction(
          idToken,
          proyectoId,
          itemId,
          nuevoStock,
          responsableUid,
          responsableNombre,
          obs,
        );
        if (!res.ok) throw new Error(res.error);
      } catch (e) {
        setError(mensajeErrorUsuario(e, "Error al ajustar stock"));
        throw e;
      }
    },
    [proyectoId, responsableUid, responsableNombre, user],
  );

  const recibirOC = useCallback(
    async (recepcion: Omit<RecepcionOC, "fechaRecepcion">) => {
      try {
        const idToken = await user?.getIdToken();
        if (!idToken) throw new Error("No autenticado");
        const res = await procesarRecepcionOCAction(idToken, proyectoId, recepcion);
        if (!res.ok) throw new Error(res.error);
        return res.resultado;
      } catch (e) {
        setError(mensajeErrorUsuario(e, "Error al recepcionar OC"));
        throw e;
      }
    },
    [proyectoId, user],
  );

  return {
    items,
    movimientos,
    alertas,
    valorTotal,
    loading,
    error,
    crearItem,
    editarItem,
    entrar,
    salir,
    ajustar,
    recibirOC,
  };
}
