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

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = `toast_${++_toastUidCtr}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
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
      <div role="status" aria-live="polite" className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-[200] flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 pointer-events-none">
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
    text: "text-engineering-navy",
  },
  error: {
    icon: AlertCircle,
    bg: "bg-[var(--bg-surface)]",
    border: "border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]",
    icon_color: "text-engineering-red",
    text: "text-engineering-navy",
  },
  info: {
    icon: Info,
    bg: "bg-[var(--bg-surface)]",
    border: "border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]",
    icon_color: "text-[var(--status-info)]",
    text: "text-engineering-navy",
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
        "pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg max-w-sm transition-[opacity,transform] duration-300",
        v.bg,
        v.border,
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4",
      )}
    >
      <v.icon size={18} className={cn("flex-shrink-0 mt-0.5", v.icon_color)} />
      <p className={cn("text-sm font-bold flex-1 leading-snug", v.text)}>
        {toast.message}
      </p>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={() => onDismiss(toast.id)}
        className="foco-visible flex-shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] dark:hover:text-[var(--text-muted)] transition-colors"
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
