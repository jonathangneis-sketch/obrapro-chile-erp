"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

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
  addNotification: (notif: Omit<AppNotification, "id" | "read" | "createdAt">) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem("obrapro:notifications");
      if (stored) {
        const parsed = JSON.parse(stored);
        setNotifications(parsed.map((n: any) => ({ ...n, createdAt: new Date(n.createdAt) })));
      } else {
        // Initial mock notifications to show it's working
        setNotifications([
          {
            id: crypto.randomUUID(),
            title: "Bienvenido a ObraPro",
            message: "El sistema de notificaciones está operativo.",
            type: "success",
            read: false,
            createdAt: new Date(),
          },
          {
            id: crypto.randomUUID(),
            title: "Actualización de Sistema",
            message: "Se ha desplegado la nueva versión de la interfaz B2B.",
            type: "info",
            read: false,
            createdAt: new Date(Date.now() - 3600000), // 1 hour ago
          }
        ]);
      }
    } catch (e) {
      console.error("Error parsing notifications", e);
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      try {
        localStorage.setItem("obrapro:notifications", JSON.stringify(notifications));
      } catch (e) {
        console.error("Error saving notifications", e);
      }
    }
  }, [notifications, mounted]);

  const addNotification = useCallback((notif: Omit<AppNotification, "id" | "read" | "createdAt">) => {
    setNotifications((prev) => [
      {
        ...notif,
        id: crypto.randomUUID(),
        read: false,
        createdAt: new Date(),
      },
      ...prev,
    ]);
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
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
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
}
