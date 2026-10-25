"use client";

/**
 * OBRAPRO CHILE — useEstadoHerramienta
 *
 * Hook único de persistencia para las páginas de herramientas.
 * Saca la lógica de carga/guardado del componente:
 *  - Carga vía estadoHerramientaService (Firestore → caché local).
 *  - Autoguardado debounced (800 ms) con versionado + auditoría.
 *  - Paracaídas LocalStorage: Cero pérdida de datos en desmontaje rápido.
 *
 * Uso:
 *   const { estado, setEstado, cargando, guardando, version } =
 *     useEstadoHerramienta<MisDatos>(proyectoId, "presupuesto", DEFAULTS);
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  estadoHerramientaService,
  type EstadoHerramienta,
  HerramientaId,
} from "@/lib/services/estadoHerramientaService";
import { safeGetItem, safeSetItem } from "@/lib/utils/storage";

const DEBOUNCE_MS = 800;

export function useEstadoHerramienta<T>(
  proyectoId: string | null,
  herramienta: HerramientaId,
  valorInicial: T,
) {
  const [estado, setEstadoInterno] = useState<T>(valorInicial);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [version, setVersion] = useState(0);
  const [metadata, setMetadata] = useState<Pick<
    EstadoHerramienta<unknown>,
    "versionMotor" | "actualizadoEn" | "actualizadoPor"
  > | null>(null);

  const listoParaGuardar = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Paracaídas Refs
  const isDirtyRef = useRef(false);
  const pendingDataRef = useRef<T>(valorInicial);

  // — Guardado debounced (Hoisted para poder usarlo en useEffect inicial) —
  const persistir = useCallback(
    (data: T, razon?: string) => {
      if (!proyectoId) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        setGuardando(true);
        try {
          const guardado = await estadoHerramientaService.guardar(
            proyectoId,
            herramienta,
            data,
            razon,
          );
          setVersion(guardado.version);
          setMetadata({
            versionMotor: guardado.versionMotor,
            actualizadoEn: guardado.actualizadoEn,
            actualizadoPor: guardado.actualizadoPor,
          });
          isDirtyRef.current = false;
          localStorage.removeItem(
            `obrapro_backup_${proyectoId}_${herramienta}`,
          );
        } catch (error) {
          console.error("Error al guardar en Firestore:", error);
        } finally {
          setGuardando(false);
        }
      }, DEBOUNCE_MS);
    },
    [proyectoId, herramienta],
  );

  // — Carga inicial —
  useEffect(() => {
    let cancelado = false;
    listoParaGuardar.current = false;
    setMetadata(null);
    if (!proyectoId) {
      setCargando(false);
      return;
    }
    // Se marca «cargando» en el mismo tick: antes se hacía dentro de un
    // setTimeout(0) que podía ejecutarse DESPUÉS de que la carga terminara y
    // dejaba la pantalla en «cargando» para siempre.
    setCargando(true);

    // Revisar paracaídas de emergencia primero
    const backupKey = `obrapro_backup_${proyectoId}_${herramienta}`;
    const backup = safeGetItem<T | null>(backupKey, null);
    if (backup) {
      setTimeout(() => setEstadoInterno(backup), 0);
      pendingDataRef.current = backup;
      isDirtyRef.current = true;
    }

    estadoHerramientaService
      .cargar<T>(proyectoId, herramienta)
      .then(({ estado: cargado }) => {
        if (cancelado) return;
        if (cargado && !backup) {
          // Priorizamos backup local si existía
          setEstadoInterno(cargado.data);
          setVersion(cargado.version);
          setMetadata({
            versionMotor: cargado.versionMotor,
            actualizadoEn: cargado.actualizadoEn,
            actualizadoPor: cargado.actualizadoPor,
          });
          pendingDataRef.current = cargado.data;
        }
      })
      .catch((error) => {
        // Sin esto, un fallo de carga dejaba `cargando` en true para siempre:
        // la promesa rechazada nunca llegaba a `.finally`.
        if (!cancelado) {
          console.error("Error al cargar el estado de la herramienta:", error);
        }
      })
      .finally(() => {
        if (!cancelado) {
          setCargando(false);
          setTimeout(() => {
            listoParaGuardar.current = true;
            // Si rescatamos un backup, forzamos persistencia a Firestore
            if (backup)
              persistir(backup, "Rescate de seguridad (backup local)");
          }, 0);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [proyectoId, herramienta, persistir]);

  // — SetEstado con Paracaídas —
  const setEstado = useCallback(
    (actualizador: T | ((prev: T) => T), razon?: string) => {
      setEstadoInterno((prev) => {
        const siguiente =
          typeof actualizador === "function"
            ? (actualizador as (p: T) => T)(prev)
            : actualizador;

        if (siguiente !== prev && listoParaGuardar.current) {
          pendingDataRef.current = siguiente;
          isDirtyRef.current = true;

          if (proyectoId) {
            safeSetItem(
              `obrapro_backup_${proyectoId}_${herramienta}`,
              siguiente,
            );
          }

          persistir(siguiente, razon);
        }
        return siguiente;
      });
    },
    [persistir, proyectoId, herramienta],
  );

  // — PARACAÍDAS: Guardado de emergencia al cerrar pestaña/navegar —
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirtyRef.current && proyectoId) {
        safeSetItem(
          `obrapro_backup_${proyectoId}_${herramienta}`,
          pendingDataRef.current,
        );
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [proyectoId, herramienta]);

  // — CLEANUP: Rescate al desmontar componente —
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (isDirtyRef.current && proyectoId) {
        safeSetItem(
          `obrapro_backup_${proyectoId}_${herramienta}`,
          pendingDataRef.current,
        );
      }
    },
    [proyectoId, herramienta],
  );

  return { estado, setEstado, cargando, guardando, version, metadata };
}
