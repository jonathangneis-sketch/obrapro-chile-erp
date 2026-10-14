"use client";

/**
 * Estado del Revisor de contratos para una obra: revisiones, la revisión
 * abierta, subidas con progreso y cuota. Toda acción pasa por `contratosApi`
 * (HTTP); nada toca Firestore. El servidor es la fuente de verdad: después de
 * cada acción se reemplaza la revisión por la que devuelve la API.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import type { RolDocumento } from "@/lib/domain/asistentes/contratos/constantes";
import type { CambiosRiesgo } from "@/lib/domain/asistentes/contratos/edicion";
import type { ResumenRevision } from "@/lib/domain/asistentes/contratos/tipos";
import {
  contratosApi,
  ErrorContratos,
  type CuotaJSON,
  type EntradaSubida,
  type VistaRevision,
} from "@/lib/services/asistentes/contratosClient";

export type EstadoCarga = "cargando" | "listo" | "sin_plan" | "error";

export interface SubidaEnCurso {
  clave: string;
  nombre: string;
  estado: "en_cola" | "subiendo" | "procesando" | "listo" | "error";
  /** 0–1 de los bytes enviados (el procesamiento posterior no tiene avance real). */
  progreso: number;
  error?: string;
}

const mensaje = (e: unknown, porDefecto: string) => (e instanceof Error && e.message ? e.message : porDefecto);

