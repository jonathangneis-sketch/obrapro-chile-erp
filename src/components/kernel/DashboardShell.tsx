"use client";

// DashboardShell — client wrapper: auth guard + offline indicator
// Separado del layout.tsx para que ese pueda ser Server Component y exportar metadata.

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { auth } from "@/lib/firebase";
import { sendEmailVerification } from "firebase/auth";
import { toast } from "sonner";
import { confirmarVerificacionCorreo } from "@/lib/auth/confirmarVerificacionCorreo";
import { ShieldCheck, WifiOff, RefreshCw, MailCheck, LogOut } from "lucide-react";
import {
  processOfflineQueue,
  getQueueLength,
} from "@/lib/services/offlineQueueService";
import { RouteGuard } from "./RouteGuard";
import RecorridoIntro from "./RecorridoIntro";
import { PantallaBloqueo } from "./PantallaBloqueo";
import { useBloqueoSesion } from "@/hooks/useBloqueoSesion";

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
        className="flex flex-col items-center gap-8 p-12"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div className="relative">
          <div
            className="w-20 h-20 flex items-center justify-center"
            style={{ background: "var(--text-primary)" }}
          >
            <ShieldCheck className="text-[var(--bg-surface)]" size={36} strokeWidth={1.5} />
          </div>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2.5">
            {[0, 150, 300].map((delay) => (
              <div
                key={delay}
                className="w-2 h-2 animate-bounce"
                style={{
                  background: "var(--text-primary)",
                  opacity: delay === 0 ? 1 : delay === 150 ? 0.5 : 0.25,
                  animationDelay: delay + "ms",
                }}
              />
            ))}
          </div>
          <p
            className="text-xs font-medium uppercase tracking-[0.2em] mt-2 font-mono"
            style={{ color: "var(--text-muted)" }}
          >
            Cargando…
          </p>
        </div>
      </div>
    </div>
  );
}

function VerificacionCorreoScreen({
  email,
  onReenviar,
  onYaVerifique,
  onCerrarSesion,
  reenviando,
  verificando,
}: {
  email: string | null | undefined;
  onReenviar: () => void;
  onYaVerifique: () => void;
  onCerrarSesion: () => void;
  reenviando: boolean;
  verificando: boolean;
}) {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-6"
      style={{ background: "var(--bg-base)", zIndex: 999 }}
    >
      <div
        className="max-w-[420px] w-full flex flex-col items-center text-center p-10"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div
          className="w-16 h-16 flex items-center justify-center mb-6"
          style={{ background: "var(--text-primary)" }}
        >
          <MailCheck className="text-[var(--bg-surface)]" size={28} strokeWidth={2} />
        </div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)] mb-2 font-display">
          Verifica tu correo
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed mb-1 font-mono">
          Te enviamos un enlace de confirmación a
        </p>
        <p className="text-[13px] font-bold text-[var(--text-primary)] mb-6 font-mono">
          {email || "tu correo"}
        </p>
        <p className="text-[12px] text-[var(--text-muted)] leading-relaxed mb-8 font-mono">
          Ábrelo desde este dispositivo o el que prefieras y luego vuelve
          aquí. Por seguridad de tu organización, no se puede operar el sistema 
          sin confirmar que el correo es real.
        </p>
        <button
          onClick={onYaVerifique}
          disabled={verificando}
          className="w-full h-[46px] mb-3 bg-[var(--text-primary)] text-[var(--text-inverse)] font-semibold text-[13px] disabled:opacity-60 transition-colors hover:bg-[var(--text-secondary)] border border-transparent"
        >
          {verificando ? "Comprobando…" : "Ya verifiqué, continuar"}
        </button>
        <button
          onClick={onReenviar}
          disabled={reenviando}
          className="w-full h-[42px] mb-4 border font-semibold text-[12.5px] text-[var(--text-secondary)] disabled:opacity-60 transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          style={{ borderColor: "var(--border-default)" }}
        >
          {reenviando ? "Enviando…" : "Reenviar verificación"}
        </button>
        <button
          onClick={onCerrarSesion}
          className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors mt-4"
        >
          <LogOut size={13} /> Cerrar sesión
        </button>
      </div>
    </div>
  );
}

