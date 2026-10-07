"use client";

import React, { useState } from "react";
import { X, Mail, ShieldAlert, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { auth } from "@/lib/firebase";

interface EmailChangeModalProps {
  onClose: () => void;
  currentEmail: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Cambio de correo con Firebase Auth de verdad.
 *
 * ⚠ CORREGIDO 2026-09-30 — antes esto era un `setTimeout(1500)` seguido de
 * "Te hemos enviado un correo de verificación": no se enviaba nada ni se
 * cambiaba nada. Ahora se reautentica con la contraseña actual y se usa
 * `verifyBeforeUpdateEmail`: Firebase manda el enlace a la dirección NUEVA y el
 * correo de la cuenta cambia recién cuando la persona lo abre (el correo actual
 * sigue siendo válido hasta entonces).
 *
 * Solo aplica a cuentas con contraseña. Una cuenta creada con Google no tiene
 * contraseña que confirmar: su correo es el de Google.
 */
export function EmailChangeModal({ onClose, currentEmail }: EmailChangeModalProps) {
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tieneContrasena =
    auth?.currentUser?.providerData.some((p) => p.providerId === "password") ?? false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nuevo = newEmail.trim().toLowerCase();
    if (!nuevo || !password) {
      toast.error("Por favor completa todos los campos.");
      return;
    }
    if (!EMAIL_REGEX.test(nuevo)) {
      toast.error("El nuevo correo no tiene un formato válido.");
      return;
    }
    if (nuevo === currentEmail.trim().toLowerCase()) {
      toast.error("El nuevo correo es igual al actual.");
      return;
    }

    const usuario = auth?.currentUser;
    if (!usuario?.email) {
      toast.error("Tu sesión expiró. Vuelve a iniciar sesión para cambiar el correo.");
      return;
    }

    setIsSubmitting(true);
    try {
      await reauthenticateWithCredential(
        usuario,
        EmailAuthProvider.credential(usuario.email, password),
      );
      await verifyBeforeUpdateEmail(usuario, nuevo);
      toast.success(
        `Enviamos un enlace de verificación a ${nuevo}. Tu correo cambiará cuando lo abras; mientras tanto sigue vigente el actual.`,
      );
      onClose();
    } catch (error) {
      const codigo = (error as { code?: string })?.code ?? "";
      const mensaje =
        codigo === "auth/wrong-password" || codigo === "auth/invalid-credential"
          ? "La contraseña no es correcta."
          : codigo === "auth/email-already-in-use"
            ? "Ese correo ya está asociado a otra cuenta."
            : codigo === "auth/invalid-email"
              ? "El nuevo correo no es válido."
              : codigo === "auth/too-many-requests"
                ? "Demasiados intentos. Espera unos minutos antes de reintentar."
                : codigo === "auth/operation-not-allowed"
                  ? "El cambio de correo no está habilitado en este proyecto. Contacta a soporte."
                  : "No se pudo solicitar el cambio de correo. Inténtalo de nuevo.";
      toast.error(mensaje);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[var(--bg-surface)] rounded-3xl shadow-2xl border border-[var(--border-subtle)]"
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-[14px] font-black uppercase tracking-widest text-[var(--text-primary)]">
            Cambiar Correo
          </h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--bg-base)] text-[var(--text-secondary)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {!tieneContrasena ? (
          <div className="p-6">
            <div className="p-4 bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_25%,transparent)] rounded-2xl flex gap-3 items-start">
              <ShieldAlert size={18} className="text-[var(--status-info)] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[var(--text-primary)] font-medium leading-relaxed">
                Tu cuenta inicia sesión con Google, así que el correo es el de tu cuenta de Google
                y no se puede cambiar desde aquí. Para usar otro correo, inicia sesión con esa
                otra cuenta.
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 rounded-xl font-bold text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6">
            <div className="mb-6 p-4 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] rounded-2xl flex gap-3 items-start">
              <ShieldAlert size={18} className="text-[var(--status-warning)] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[var(--text-primary)] font-medium">
                Por seguridad, confirma tu contraseña. Se enviará un enlace de verificación a la
                nueva dirección y el cambio se aplica al abrirlo.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2">
                  Correo Actual
                </label>
                <div className="w-full bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-xl px-4 py-3 text-[13px] font-bold text-[var(--text-secondary)] break-all">
                  {currentEmail}
                </div>
              </div>

              <div>
                <label
                  htmlFor="nuevo-correo"
                  className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2"
                >
                  Nuevo Correo
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
                    <Mail size={16} />
                  </div>
                  <input
                    id="nuevo-correo"
                    type="email"
                    required
                    autoComplete="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full bg-transparent border border-[var(--border-default)] focus:border-[var(--primary)] rounded-xl pl-10 pr-4 py-3 text-[14px] font-bold text-[var(--text-primary)] outline-none transition-colors"
                    placeholder="nuevo@empresa.cl"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contrasena-actual"
                  className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2"
                >
                  Tu Contraseña
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
                    <KeyRound size={16} />
                  </div>
                  <input
                    id="contrasena-actual"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent border border-[var(--border-default)] focus:border-[var(--primary)] rounded-xl pl-10 pr-4 py-3 text-[14px] font-bold text-[var(--text-primary)] outline-none transition-colors"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 rounded-xl font-bold text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 rounded-xl font-bold text-[13px] text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting ? "Verificando..." : "Solicitar Cambio"}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
