"use client";

/**
 * Crea una contraseña para una cuenta que solo entra con Google.
 *
 * No crea una cuenta nueva: vincula la credencial de correo y contraseña a la
 * cuenta actual (mismo uid), así los datos y la cola de trabajo quedan ligados
 * a la misma persona. Sin esta contraseña el bloqueo por inactividad no se activa.
 */
import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import {
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  claveActividad,
  tieneContrasena,
  validarContrasenaNueva,
} from "@/lib/auth/bloqueoSesion";

export function CrearContrasenaCard() {
  const [proveedores, setProveedores] = useState<string[] | null>(null);
  const [correo, setCorreo] = useState<string | null>(null);
  const [nueva, setNueva] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, (usuario) => {
      setProveedores(usuario?.providerData.map((p) => p.providerId) ?? []);
      setCorreo(usuario?.email ?? null);
    });
  }, []);

  if (proveedores === null || tieneContrasena(proveedores) || !correo) {
    return null;
  }

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nueva !== confirmacion) {
      setError("Las dos contraseñas no coinciden.");
      return;
    }
    const motivo = validarContrasenaNueva(nueva, correo);
    if (motivo) {
      setError(motivo);
      return;
    }
    const usuario = auth.currentUser;
    if (!usuario?.email) {
      setError("Tu sesión expiró. Vuelve a ingresar con Google.");
      return;
    }
    setGuardando(true);
    try {
      await linkWithCredential(
        usuario,
        EmailAuthProvider.credential(usuario.email, nueva),
      );
      // Cuenta esta acción como actividad: al recargar no debe bloquear de inmediato.
      try {
        window.localStorage.setItem(claveActividad(usuario.uid), String(Date.now()));
      } catch {
        /* sin almacenamiento: el bloqueo usará auth_time */
      }
      toast.success("Contraseña creada. Desde ahora la pantalla se bloqueará tras 30 minutos sin uso.");
      setNueva("");
      setConfirmacion("");
      // Recarga para que el panel lea el nuevo proveedor.
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      const codigo = (err as { code?: string })?.code ?? "";
      setError(
        codigo === "auth/credential-already-in-use" || codigo === "auth/email-already-in-use"
          ? "Esa contraseña ya está asociada a otra cuenta. Contacta al administrador."
          : codigo === "auth/requires-recent-login"
            ? "Por seguridad, vuelve a ingresar con Google y repite el paso."
            : codigo === "auth/network-request-failed"
              ? "Sin conexión. Inténtalo cuando vuelva la señal."
              : "No se pudo crear la contraseña. Inténtalo de nuevo.",
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form
      onSubmit={guardar}
      className="rounded-lg border p-5 space-y-4"
      style={{ borderColor: "var(--border-default)", background: "var(--bg-surface)" }}
      aria-labelledby="titulo-crear-contrasena"
    >
      <div className="flex items-center gap-3">
        <Lock size={18} aria-hidden="true" />
        <h2 id="titulo-crear-contrasena" className="text-[1rem] font-semibold" style={{ color: "var(--text-primary)" }}>
          Crea tu contraseña
        </h2>
      </div>
      <p className="text-[0.875rem]" style={{ color: "var(--text-secondary)" }}>
        Tu cuenta entra con Google. Crea también una contraseña para esta misma cuenta: la usarás para desbloquear la pantalla tras 30 minutos sin uso y como acceso de respaldo. Debe ser distinta de tu clave de Google.
      </p>
      <div className="grid gap-3 @xl:grid-cols-2">
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Nueva contraseña"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          disabled={guardando}
          aria-label="Nueva contraseña"
          className="h-[42px] px-3 text-[0.9375rem] border bg-transparent"
          style={{ borderColor: "var(--border-default)", color: "var(--text-primary)" }}
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Repite la contraseña"
          value={confirmacion}
          onChange={(e) => setConfirmacion(e.target.value)}
          disabled={guardando}
          aria-label="Repite la contraseña"
          className="h-[42px] px-3 text-[0.9375rem] border bg-transparent"
          style={{ borderColor: "var(--border-default)", color: "var(--text-primary)" }}
        />
      </div>
      <p className="text-[0.8125rem]" style={{ color: "var(--text-muted)" }}>
        Mínimo 12 caracteres, con mayúscula, minúscula, número y símbolo.
      </p>
      {error && (
        <p role="alert" className="text-[0.875rem]" style={{ color: "var(--status-error)" }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={guardando || !nueva || !confirmacion}
        className="h-[42px] px-5 font-semibold text-[0.9375rem] disabled:opacity-60"
        style={{ background: "var(--text-primary)", color: "var(--text-inverse)" }}
      >
        {guardando ? "Creando…" : "Crear contraseña"}
      </button>
    </form>
  );
}