/** Banner sutil que aparece cuando no hay conexion a internet */
function OfflineBanner({ queueLength }: { queueLength: number }) {
  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium"
      role="status"
      style={{
        background: "var(--status-warning)",
        color: "var(--text-inverse)",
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
      role="status"
      style={{
        background: "var(--status-success)",
        color: "var(--text-inverse)",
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
  const { user, loading, signOut, sincronizarSesionServidor } = useAuth();
  const router = useRouter();
  const [redirecting, setRedirecting] = useState(false);
  const [isGuestSession] = useState(
    () => getClientCookie("guest_session") === "true",
  );

  // Bloqueo por inactividad (30 min) y tope de 12 h. Solo cuentas con contraseña
  // y nunca en sesiones de invitado. No cierra sesión ni borra datos pendientes.
  const { estado: estadoBloqueoPantalla, desbloquear } = useBloqueoSesion({
    user,
    activo: !isGuestSession,
    alDesbloquear: async () => {
      await sincronizarSesionServidor();
    },
  });

  // Verificación de correo — solo aplica a cuentas email/contraseña; Google
  // y sesiones de invitado/demo ya vienen certificadas por su proveedor.
  // `verificadoManualmente` es un override local: reload() en Firebase muta
  // el User existente sin disparar onAuthStateChanged, así que el `user` del
  // contexto no refleja el nuevo emailVerified solo — se confirma a mano acá
  // sin necesitar un efecto (evita set-state-in-effect).
  const esCuentaConContrasena =
    user?.providerData?.[0]?.providerId === "password";
  const [verificadoManualmente, setVerificadoManualmente] = useState(false);
  const emailVerificado =
    !esCuentaConContrasena || !!user?.emailVerified || verificadoManualmente;
  const [reenviandoVerificacion, setReenviandoVerificacion] = useState(false);
  const [comprobandoVerificacion, setComprobandoVerificacion] = useState(false);

  const handleReenviarVerificacion = useCallback(async () => {
    if (!auth.currentUser) return;
    setReenviandoVerificacion(true);
    try {
      await sendEmailVerification(auth.currentUser);
      toast.success("Te reenviamos el correo de verificación.");
    } catch {
      toast.error(
        "No se pudo reenviar el correo. Espera unos minutos e intenta de nuevo.",
      );
    } finally {
      setReenviandoVerificacion(false);
    }
  }, []);

  const handleComprobarVerificacion = useCallback(async () => {
    if (!auth.currentUser) return;
    setComprobandoVerificacion(true);
    try {
      // Además de recargar al usuario, renueva el token y la cookie de sesión:
      // sin eso el servidor sigue viendo "correo sin verificar" hasta una hora.
      const verificado = await confirmarVerificacionCorreo(
        auth.currentUser,
        sincronizarSesionServidor,
      );
      if (verificado) {
        setVerificadoManualmente(true);
      } else {
        toast.error("Todavía no detectamos la confirmación. Revisa tu correo (y spam).");
      }
    } catch {
      toast.error("No pudimos comprobar la verificación. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setComprobandoVerificacion(false);
    }
  }, [sincronizarSesionServidor]);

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
    // Lo que falló o se abandonó sigue en cola: se muestra el número real.
    await refreshQueueLength();
  }, [refreshQueueLength]);

  const handleOffline = useCallback(() => {
    setIsOnline(false);
    refreshQueueLength();
  }, [refreshQueueLength]);

  useEffect(() => {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    // Background Sync: el service worker avisa cuando volvió la señal.
    const alMensajeSW = (e: MessageEvent) => {
      if ((e.data as { type?: string } | null)?.type === "OPRAPRO_SYNC_PENDIENTE") {
        void handleOnline();
      }
    };
    const sw = typeof navigator !== "undefined" ? navigator.serviceWorker : undefined;
    sw?.addEventListener("message", alMensajeSW);
    refreshQueueLength();
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      sw?.removeEventListener("message", alMensajeSW);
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

  if (esCuentaConContrasena && !emailVerificado) {
    return (
      <VerificacionCorreoScreen
        email={user?.email}
        onReenviar={handleReenviarVerificacion}
        onYaVerifique={handleComprobarVerificacion}
        onCerrarSesion={() => void signOut()}
        reenviando={reenviandoVerificacion}
        verificando={comprobandoVerificacion}
      />
    );
  }

  if (estadoBloqueoPantalla === "cargando") {
    return <LoadingScreen />;
  }

  if (
    estadoBloqueoPantalla === "bloqueado_inactividad" ||
    estadoBloqueoPantalla === "bloqueado_tope"
  ) {
    // Los hijos no se montan: el contenido protegido no queda en el DOM.
    return (
      <PantallaBloqueo
        email={user?.email}
        motivo={estadoBloqueoPantalla}
        onDesbloquear={desbloquear}
      />
    );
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
          minWidth: 0,
          maxWidth: "100%",
          overflowX: "hidden",
        }}
        className="dashboard-content-wrapper"
      >
        <RouteGuard>{children}</RouteGuard>
      </div>
      <RecorridoIntro />
    </React.Fragment>
  );
}
