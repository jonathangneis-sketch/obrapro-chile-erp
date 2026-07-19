import { cn } from "@/lib/utils";

type StatusType =
  | "pendiente"
  | "revision"
  | "aprobado"
  | "observado"
  | "activo"
  | "inactivo";

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  className?: string;
}

const statusConfig: Record<
  StatusType,
  { badge: string; text: string; defaultLabel: string }
> = {
  pendiente: {
    badge:
      "bg-[var(--bg-base)] dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
    text: "text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
    defaultLabel: "Pendiente",
  },
  revision: {
    badge: "bg-blue-900/30 border-blue-800 text-blue-400",
    text: "text-blue-400",
    defaultLabel: "En Revisión",
  },
  aprobado: {
    badge: "bg-green-900/30 border-green-800 text-green-400",
    text: "text-green-400",
    defaultLabel: "Aprobado",
  },
  observado: {
    badge: "bg-red-900/30 border-red-800 text-red-400",
    text: "text-red-400",
    defaultLabel: "Observado",
  },
  activo: {
    badge: "bg-emerald-900/30 border-emerald-800 text-emerald-400",
    text: "text-emerald-400",
    defaultLabel: "Activo",
  },
  inactivo: {
    badge:
      "bg-[var(--bg-base)] dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-[var(--text-secondary)]",
    text: "text-[var(--text-secondary)]",
    defaultLabel: "Inactivo",
  },
};

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.pendiente;

  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border",
        config.badge,
        className,
      )}
    >
      {label || config.defaultLabel}
    </span>
  );
}
