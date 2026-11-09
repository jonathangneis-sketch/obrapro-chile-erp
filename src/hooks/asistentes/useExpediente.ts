"use client";

/**
 * Estado del Cerebro del expediente para una obra: biblioteca, conversación y
 * cuota. Toda acción pasa por `expedienteApi` (HTTP); nada toca Firestore.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DocumentoExpediente, MensajeChat } from "@/lib/domain/asistentes/expediente/tipos";
import {
  ErrorExpediente,
  expedienteApi,
  type CuotaJSON,
  type ListadoExpedienteJSON,
} from "@/lib/services/asistentes/expedienteClient";

type EntradaComparar =
  | { modo: "documentos"; documentoIdA: string; documentoIdB: string; tema?: string }
  | { modo: "tema"; tema: string };

type EstadoCarga = "cargando" | "listo" | "sin_plan" | "error";

export interface UsoPlan {
  incluyeIA: boolean;
  usado: number;
  limite: number | null;
}

export function useExpediente(proyectoId: string, habilitado: boolean) {
  const [estado, setEstado] = useState<EstadoCarga>("cargando");
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [documentos, setDocumentos] = useState<DocumentoExpediente[]>([]);
  const [cupos, setCupos] = useState<ListadoExpedienteJSON["cupos"] | null>(null);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [cuota, setCuota] = useState<CuotaJSON | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const activo = useRef(true);

  useEffect(() => {
    activo.current = true;
    return () => {
      activo.current = false;
    };
  }, []);

  const cargarBiblioteca = useCallback(async () => {
    const l = await expedienteApi.listar(proyectoId);
    if (!activo.current) return;
    setDocumentos(l.documentos);
    setCupos(l.cupos);
  }, [proyectoId]);

  useEffect(() => {
    if (!habilitado || !proyectoId) return;
    let cancelado = false;
    (async () => {
      setEstado("cargando");
      try {
        const [, chat, c] = await Promise.all([cargarBiblioteca(), expedienteApi.leerChat(proyectoId), expedienteApi.cuota()]);
        if (cancelado) return;
        setMensajes(chat.mensajes);
        if (c?.incluyeIA) setCuota(c);
        setEstado("listo");
      } catch (e) {
        if (cancelado) return;
        if (e instanceof ErrorExpediente && e.codigo === "plan_sin_ia") setEstado("sin_plan");
        else {
          setErrorCarga(mensajeErrorUsuario(e, "No se pudo cargar el expediente."));
          setEstado("error");
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [proyectoId, habilitado, cargarBiblioteca]);

  /** Ejecuta una acción, mostrando su error (si hay) y evitando dobles envíos. */
  const ejecutar = useCallback(async <T,>(accion: () => Promise<T>): Promise<T | null> => {
    setTrabajando(true);
    setErrorAccion(null);
    try {
      return await accion();
    } catch (e) {
      if (activo.current) setErrorAccion(mensajeErrorUsuario(e, "No se pudo completar la acción."));
      return null;
    } finally {
      if (activo.current) setTrabajando(false);
    }
  }, []);

  const subir = useCallback(
    (archivo: File, datos: { tipo: string; titulo?: string; version?: string }) =>
      ejecutar(async () => {
        const r = await expedienteApi.subir(proyectoId, archivo, datos);
        await cargarBiblioteca();
        return r;
      }),
    [ejecutar, proyectoId, cargarBiblioteca],
  );

  const eliminar = useCallback(
    (docId: string) =>
      ejecutar(async () => {
        await expedienteApi.eliminar(proyectoId, docId);
        await cargarBiblioteca();
        return true;
      }),
    [ejecutar, proyectoId, cargarBiblioteca],
  );

  const alResponder = useCallback((r: { mensajes: MensajeChat[]; cuota: CuotaJSON | null }) => {
    setMensajes((prev) => [...prev, ...r.mensajes]);
    if (r.cuota) setCuota(r.cuota);
  }, []);

  const preguntar = useCallback(
    (pregunta: string, documentoIds?: string[]) =>
      ejecutar(async () => {
        const r = await expedienteApi.preguntar(proyectoId, pregunta, documentoIds);
        alResponder(r);
        return r;
      }),
    [ejecutar, proyectoId, alResponder],
  );

  const comparar = useCallback(
    (e: EntradaComparar) =>
      ejecutar(async () => {
        const r = await expedienteApi.comparar(proyectoId, e);
        alResponder(r);
        return r;
      }),
    [ejecutar, proyectoId, alResponder],
  );

  const nuevaConversacion = useCallback(
    () =>
      ejecutar(async () => {
        await expedienteApi.borrarChat(proyectoId);
        setMensajes([]);
        return true;
      }),
    [ejecutar, proyectoId],
  );

  return {
    estado,
    errorCarga,
    documentos,
    cupos,
    mensajes,
    cuota,
    trabajando,
    errorAccion,
    limpiarError: () => setErrorAccion(null),
    subir,
    eliminar,
    preguntar,
    comparar,
    nuevaConversacion,
  };
}
