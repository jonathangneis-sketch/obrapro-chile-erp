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
 * Ahora arranca vacío y no inventa nada. Cuando exista el backend (Firestore +
 * cron leyendo las mismas fuentes que RRHH), este provider pasa a hidratar desde
 * ahí y el resto de la app no cambia.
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
} from "react";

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
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem("obrapro:notifications");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setNotifications(
            parsed.map((n: AppNotification) => ({
              ...n,
              createdAt: new Date(n.createdAt),
            })),
          );
        }
      }
      // Sin backend, sin datos iniciales. Un centro de notificaciones vacío es
      // la verdad; uno lleno de,false es una promesa que el producto no cumple.
    } catch (e) {
      console.error("Error parsing notifications", e);
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem(
          "obrapro:notifications",
          JSON.stringify(notifications),
        );
      } catch (e) {
        console.error("Error saving notifications", e);
      }
    }
  }, [notifications, mounted]);

  const addNotification = useCallback(
    (notif: Omit<AppNotification, "id" | "read" | "createdAt">) => {
      setNotifications((prev) => [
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

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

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