export function useRevisorContratos(proyectoId: string, habilitado: boolean) {
  const [estado, setEstado] = useState<EstadoCarga>("cargando");
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [revisiones, setRevisiones] = useState<ResumenRevision[]>([]);
  const [actual, setActual] = useState<VistaRevision | null>(null);
  const [cuota, setCuota] = useState<CuotaJSON | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [analizando, setAnalizando] = useState(false);
  const [subidas, setSubidas] = useState<SubidaEnCurso[]>([]);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [avisoAnalisis, setAvisoAnalisis] = useState<string | null>(null);
  const activo = useRef(true);
  const contador = useRef(0);

  useEffect(() => {
    activo.current = true;
    return () => {
      activo.current = false;
    };
  }, []);

  const cargarLista = useCallback(async () => {
    const l = await contratosApi.listar(proyectoId);
    if (activo.current) setRevisiones(l);
  }, [proyectoId]);

  useEffect(() => {
    if (!habilitado || !proyectoId) return;
    let cancelado = false;
    (async () => {
      setEstado("cargando");
      try {
        const [, c] = await Promise.all([cargarLista(), contratosApi.cuota()]);
        if (cancelado) return;
        if (c?.incluyeIA) setCuota(c);
        setEstado("listo");
      } catch (e) {
        if (cancelado) return;
        if (e instanceof ErrorContratos && e.codigo === "plan_sin_ia") setEstado("sin_plan");
        else {
          setErrorCarga(mensaje(e, "No se pudieron cargar las revisiones."));
          setEstado("error");
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [proyectoId, habilitado, cargarLista]);

  /** Ejecuta una acción mostrando su error (si hay) y evitando dobles envíos. */
  const ejecutar = useCallback(async <T,>(accion: () => Promise<T>): Promise<T | null> => {
    setTrabajando(true);
    setErrorAccion(null);
    try {
      return await accion();
    } catch (e) {
      if (activo.current) setErrorAccion(mensaje(e, "No se pudo completar la acción."));
      return null;
    } finally {
      if (activo.current) setTrabajando(false);
    }
  }, []);

  const crear = useCallback(
    (titulo: string) =>
      ejecutar(async () => {
        const r = await contratosApi.crear(proyectoId, titulo);
        setActual(r);
        setAvisoAnalisis(null);
        await cargarLista();
        return r;
      }),
    [ejecutar, proyectoId, cargarLista],
  );

  const abrir = useCallback(
    (revisionId: string) =>
      ejecutar(async () => {
        const r = await contratosApi.obtener(proyectoId, revisionId);
        setActual(r);
        setSubidas([]);
        setAvisoAnalisis(null);
        return r;
      }),
    [ejecutar, proyectoId],
  );

  const cerrar = useCallback(async () => {
    setActual(null);
    setSubidas([]);
    setErrorAccion(null);
    setAvisoAnalisis(null);
    try {
      await cargarLista();
    } catch {
      // La lista anterior sigue siendo útil.
    }
  }, [cargarLista]);

  const eliminar = useCallback(
    (revisionId: string) =>
      ejecutar(async () => {
        await contratosApi.eliminar(proyectoId, revisionId);
        if (activo.current) setActual((a) => (a?.id === revisionId ? null : a));
        await cargarLista();
        return true;
      }),
    [ejecutar, proyectoId, cargarLista],
  );

  const renombrar = useCallback(
    (titulo: string) =>
      ejecutar(async () => {
        if (!actual) return null;
        const r = await contratosApi.renombrar(proyectoId, actual.id, titulo);
        setActual(r);
        return r;
      }),
    [ejecutar, proyectoId, actual],
  );

  /** Sube de a un archivo, en orden, mostrando el avance de cada uno. */
  const subir = useCallback(
    async (entradas: EntradaSubida[], rol: RolDocumento) => {
      if (!actual) return;
      const revisionId = actual.id;
      setErrorAccion(null);
      const filas: SubidaEnCurso[] = entradas.map((e) => ({
        clave: `s${++contador.current}`,
        nombre: "archivo" in e ? e.archivo.name : e.nombre,
        estado: "en_cola",
        progreso: 0,
      }));
      setSubidas((prev) => [...prev.filter((s) => s.estado !== "listo"), ...filas]);
      const parche = (clave: string, p: Partial<SubidaEnCurso>) =>
        activo.current && setSubidas((prev) => prev.map((s) => (s.clave === clave ? { ...s, ...p } : s)));

      for (let i = 0; i < entradas.length; i++) {
        const clave = filas[i].clave;
        parche(clave, { estado: "subiendo", progreso: 0 });
        try {
          const r = await contratosApi.subirDocumento(proyectoId, revisionId, rol, entradas[i], (f) =>
            parche(clave, { progreso: f, estado: f >= 1 ? "procesando" : "subiendo" }),
          );
          parche(clave, { estado: "listo", progreso: 1 });
          if (activo.current) setActual(r.revision);
        } catch (e) {
          parche(clave, { estado: "error", error: mensaje(e, "No se pudo subir el documento.") });
        }
      }
      try {
        await cargarLista();
      } catch {
        // no crítico
      }
    },
    [actual, proyectoId, cargarLista],
  );

  const descartarSubida = useCallback((clave: string) => setSubidas((prev) => prev.filter((s) => s.clave !== clave)), []);

  const quitarDocumento = useCallback(
    (documentoId: string) =>
      ejecutar(async () => {
        if (!actual) return null;
        const r = await contratosApi.quitarDocumento(proyectoId, actual.id, documentoId);
        setActual(r);
        return r;
      }),
    [ejecutar, proyectoId, actual],
  );

  const analizar = useCallback(
    async (forzar = false) => {
      if (!actual || analizando) return null;
      setAnalizando(true);
      setErrorAccion(null);
      setAvisoAnalisis(null);
      try {
        const r = await contratosApi.analizar(proyectoId, actual.id, forzar);
        if (!activo.current) return r;
        setActual(r.revision);
        if (r.cuota) setCuota(r.cuota);
        if (r.desdeCache) setAvisoAnalisis("Estos documentos ya estaban analizados con la misma versión del asistente: se reutilizó el resultado y no se descontó una consulta.");
        await cargarLista().catch(() => undefined);
        return r;
      } catch (e) {
        if (activo.current) setErrorAccion(mensaje(e, "No se pudo analizar la revisión."));
        // Una falla puede dejar el bloqueo liberado o no: se vuelve a leer el estado real.
        try {
          const fresca = await contratosApi.obtener(proyectoId, actual.id);
          if (activo.current) setActual(fresca);
        } catch {
          // se queda con lo que hay
        }
        return null;
      } finally {
        if (activo.current) setAnalizando(false);
      }
    },
    [actual, analizando, proyectoId, cargarLista],
  );

  const editarRiesgo = useCallback(
    (riesgoId: string, cambios: CambiosRiesgo) =>
      ejecutar(async () => {
        if (!actual) return null;
        const r = await contratosApi.editarRiesgo(proyectoId, actual.id, riesgoId, cambios);
        setActual(r);
        return r;
      }),
    [ejecutar, proyectoId, actual],
  );

  const editarConflicto = useCallback(
    (conflictoId: string, nuevo: "pendiente" | "revisado" | "descartado") =>
      ejecutar(async () => {
        if (!actual) return null;
        const r = await contratosApi.editarConflicto(proyectoId, actual.id, conflictoId, nuevo);
        setActual(r);
        return r;
      }),
    [ejecutar, proyectoId, actual],
  );

  const cambiarEstado = useCallback(
    (nuevo: EstadoAsistente, reconoceNoVerificadas?: boolean) =>
      ejecutar(async () => {
        if (!actual) return null;
        const r = await contratosApi.cambiarEstado(proyectoId, actual.id, nuevo, reconoceNoVerificadas);
        setActual(r);
        await cargarLista().catch(() => undefined);
        return r;
      }),
    [ejecutar, proyectoId, actual, cargarLista],
  );

  const abrirInforme = useCallback(
    () =>
      ejecutar(async () => {
        if (!actual) return null;
        await contratosApi.abrirInforme(proyectoId, actual.id);
        return true;
      }),
    [ejecutar, proyectoId, actual],
  );

  return {
    estado,
    errorCarga,
    revisiones,
    actual,
    cuota,
    trabajando,
    analizando,
    subidas,
    errorAccion,
    avisoAnalisis,
    limpiarError: () => setErrorAccion(null),
    crear,
    abrir,
    cerrar,
    eliminar,
    renombrar,
    subir,
    descartarSubida,
    quitarDocumento,
    analizar,
    editarRiesgo,
    editarConflicto,
    cambiarEstado,
    abrirInforme,
  };
}
