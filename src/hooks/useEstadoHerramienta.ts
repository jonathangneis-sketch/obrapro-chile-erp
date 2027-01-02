"use client";

/**
 * OBRAPRO CHILE — useEstadoHerramienta
 *
 * Hook único de persistencia para las páginas de herramientas.
 *  - Carga vía estadoHerramientaService (Firestore → caché local).
 *  - Autoguardado con espera (800 ms), versionado y auditoría.
 *  - Paracaídas en localStorage: cero pérdida en cierres o desmontajes rápidos.
 *
 * Contra condiciones de carrera (oct-2026):
 *  - Un solo guardado en vuelo por herramienta. Si el usuario sigue editando
 *    mientras se sincroniza, al terminar se guarda el ÚLTIMO estado; nunca
 *    corren dos guardados a la vez ni uno viejo termina después de uno nuevo.
 *  - Cada cambio lleva un número de secuencia: un guardado solo limpia el
 *    respaldo local y la marca «sin guardar» si guardó el último cambio.
 *  - Cada guardado envía la versión del servidor que este cliente conocía; si
 *    otro dispositivo o pestaña guardó entre medio, el servidor rechaza la
 *    escritura (transacción) y el hook queda en `conflicto` hasta que la
 *    persona elija conservar sus cambios o usar la versión guardada.
 *  - El respaldo local guarda su versión base: uno viejo no pisa una versión
 *    remota más nueva al reabrir; se presenta como conflicto.
 *  - Sin señal, el cambio queda en el respaldo y se reintenta al volver.
 *
 * Uso:
 *   const { estado, setEstado, cargando, guardando, version, conflicto } =
 *     useEstadoHerramienta<MisDatos>(proyectoId, "presupuesto", DEFAULTS);
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type ConflictoVersionError,
  estadoHerramientaService,
  type EstadoHerramienta,
  HerramientaId,
} from "@/lib/services/estadoHerramientaService";
import {
  decidirRespaldo,
  envolverRespaldo,
  leerRespaldo,
} from "@/lib/services/respaldoHerramienta";
import { safeGetItem, safeSetItem } from "@/lib/utils/storage";

const DEBOUNCE_MS = 800;

/** Por nombre y no por `instanceof`: sobrevive a duplicados de módulo. */
function esConflictoVersion(error: unknown): error is ConflictoVersionError {
  return error instanceof Error && error.name === "ConflictoVersionError";
}

/**
 * ¿Falla de conexión? Esas no se avisan: el cambio queda en el respaldo local
 * y se reintenta al volver la señal. Cualquier otra (permiso denegado, datos
 * rechazados) sí se muestra: antes solo quedaba en la consola y la persona
 * creía que su cambio estaba guardado.
 */
export function esFallaDeRed(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "unavailable" || code === "deadline-exceeded" || code === "auth/network-request-failed") return true;
  const mensaje = error instanceof Error ? error.message.toLowerCase() : "";
  return mensaje.includes("network") || mensaje.includes("failed to fetch") || mensaje.includes("offline");
}

export const MENSAJE_NO_GUARDADO =
  "No se guardó en el servidor: el cambio queda solo en este equipo. Revisa tus permisos o vuelve a intentarlo.";
export const MENSAJE_NO_CARGADO =
  "No se pudo cargar lo guardado de esta herramienta: lo que ves puede no ser la última versión.";

export interface ConflictoHerramienta<T> {
  /** Versión que hoy tiene el servidor. */
  versionRemota: number;
  /** Estado local que no se pudo guardar. */
  local: T;
}

