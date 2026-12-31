"use client";

/**
 * Centro de notificaciones — **SOLO CLIENTE, SIN BACKEND**.
 *
 * ── Por qué esto está escrito así (oct-2026) ────────────────────────────────
 *
 * Antes, la primera vez que un usuario abría la aplicación se le inyectaban
 * dos notificaciones falsas:
 *
 *   · "Bienvenido a ObraPro — El sistema de notificaciones está operativo."
 *   · "Actualización de Sistema — Se ha desplegado la nueva versión."
 *
 * Eran dos objetos literales en el `useEffect` de arranque. No había ninguna
 * notificación detrás: `AlertWorker` existe como clase pero ningún cron la
 * invoca, y su "registro" de alertas enviadas es un `console.log`. Todo lo que
 * hay en este provider vive en el `localStorage` del navegador.
 *
 * Decirle a un cliente "el sistema de notificaciones está operativo" cuando no
 * hay ninguna notificación real es la clase de mentira que después no se puede
 * retirar: el usuario deja de mirar el centro y pierde la confianza en todo lo
 * demás que dice el producto. Este código tiene fama de ser honesto — el
 * meta-test `cableado.test.ts` rompe el build si alguien miente sobre el DTE.
 * Notificaciones fingidas eran la excepción que desmentía esa fama.
 *
 * Ahora arranca vacío y no inventa nada.
 *
 * ── Con servidor desde la Parte 24 (20-nov-2026) ────────────────────────────
 * El provider además trae las notificaciones REALES de `/api/notificaciones`
 * (colección `notificaciones`, escrita por `notificar()` desde los cron y los
 * servicios) cada 60 s y al volver a la pestaña. Sus ids llevan el prefijo
 * `srv:`; marcarlas como leídas se guarda en el servidor, por usuario. Las
 * locales (las que crea `addNotification`) siguen en `localStorage`.
 *
 * Para saber qué hay de verdad detrás, mira `lib/workers/AlertWorker.ts`:
 * existe la lógica, no el disparo.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  marcarLeidasEnServidor,
  pedirNotificaciones,
} from "@/lib/notificaciones/cliente";
import type { NotificacionDto } from "@/lib/services/notificaciones/tipos";

const PREFIJO_SERVIDOR = "srv:";
/** Cada 3 minutos, solo con la pestaña a la vista (los avisos nacen de tareas diarias). */
const CADA_MS = 180_000;

export type NotificationType = "info" | "warning" | "success" | "error";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: Date;
  link?: string;
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (
    notif: Omit<AppNotification, "id" | "read" | "createdAt">,
  ) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearAll: () => void;
  /** `true` si la última consulta al servidor falló (no es lo mismo que «sin avisos»). */
  errorCarga: boolean;
  /** Vuelve a consultar al servidor ahora mismo. */
  recargar: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

function desdeServidor(n: NotificacionDto): AppNotification {
  return {
    id: `${PREFIJO_SERVIDOR}${n.id}`,
    title: n.titulo,
    message: n.cuerpo,
    type: n.tipo,
    read: n.leida,
    createdAt: new Date(n.creadaEn),
    link: n.enlace,
  };
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  /** Las que crea `addNotification` en este navegador (localStorage). */
  const [locales, setLocales] = useState<AppNotification[]>([]);
  /** Las del servidor, ya con el estado «leída» de ESTE usuario. */
  const [delServidor, setDelServidor] = useState<AppNotification[]>([]);
  const [errorCarga, setErrorCarga] = useState(false);
  const [mounted, setMounted] = useState(false);
  const traerRef = useRef<() => Promise<void>>(async () => {});
  const userRef = useRef(user);
  const servidorRef = useRef<AppNotification[]>([]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    servidorRef.current = delServidor;
  }, [delServidor]);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem("obrapro:notifications");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setLocales(
            parsed
              .filter((n: AppNotification) => !String(n.id).startsWith(PREFIJO_SERVIDOR))
              .map((n: AppNotification) => ({
                ...n,
                createdAt: new Date(n.createdAt),
              })),
          );
        }
      }
      // Sin datos iniciales inventados: un centro vacío es la verdad.
    } catch (e) {
      console.error("Error parsing notifications", e);
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem("obrapro:notifications", JSON.stringify(locales));
      } catch (e) {
        console.error("Error saving notifications", e);
      }
    }
  }, [locales, mounted]);

  // ── Notificaciones del servidor ──────────────────────────────────────────
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let activo = true;
    const traer = async () => {
      const actual = userRef.current;
      if (!actual) return;
      try {
        const token = await actual.getIdToken();
        const lista = await pedirNotificaciones(token);
        if (!activo) return;
        if (lista) {
          setDelServidor(lista.map(desdeServidor));
          setErrorCarga(false);
        } else {
          // Se queda con lo último que tenía, pero avisa que no pudo actualizar.
          setErrorCarga(true);
        }
      } catch {
        if (activo) setErrorCarga(true);
      }
    };
    traerRef.current = traer;
    void traer();
    // Una pestaña oculta no pregunta: con miles de usuarios con el panel
    // abierto todo el día, preguntar en segundo plano era la mayor parte de
    // las lecturas de Firestore. Al volver a la pestaña se actualiza al tiro.
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") void traer();
    }, CADA_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") void traer();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      activo = false;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [uid]);

  const recargar = useCallback(() => traerRef.current(), []);

  const guardarLeidasEnServidor = useCallback(
    async (que: { ids: string[] } | { todas: true }) => {
      const actual = userRef.current;
      if (!actual) return;
      try {
        await marcarLeidasEnServidor(await actual.getIdToken(), que);
      } catch {
        // La próxima consulta trae el estado real.
      }
    },
    [],
  );

  const notifications = useMemo(
    () =>
      [...(uid ? delServidor : []), ...locales].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      ),
    [uid, delServidor, locales],
  );

  const addNotification = useCallback(
    (notif: Omit<AppNotification, "id" | "read" | "createdAt">) => {
      setLocales((prev) => [
        {
          ...notif,
          id: crypto.randomUUID(),
          read: false,
          createdAt: new Date(),
        },
        ...prev,
      ]);
    },
    [],
  );

  const markAsRead = useCallback(
    (id: string) => {
      if (id.startsWith(PREFIJO_SERVIDOR)) {
        setDelServidor((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        void guardarLeidasEnServidor({ ids: [id.slice(PREFIJO_SERVIDOR.length)] });
      } else {
        setLocales((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      }
    },
    [guardarLeidasEnServidor],
  );

  const markAllAsRead = useCallback(() => {
    setLocales((prev) => prev.map((n) => ({ ...n, read: true })));
    if (servidorRef.current.some((n) => !n.read)) {
      void guardarLeidasEnServidor({ todas: true });
    }
    setDelServidor((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [guardarLeidasEnServidor]);

  const clearAll = useCallback(() => {
    setLocales([]);
    // Las del servidor son de todo el equipo: no se borran, se marcan leídas.
    markAllAsRead();
  }, [markAllAsRead]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllAsRead,
        clearAll,
        errorCarga: uid ? errorCarga : false,
        recargar,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider",
    );
  }
  return context;
}
