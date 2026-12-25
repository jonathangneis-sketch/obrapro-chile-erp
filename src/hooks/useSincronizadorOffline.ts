"use client";

/**
 * src/hooks/useSincronizadorOffline.ts
 *
 * Hook de React para monitorear la conectividad del trabajador en faena
 * y procesar automáticamente la cola de marcajes sin señal cuando se recupera la red.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  eliminarMarcaOffline,
  obtenerMarcasOffline,
  registrarFalloSincronizacion,
  type MarcaOffline,
  esRechazoDefinitivoDeMarca,
} from "@/lib/portal/colaOffline";

export interface SincronizadorOfflineEstado {
  estaOnline: boolean;
  sincronizando: boolean;
  pendientes: number;
  marcasPendientes: MarcaOffline[];
  sincronizarAhora: () => Promise<{ exitosos: number; fallidos: number }>;
}

export function useSincronizadorOffline({
  authFetch,
  trabajadorId,
  onSincronizadas,
}: {
  authFetch?: (input: string, init?: RequestInit) => Promise<Response>;
  trabajadorId?: string | null;
  onSincronizadas?: (cantidad: number) => void;
}): SincronizadorOfflineEstado {
  const [estaOnline, setEstaOnline] = useState<boolean>(() => {
    if (typeof window !== "undefined" && typeof navigator !== "undefined") {
      return navigator.onLine;
    }
    return true;
  });

  const [sincronizando, setSincronizando] = useState(false);
  const [pendientes, setPendientes] = useState(0);
  const [marcasPendientes, setMarcasPendientes] = useState<MarcaOffline[]>([]);
  const estaSincronizandoRef = useRef(false);

  const refrescarCola = useCallback(async () => {
    try {
      const items = await obtenerMarcasOffline(trabajadorId);
      setMarcasPendientes(items);
      setPendientes(items.length);
    } catch {
      // Ignorar en SSR
    }
  }, [trabajadorId]);

  const sincronizar = useCallback(async (): Promise<{
    exitosos: number;
    fallidos: number;
  }> => {
    if (!authFetch || estaSincronizandoRef.current) {
      return { exitosos: 0, fallidos: 0 };
    }

    const items = await obtenerMarcasOffline(trabajadorId);
    if (items.length === 0) {
      setPendientes(0);
      setMarcasPendientes([]);
      return { exitosos: 0, fallidos: 0 };
    }

    estaSincronizandoRef.current = true;
    setSincronizando(true);

    let exitosos = 0;
    let fallidos = 0;

    try {
      for (const marca of items) {
        try {
          const res = await authFetch("/api/portal/asistencia", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tipo: marca.tipo,
              geolocalizacion: marca.geolocalizacion,
              fotoComprobacion: marca.fotoComprobacion || null,
              timestampOffline: marca.timestampOfflineMs,
            }),
          });

          if (res.ok) {
            await eliminarMarcaOffline(marca.id);
            exitosos += 1;
          } else if (esRechazoDefinitivoDeMarca(res.status)) {
            // Rechazo de negocio definitivo (ej. 422 sin obra asignada, 400 tipo inválido)
            // Se retira de la cola para no bloquear el flujo del trabajador
            const errData = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            console.warn(
              `[Marcaje Offline] Descartado por validación de negocio (${res.status}):`,
              errData.error,
            );
            await eliminarMarcaOffline(marca.id);
            fallidos += 1;
          } else {
            // Error de servidor (5xx) o transitorio
            await registrarFalloSincronizacion(
              marca.id,
              `Error HTTP ${res.status}`,
            );
            fallidos += 1;
            break; // Detener para reintentar más tarde
          }
        } catch (err) {
          // Error de red (sigue sin conexión real)
          const msj = mensajeErrorUsuario(err, "Error de red");
          await registrarFalloSincronizacion(marca.id, msj);
          fallidos += 1;
          break; // Frenar el bucle si no hay conectividad real
        }
      }
    } finally {
      estaSincronizandoRef.current = false;
      setSincronizando(false);
      await refrescarCola();
      if (exitosos > 0 && onSincronizadas) {
        onSincronizadas(exitosos);
      }
    }

    return { exitosos, fallidos };
  }, [authFetch, trabajadorId, refrescarCola, onSincronizadas]);

  // Monitoreo de conectividad del navegador
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelado = false;

    const alEstarOnline = () => {
      setEstaOnline(true);
      void sincronizar();
    };

    const alEstarOffline = () => {
      setEstaOnline(false);
    };

    window.addEventListener("online", alEstarOnline);
    window.addEventListener("offline", alEstarOffline);

    // Carga inicial de pendientes
    obtenerMarcasOffline(trabajadorId)
      .then((items) => {
        if (!cancelado) {
          setMarcasPendientes(items);
          setPendientes(items.length);
        }
      })
      .catch(() => {
        // Ignorar en SSR
      });

    return () => {
      cancelado = true;
      window.removeEventListener("online", alEstarOnline);
      window.removeEventListener("offline", alEstarOffline);
    };
  }, [trabajadorId, sincronizar]);

  // Si montamos y estamos online con pendientes, intentamos sincronizar
  useEffect(() => {
    if (estaOnline && pendientes > 0 && authFetch && !sincronizando) {
      void sincronizar();
    }
  }, [estaOnline, pendientes, authFetch, sincronizando, sincronizar]);

  return {
    estaOnline,
    sincronizando,
    pendientes,
    marcasPendientes,
    sincronizarAhora: sincronizar,
  };
}
