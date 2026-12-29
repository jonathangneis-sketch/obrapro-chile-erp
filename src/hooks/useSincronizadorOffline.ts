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
  marcarRechazoOffline,
  obtenerMarcasOffline,
  obtenerMarcasRechazadas,
  registrarFalloSincronizacion,
  type MarcaOffline,
  esRechazoDefinitivoDeMarca,
} from "@/lib/portal/colaOffline";

export interface SincronizadorOfflineEstado {
  estaOnline: boolean;
  sincronizando: boolean;
  pendientes: number;
  marcasPendientes: MarcaOffline[];
  /** Marcas que el servidor no registró; se quedan hasta que se descarten. */
  marcasRechazadas: MarcaOffline[];
  descartarRechazada: (id: string) => Promise<void>;
  sincronizarAhora: () => Promise<{ exitosos: number; fallidos: number }>;
}

/**
 * Candado de módulo: dos montajes del hook (o dos efectos seguidos) no pueden
 * enviar la misma cola a la vez, porque el marcaje quedaría duplicado.
 */
let enviandoCola = false;

/** Cada cuánto se reintenta una cola que falló por un error pasajero. */
const REINTENTO_MS = 60_000;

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
  const [marcasRechazadas, setMarcasRechazadas] = useState<MarcaOffline[]>([]);

  const refrescarCola = useCallback(async () => {
    try {
      const items = await obtenerMarcasOffline(trabajadorId);
      setMarcasPendientes(items);
      setPendientes(items.length);
      setMarcasRechazadas(await obtenerMarcasRechazadas(trabajadorId));
    } catch {
      // Ignorar en SSR
    }
  }, [trabajadorId]);

  const sincronizar = useCallback(async (): Promise<{
    exitosos: number;
    fallidos: number;
  }> => {
    if (!authFetch || enviandoCola) {
      return { exitosos: 0, fallidos: 0 };
    }
    // Se toma antes del primer `await`: después, dos llamadas pasarían las dos.
    enviandoCola = true;

    const items = await obtenerMarcasOffline(trabajadorId).catch(() => []);
    if (items.length === 0) {
      enviandoCola = false;
      setPendientes(0);
      setMarcasPendientes([]);
      return { exitosos: 0, fallidos: 0 };
    }

    setSincronizando(true);

    let exitosos = 0;
    let fallidos = 0;
    let rechazadas = 0;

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
            // Rechazo definitivo (ej. 422 sin obra asignada): no se reintenta,
            // pero se conserva para que el trabajador se entere.
            const errData = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            await marcarRechazoOffline(
              marca.id,
              typeof errData.error === "string" && errData.error
                ? errData.error
                : "El sistema no aceptó esta marca.",
            );
            rechazadas += 1;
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
      enviandoCola = false;
      setSincronizando(false);
      await refrescarCola();
      // También con rechazos: la pantalla debe dejar de mostrar esa marca.
      if ((exitosos > 0 || rechazadas > 0) && onSincronizadas) {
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

    // Carga inicial de la cola
    Promise.all([
      obtenerMarcasOffline(trabajadorId),
      obtenerMarcasRechazadas(trabajadorId),
    ])
      .then(([items, rechazadas]) => {
        if (!cancelado) {
          setMarcasPendientes(items);
          setPendientes(items.length);
          setMarcasRechazadas(rechazadas);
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

  // La última versión de `sincronizar`, sin que su identidad dispare reenvíos.
  const sincronizarRef = useRef(sincronizar);
  useEffect(() => {
    sincronizarRef.current = sincronizar;
  }, [sincronizar]);

  // Online y con pendientes: se envía al tiro y, si falló por algo pasajero,
  // se reintenta cada cierto rato (nunca en bucle inmediato).
  useEffect(() => {
    if (!estaOnline || pendientes === 0 || !authFetch) return;
    void sincronizarRef.current();
    const reintento = setInterval(
      () => void sincronizarRef.current(),
      REINTENTO_MS,
    );
    return () => clearInterval(reintento);
  }, [estaOnline, pendientes, authFetch]);

  const descartarRechazada = useCallback(
    async (id: string) => {
      await eliminarMarcaOffline(id);
      await refrescarCola();
    },
    [refrescarCola],
  );

  return {
    estaOnline,
    sincronizando,
    pendientes,
    marcasPendientes,
    marcasRechazadas,
    descartarRechazada,
    sincronizarAhora: sincronizar,
  };
}
