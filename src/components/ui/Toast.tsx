"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ToastVariant = "success" | "error" | "info";

interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
}

// ── Context ───────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

// ── Provider ──────────────────────────────────────────────────────────────────

let _toastUidCtr = 0;

/** Avisos simultáneos en pantalla. */
export const MAX_AVISOS_VISIBLES = 3;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = `toast_${++_toastUidCtr}`;
      // Diseño calmado: nunca más de tres avisos a la vez; el más antiguo
      // cede su lugar al nuevo.
      setToasts((prev) => [...prev, { id, message, variant }].slice(-MAX_AVISOS_VISIBLES));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    [],
  );

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {/* Toast stack */}
      <div role="status" aria-live="polite" className="fixed bottom-[calc(var(--bottom-nav-h,76px)+env(safe-area-inset-bottom)+0.5rem)] lg:bottom-6 right-4 sm:right-6 z-[200] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 pointer-events-none">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// ── Single toast item ─────────────────────────────────────────────────────────

const VARIANTS = {
  success: {
    icon: CheckCircle2,
    bg: "bg-[var(--bg-surface)]",
    border: "border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]",
    icon_color: "text-[var(--status-success)]",
    text: "text-[var(--text-primary)]",
  },
  error: {
    icon: AlertCircle,
    bg: "bg-[var(--bg-surface)]",
    border: "border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]",
    icon_color: "text-[var(--status-error)]",
    text: "text-[var(--text-primary)]",
  },
  info: {
    icon: Info,
    bg: "bg-[var(--bg-surface)]",
    border: "border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]",
    icon_color: "text-[var(--status-info)]",
    text: "text-[var(--text-primary)]",
  },
};

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const v = VARIANTS[toast.variant];

  useEffect(() => {
    // Trigger enter animation
    requestAnimationFrame(() => setVisible(true));
  }, []);

  return (
    <div
      className={cn(
        "pointer-events-auto flex items-start gap-4 px-4 py-4 rounded-2xl border shadow-lg max-w-sm transition-[opacity,transform] duration-300",
        v.bg,
        v.border,
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
      )}
    >
      <v.icon size={18} className={cn("flex-shrink-0 mt-2", v.icon_color)} />
      <p className={cn("text-cuerpo font-medium flex-1 leading-snug", v.text)}>
        {toast.message}
      </p>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={() => onDismiss(toast.id)}
        className="foco-visible -m-2 flex min-h-11 min-w-11 flex-shrink-0 items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
