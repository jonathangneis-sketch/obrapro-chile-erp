"use client";

/**
 * Estado del Lookahead de una obra. El cálculo es determinista y corre en el
 * servidor (`GET /api/asistentes/lookahead`); ningún componente toca Firestore.
 * El resumen redactado por IA es opcional y se pide aparte.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { SEMANAS_DEFECTO, SEMANAS_MAX, SEMANAS_MIN } from "@/lib/domain/asistentes/lookahead/tipos";
import type { SeleccionRestriccion } from "@/lib/domain/asistentes/lookahead/tarjetas";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import {
  crearTarjetasPlanSemanal,
  generarResumen,
  guardarResumen,
  guardarSnapshotDelDia,
  obtenerLookahead,
  ErrorApiLookahead,
  type RespuestaLookahead,
  type ResultadoCreacionTarjetas,
  type ResumenGuardado,
} from "@/lib/services/asistentes/lookaheadClient";

export type EstadoCarga = "cargando" | "listo" | "error";

function mensaje(e: unknown, porDefecto: string): string {
  return e instanceof Error && e.message ? e.message : porDefecto;
}

export function acotarSemanas(n: number): number {
  if (!Number.isFinite(n)) return SEMANAS_DEFECTO;
  return Math.min(SEMANAS_MAX, Math.max(SEMANAS_MIN, Math.round(n)));
}

export function useLookahead(proyectoId: string, habilitado: boolean) {
  const [semanas, setSemanasEstado] = useState(SEMANAS_DEFECTO);
  const [estado, setEstado] = useState<EstadoCarga>("cargando");
  const [error, setError] = useState<string | null>(null);
  const [datos, setDatos] = useState<RespuestaLookahead | null>(null);
  const [resumen, setResumen] = useState<ResumenGuardado | null>(null);
  const [trabajando, setTrabajando] = useState<null | "resumen" | "guardar" | "tarjetas" | "snapshot">(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [codigoErrorAccion, setCodigoErrorAccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const version = useRef(0);
  const activo = useRef(true);

  useEffect(() => {
    activo.current = true;
    return () => {
      activo.current = false;
    };
  }, []);

  const cargar = useCallback(
    async (n: number, silencioso = false) => {
      const mia = ++version.current;
      if (!silencioso) setEstado("cargando");
      try {
        const r = await obtenerLookahead(proyectoId, n);
        if (!activo.current || mia !== version.current) return;
        setDatos(r);
        setResumen(r.snapshot?.resumen ?? null);
        setError(null);
        setEstado("listo");
      } catch (e) {
        if (!activo.current || mia !== version.current) return;
        setError(mensaje(e, "No se pudo calcular el lookahead."));
        setEstado("error");
      }
    },
    [proyectoId],
  );

  useEffect(() => {
    if (!habilitado || !proyectoId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial y al cambiar la ventana
    void cargar(semanas);
  }, [habilitado, proyectoId, semanas, cargar]);

  const setSemanas = useCallback((n: number) => setSemanasEstado(acotarSemanas(n)), []);
  const recalcular = useCallback(() => cargar(semanas), [cargar, semanas]);

  const ejecutar = useCallback(async <T,>(tipo: NonNullable<typeof trabajando>, accion: () => Promise<T>): Promise<T | null> => {
    setTrabajando(tipo);
    setErrorAccion(null);
    setCodigoErrorAccion(null);
    setAviso(null);
    try {
      return await accion();
    } catch (e) {
      if (activo.current) {
        setErrorAccion(mensaje(e, "No se pudo completar la acción."));
        setCodigoErrorAccion(e instanceof ErrorApiLookahead ? (e.codigo ?? null) : null);
      }
      return null;
    } finally {
      if (activo.current) setTrabajando(null);
    }
  }, []);

  const pedirResumen = useCallback(
    async (regenerar: boolean) => {
      const r = await ejecutar("resumen", () => generarResumen(proyectoId, semanas, regenerar));
      if (r && activo.current) {
        setResumen(r.resumen);
        setAviso(r.desdeCache ? "Se reutilizó el resumen anterior: los datos no han cambiado." : null);
      }
    },
    [ejecutar, proyectoId, semanas],
  );

  const guardarEdicion = useCallback(
    async (p: { texto: string; accionesSugeridas: string[]; estado: EstadoAsistente }) => {
      const r = await ejecutar("guardar", () => guardarResumen(proyectoId, semanas, p));
      if (r && activo.current) {
        if (r.resumen) setResumen(r.resumen);
        setAviso("Resumen guardado.");
      }
      return r !== null;
    },
    [ejecutar, proyectoId, semanas],
  );

  const guardarSnapshot = useCallback(async () => {
    const r = await ejecutar("snapshot", () => guardarSnapshotDelDia(proyectoId, semanas));
    if (r && activo.current) {
      setAviso("Se guardó el estado de hoy para poder compararlo después.");
      void cargar(semanas, true);
    }
  }, [ejecutar, proyectoId, semanas, cargar]);

  const crearTarjetas = useCallback(
    async (seleccion: SeleccionRestriccion[]): Promise<ResultadoCreacionTarjetas | null> => {
      const r = await ejecutar("tarjetas", () => crearTarjetasPlanSemanal(proyectoId, semanas, seleccion));
      if (r && activo.current) {
        const partes = [
          r.creadas > 0 ? `${r.creadas} tarjeta(s) creada(s) en el Plan semanal` : null,
          r.yaExistian > 0 ? `${r.yaExistian} ya existía(n)` : null,
          r.omitidas.length > 0 ? `${r.omitidas.length} omitida(s)` : null,
        ].filter(Boolean);
        setAviso(partes.join(" · ") || "No se creó ninguna tarjeta.");
        void cargar(semanas, true);
      }
      return r;
    },
    [ejecutar, proyectoId, semanas, cargar],
  );

  return {
    semanas,
    setSemanas,
    estado,
    error,
    datos,
    resumen,
    setResumen,
    trabajando,
    errorAccion,
    codigoErrorAccion,
    aviso,
    recalcular,
    pedirResumen,
    guardarEdicion,
    guardarSnapshot,
    crearTarjetas,
  };
}
