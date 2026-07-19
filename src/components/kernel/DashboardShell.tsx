"use client";

// DashboardShell — client wrapper: auth guard + offline indicator
// Separado del layout.tsx para que ese pueda ser Server Component y exportar metadata.

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ShieldCheck, WifiOff, RefreshCw } from "lucide-react";
import {
  processOfflineQueue,
  getQueueLength,
} from "@/lib/services/offlineQueueService";

/** Lee una cookie del lado del cliente */
function getClientCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith(name + "="))
    ?.split("=")[1];
}

function LoadingScreen() {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: "var(--bg-base)", zIndex: 999 }}
    >
      <div
        className="flex flex-col items-center gap-8 p-12 backdrop-blur-2xl rounded-[2.5rem]"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.06)",
        }}
      >
        <div className="relative">
          <div
            className="w-20 h-20 rounded-[1.5rem] flex items-center justify-center shadow-xl"
            style={{ background: "var(--primary)" }}
          >
            <ShieldCheck className="text-white" size={36} strokeWidth={1.5} />
          </div>
          <div
            className="absolute inset-0 rounded-[1.5rem] blur-2xl opacity-20 animate-pulse"
            style={{ background: "var(--primary)" }}
          />
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2.5">
            {[0, 150, 300].map((delay) => (
              <div
                key={delay}
                className="w-2 h-2 rounded-full animate-bounce"
                style={{
                  background: "var(--primary)",
                  opacity: delay === 0 ? 1 : delay === 150 ? 0.5 : 0.25,
                  animationDelay: delay + "ms",
                }}
              />
            ))}
          </div>
          <p
            className="text-xs font-black uppercase tracking-[0.4em] mt-2"
            style={{ color: "var(--text-muted)" }}
          >
            Iniciando ObraPro...
          </p>
        </div>
      </div>
    </div>
  );
}

/** Banner sutil que aparece cuando no hay conexion a internet */
function OfflineBanner({ queueLength }: { queueLength: number }) {
  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium"
      style={{
        background: "rgba(255,107,43,0.95)",
        color: "#fff",
        backdropFilter: "blur(8px)",
        borderBottom: "1px solid rgba(255,255,255,0.15)",
      }}
    >
      <WifiOff size={12} strokeWidth={2.5} />
      <span>
        Modo sin conexion - los cambios se sincronizan al volver online
        {queueLength > 0 && (
          <span className="ml-1.5 font-bold">
            ({queueLength} pendiente{queueLength !== 1 ? "s" : ""})
          </span>
        )}
      </span>
    </div>
  );
}

/** Notificacion efimera tras sincronizar la cola */
function SyncNotification({ synced }: { synced: number }) {
  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium animate-pulse"
      style={{
        background: "rgba(16,185,129,0.92)",
        color: "#fff",
        backdropFilter: "blur(8px)",
        borderBottom: "1px solid rgba(255,255,255,0.15)",
      }}
    >
      <RefreshCw size={12} strokeWidth={2.5} />
      <span>
        Conexion restaurada - {synced} registro{synced !== 1 ? "s" : ""}{" "}
        sincronizado
        {synced !== 1 ? "s" : ""}
      </span>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);
  const [isGuestSession] = useState(
    () => getClientCookie("guest_session") === "true",
  );

  // Offline state
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [queueLength, setQueueLength] = useState(0);
  const [syncedCount, setSyncedCount] = useState<number | null>(null);

  const refreshQueueLength = useCallback(async () => {
    const n = await getQueueLength();
    setQueueLength(n);
  }, []);

  const handleOnline = useCallback(async () => {
    setIsOnline(true);
    const result = await processOfflineQueue();
    if (result.synced > 0) {
      setSyncedCount(result.synced);
      setTimeout(() => setSyncedCount(null), 4000);
    }
    setQueueLength(0);
  }, []);

  const handleOffline = useCallback(() => {
    setIsOnline(false);
    refreshQueueLength();
  }, [refreshQueueLength]);

  useEffect(() => {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    refreshQueueLength();
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleOnline, handleOffline, refreshQueueLength]);

  // Auth guard
  useEffect(() => {
    if (!loading && !user && !isGuestSession) {
      setTimeout(() => setRedirecting(true), 0);
      router.replace("/");
    }
  }, [loading, user, router, isGuestSession]);

  if ((loading || redirecting) && !isGuestSession) {
    return <LoadingScreen />;
  }

  if (!user && !isGuestSession) {
    return <LoadingScreen />;
  }

  const showBanner = !isOnline || syncedCount !== null;

  return (
    <React.Fragment>
      {!isOnline && <OfflineBanner queueLength={queueLength} />}
      {isOnline && syncedCount !== null && (
        <SyncNotification synced={syncedCount} />
      )}
      <div
        style={{
          paddingTop: showBanner ? "2rem" : 0,
          display: "flex",
          flexDirection: "column",
          flex: 1,
        }}
      >
        {children}
      </div>
    </React.Fragment>
  );
}
