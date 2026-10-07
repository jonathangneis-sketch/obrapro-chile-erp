"use client";

import React, { useState } from "react";
import { X, CheckCircle2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { auth } from "@/lib/firebase";

interface PasswordFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
}

export function PasswordFormModal({ isOpen, onClose, userId }: PasswordFormModalProps) {
  const [current, setCurrent] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  // Validador de fuerza simple
  const hasLength = newPass.length >= 12;
  const hasUpper = /[A-Z]/.test(newPass);
  const hasLower = /[a-z]/.test(newPass);
  const hasNum = /[0-9]/.test(newPass);
  const hasSymbol = /[^A-Za-z0-9]/.test(newPass);
  
  const score = [hasLength, hasUpper, hasLower, hasNum, hasSymbol].filter(Boolean).length;
  const strengthColor = score < 3 ? "bg-[var(--status-error)]" : score < 5 ? "bg-[var(--status-warning)]" : "bg-[var(--status-success)]";
  const isValid = score === 5 && newPass === confirm && current.length > 0;

  /**
   * ⚠ CORREGIDO 28-ago-2026 — esto era `setTimeout(1500)` seguido de
   * "Contraseña actualizada exitosamente". No cambiaba nada. Alguien que
   * sospechaba que le habían entrado a la cuenta usaba esta pantalla, quedaba
   * tranquilo, y el atacante conservaba el acceso.
   *
   * Ahora usa Firebase Auth de verdad. Se reautentica primero con la
   * contraseña actual: `updatePassword` exige credencial reciente y, sin ese
   * paso, falla con `auth/requires-recent-login` a quien lleva rato con la
   * sesión abierta. Además es lo correcto por seguridad — impide que alguien
   * que encontró la sesión abierta cambie la contraseña sin conocer la
   * anterior.
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    const usuario = auth?.currentUser;
    if (!usuario?.email) {
      toast.error("Tu sesión expiró. Vuelve a iniciar sesión para cambiar la contraseña.");
      return;
    }

    setIsLoading(true);
    try {
      await reauthenticateWithCredential(
        usuario,
        EmailAuthProvider.credential(usuario.email, current),
      );
      await updatePassword(usuario, newPass);
      toast.success("Contraseña actualizada. Se cerrarán tus otras sesiones.");
      setCurrent(""); setNewPass(""); setConfirm("");
      onClose();
    } catch (error) {
      // Los mensajes van dirigidos a quien está cambiando su contraseña, no al
      // desarrollador: dicen qué hacer, no qué código de error ocurrió.
      const codigo = (error as { code?: string })?.code ?? "";
      const mensaje =
        codigo === "auth/wrong-password" || codigo === "auth/invalid-credential"
          ? "La contraseña actual no es correcta."
          : codigo === "auth/weak-password"
            ? "La contraseña nueva es demasiado débil para Firebase. Prueba con una más larga."
            : codigo === "auth/too-many-requests"
              ? "Demasiados intentos. Espera unos minutos antes de reintentar."
              : "No se pudo cambiar la contraseña. Inténtalo de nuevo.";
      toast.error(mensaje);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--ink)_50%,transparent)] backdrop-blur-sm p-4" data-testid="password-modal">
      <div className="bg-[var(--bg-surface)] rounded-2xl shadow-xl w-full max-w-md max-h-[90dvh] overflow-y-auto border border-[var(--border-subtle)]">
        <div className="flex justify-between items-center gap-3 p-4 sm:p-6 border-b border-[var(--border-subtle)]">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">Cambiar Contraseña</h2>
          <button onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <div>
            <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">Contraseña Actual</label>
            <input 
              type="password" 
              data-testid="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--status-info)] transition-colors"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">Nueva Contraseña</label>
            <input 
              type="password" 
              data-testid="new-password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--status-info)] transition-colors"
              placeholder="••••••••••••"
            />
            {newPass.length > 0 && (
              <div className="mt-3" data-testid="password-strength">
                <div className="h-1.5 w-full bg-[var(--border-subtle)] rounded-full overflow-hidden flex gap-1">
                  <div className={`h-full flex-1 ${score >= 1 ? strengthColor : "bg-transparent"}`} />
                  <div className={`h-full flex-1 ${score >= 2 ? strengthColor : "bg-transparent"}`} />
                  <div className={`h-full flex-1 ${score >= 3 ? strengthColor : "bg-transparent"}`} />
                  <div className={`h-full flex-1 ${score >= 4 ? strengthColor : "bg-transparent"}`} />
                  <div className={`h-full flex-1 ${score >= 5 ? strengthColor : "bg-transparent"}`} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1 text-xs font-medium">
                  <span className={hasLength ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"}>✓ Mín. 12 caracteres</span>
                  <span className={hasUpper ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"}>✓ Mayúscula</span>
                  <span className={hasLower ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"}>✓ Minúscula</span>
                  <span className={hasNum ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"}>✓ Número</span>
                  <span className={hasSymbol ? "text-[var(--status-success)]" : "text-[var(--text-muted)]"}>✓ Símbolo</span>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-[var(--text-secondary)] mb-1">Confirmar Nueva Contraseña</label>
            <input 
              type="password" 
              data-testid="confirm-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={`w-full bg-[var(--bg-elevated)] border ${confirm && newPass !== confirm ? 'border-[var(--status-error)]' : 'border-[var(--border-subtle)] '} rounded-lg px-4 py-2 text-[var(--text-primary)] outline-none focus:border-[var(--status-info)] transition-colors`}
              placeholder="••••••••••••"
            />
            {confirm && newPass !== confirm && (
              <p className="text-[var(--status-error)] text-xs mt-1 font-medium">Las contraseñas no coinciden.</p>
            )}
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 py-2 px-4 rounded-lg font-bold text-[var(--text-secondary)] bg-[var(--bg-base)] hover:bg-[var(--border-subtle)] transition-colors"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              data-testid="password-save"
              disabled={!isValid || isLoading}
              className="flex-1 py-2 px-4 rounded-lg font-bold text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? "Guardando..." : "Guardar Cambios"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