export function useEstadoHerramienta<T>(
  proyectoId: string | null,
  herramienta: HerramientaId,
  valorInicial: T,
  opciones: { debounceMs?: number } = {},
) {
  const debounceMs = opciones.debounceMs ?? DEBOUNCE_MS;
  const [estado, setEstadoInterno] = useState<T>(valorInicial);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [version, setVersion] = useState(0);
  const [conflicto, setConflicto] = useState<ConflictoHerramienta<T> | null>(null);
  const [metadata, setMetadata] = useState<Pick<
    EstadoHerramienta<unknown>,
    "versionMotor" | "actualizadoEn" | "actualizadoPor"
  > | null>(null);

  const listoParaGuardar = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);
  const pendingDataRef = useRef<T>(valorInicial);
  const razonRef = useRef<string | undefined>(undefined);
  /** Versión del servidor que este cliente conoce (base de la próxima escritura). */
  const versionConocida = useRef(0);
  /** Secuencia del último cambio local y del último cambio ya guardado. */
  const seqCambio = useRef(0);
  const seqGuardado = useRef(0);
  const enVuelo = useRef(false);
  const enConflicto = useRef(false);
  const montado = useRef(true);
  const claveRespaldo = proyectoId ? `obrapro_backup_${proyectoId}_${herramienta}` : null;

  const escribirRespaldo = useCallback(
    (data: T) => {
      if (claveRespaldo) {
        safeSetItem(claveRespaldo, envolverRespaldo(data, versionConocida.current, new Date()));
      }
    },
    [claveRespaldo],
  );
  const borrarRespaldo = useCallback(() => {
    if (!claveRespaldo) return;
    try {
      localStorage.removeItem(claveRespaldo);
    } catch {
      /* almacenamiento bloqueado: no hay respaldo que borrar */
    }
  }, [claveRespaldo]);

  const avisarConflicto = useRef<(c: ConflictoHerramienta<T>) => void>(() => {});

  // — Guardado serializado: nunca dos en vuelo —
  const ejecutarGuardado = useCallback(async (): Promise<void> => {
    if (!proyectoId || enConflicto.current || !isDirtyRef.current) return;
    if (enVuelo.current) return; // al terminar el que está en vuelo se relanza

    while (proyectoId && !enConflicto.current && isDirtyRef.current) {
      enVuelo.current = true;
      const seqObjetivo = seqCambio.current;
      const data = pendingDataRef.current;
      if (montado.current) setGuardando(true);
      let exito = false;
      try {
        const guardado = await estadoHerramientaService.guardar(
          proyectoId,
          herramienta,
          data,
          razonRef.current,
          { versionEsperada: versionConocida.current },
        );
        exito = true;
        versionConocida.current = guardado.version;
        seqGuardado.current = Math.max(seqGuardado.current, seqObjetivo);
        if (montado.current) {
          setVersion(guardado.version);
          setMetadata({
            versionMotor: guardado.versionMotor,
            actualizadoEn: guardado.actualizadoEn,
            actualizadoPor: guardado.actualizadoPor,
          });
        }
        if (seqCambio.current === seqObjetivo) {
          isDirtyRef.current = false;
          borrarRespaldo();
        } else {
          // Hubo cambios mientras se guardaba: el respaldo debe apuntar a la
          // versión recién confirmada.
          escribirRespaldo(pendingDataRef.current);
        }
      } catch (error) {
        if (esConflictoVersion(error)) {
          enConflicto.current = true;
          const c = { versionRemota: error.versionRemota, local: pendingDataRef.current };
          if (montado.current) setConflicto(c);
          avisarConflicto.current(c);
        } else {
          // Sin red u otro fallo: el cambio sigue en el respaldo; se reintenta
          // con el próximo cambio o al volver la conexión. Si no es de red
          // (p. ej. permiso denegado) se avisa a la vista: no es un guardado.
          console.error("Error al guardar en Firestore:", error);
          if (!esFallaDeRed(error)) {
            toast.warning(MENSAJE_NO_GUARDADO, { id: `no-guardado-${herramienta}` });
          }
        }
      } finally {
        enVuelo.current = false;
        if (montado.current) setGuardando(false);
      }
      // Solo tras un guardado exitoso se encadena el siguiente (cambios hechos
      // durante el vuelo). Tras un fallo NO se reintenta en bucle: se espera al
      // próximo cambio o al evento «online».
      if (!exito || seqCambio.current === seqGuardado.current) {
        break;
      }
    }
  }, [proyectoId, herramienta, borrarRespaldo, escribirRespaldo]);

  const programarGuardado = useCallback(() => {
    if (!proyectoId) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void ejecutarGuardado();
    }, debounceMs);
  }, [proyectoId, debounceMs, ejecutarGuardado]);

  // — Carga inicial —
  useEffect(() => {
    let cancelado = false;
    listoParaGuardar.current = false;
    enConflicto.current = false;
    setConflicto(null);
    setMetadata(null);
    if (!proyectoId) {
      setCargando(false);
      return;
    }
    setCargando(true);
    const respaldo = leerRespaldo<T>(
      safeGetItem<unknown>(`obrapro_backup_${proyectoId}_${herramienta}`, null),
    );

    estadoHerramientaService
      .cargar<T>(proyectoId, herramienta)
      .then(({ estado: cargado }) => {
        if (cancelado) return;
        if (cargado) {
          versionConocida.current = cargado.version;
          setVersion(cargado.version);
          setMetadata({
            versionMotor: cargado.versionMotor,
            actualizadoEn: cargado.actualizadoEn,
            actualizadoPor: cargado.actualizadoPor,
          });
        }
        const decision = decidirRespaldo(respaldo, cargado);
        if (decision === "usar-respaldo" && respaldo) {
          setEstadoInterno(respaldo.data);
          pendingDataRef.current = respaldo.data;
          isDirtyRef.current = true;
          razonRef.current = "Rescate de seguridad (backup local)";
          seqCambio.current += 1;
        } else if (decision === "conflicto" && respaldo && cargado) {
          setEstadoInterno(cargado.data);
          pendingDataRef.current = cargado.data;
          enConflicto.current = true;
          const c = { versionRemota: cargado.version, local: respaldo.data };
          setConflicto(c);
          avisarConflicto.current(c);
        } else if (cargado) {
          setEstadoInterno(cargado.data);
          pendingDataRef.current = cargado.data;
          if (respaldo) borrarRespaldo();
        }
      })
      .catch((error) => {
        // Sin esto, un fallo de carga dejaba `cargando` en true para siempre.
        if (!cancelado) {
          console.error("Error al cargar el estado de la herramienta:", error);
          if (!esFallaDeRed(error)) {
            toast.warning(MENSAJE_NO_CARGADO, { id: `no-cargado-${herramienta}` });
          }
        }
      })
      .finally(() => {
        if (cancelado) return;
        setCargando(false);
        setTimeout(() => {
          listoParaGuardar.current = true;
          if (isDirtyRef.current) void ejecutarGuardado();
        }, 0);
      });

    return () => {
      cancelado = true;
    };
  }, [proyectoId, herramienta, ejecutarGuardado, borrarRespaldo]);

  // — setEstado con paracaídas —
  const setEstado = useCallback(
    (actualizador: T | ((prev: T) => T), razon?: string) => {
      setEstadoInterno((prev) => {
        const siguiente =
          typeof actualizador === "function"
            ? (actualizador as (p: T) => T)(prev)
            : actualizador;

        if (siguiente !== prev && listoParaGuardar.current) {
          seqCambio.current += 1;
          pendingDataRef.current = siguiente;
          razonRef.current = razon;
          isDirtyRef.current = true;
          escribirRespaldo(siguiente);
          if (!enConflicto.current) programarGuardado();
        }
        return siguiente;
      });
    },
    [escribirRespaldo, programarGuardado],
  );

  /**
   * Resuelve un conflicto de versión.
   *  - «local»: conserva los cambios de este dispositivo y los guarda sobre la
   *    versión remota (la anterior queda en el historial).
   *  - «remoto»: descarta los cambios locales y recarga la versión guardada.
   */
  const resolverConflicto = useCallback(
    async (opcion: "local" | "remoto") => {
      if (!proyectoId || !enConflicto.current) return;
      if (opcion === "local") {
        const local = conflicto?.local ?? pendingDataRef.current;
        const { estado: remoto } = await estadoHerramientaService.cargar<T>(proyectoId, herramienta);
        versionConocida.current = remoto?.version ?? 0;
        enConflicto.current = false;
        setConflicto(null);
        setEstadoInterno(local);
        pendingDataRef.current = local;
        razonRef.current = "Conflicto resuelto: se conservan los cambios locales";
        seqCambio.current += 1;
        isDirtyRef.current = true;
        escribirRespaldo(local);
        await ejecutarGuardado();
      } else {
        const { estado: remoto } = await estadoHerramientaService.cargar<T>(proyectoId, herramienta);
        enConflicto.current = false;
        setConflicto(null);
        isDirtyRef.current = false;
        seqGuardado.current = seqCambio.current;
        borrarRespaldo();
        if (remoto) {
          versionConocida.current = remoto.version;
          setVersion(remoto.version);
          setEstadoInterno(remoto.data);
          pendingDataRef.current = remoto.data;
        }
      }
    },
    [proyectoId, herramienta, conflicto, ejecutarGuardado, escribirRespaldo, borrarRespaldo],
  );

  // Aviso visible del conflicto (la pantalla puede además leer `conflicto`).
  useEffect(() => {
    avisarConflicto.current = () => {
      toast.warning("Otro dispositivo guardó cambios en esta herramienta", {
        id: `conflicto-${proyectoId}-${herramienta}`,
        description:
          "Tus cambios no se guardaron para no pisar los de la otra sesión. Elige con cuál versión seguir.",
        duration: Infinity,
        action: { label: "Conservar los míos", onClick: () => void resolverConflicto("local") },
        cancel: { label: "Usar la guardada", onClick: () => void resolverConflicto("remoto") },
      });
    };
  }, [proyectoId, herramienta, resolverConflicto]);

  // — Al volver la señal, reintentar lo pendiente —
  useEffect(() => {
    const alVolver = () => {
      if (isDirtyRef.current) void ejecutarGuardado();
    };
    window.addEventListener("online", alVolver);
    return () => window.removeEventListener("online", alVolver);
  }, [ejecutarGuardado]);

  // — Paracaídas al cerrar pestaña/navegar —
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current && proyectoId) {
        escribirRespaldo(pendingDataRef.current);
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [proyectoId, escribirRespaldo]);

  // — Al desmontar: respaldo y envío inmediato de lo pendiente —
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (isDirtyRef.current && proyectoId) {
        escribirRespaldo(pendingDataRef.current);
        if (listoParaGuardar.current) void ejecutarGuardado();
      }
    };
  }, [proyectoId, escribirRespaldo, ejecutarGuardado]);

  return {
    estado,
    setEstado,
    cargando,
    guardando,
    version,
    metadata,
    conflicto,
    resolverConflicto,
  };
}
