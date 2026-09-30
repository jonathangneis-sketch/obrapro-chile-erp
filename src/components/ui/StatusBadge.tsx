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
      "bg-[var(--bg-base)] border-[var(--border-default)] text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
    text: "text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
    defaultLabel: "Pendiente",
  },
  revision: {
    badge: "bg-[color-mix(in_srgb,var(--status-info)_30%,transparent)] border-[var(--status-info)] text-[var(--status-info)]",
    text: "text-[var(--status-info)]",
    defaultLabel: "En Revisión",
  },
  aprobado: {
    badge: "bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)] border-[var(--status-success)] text-[var(--status-success)]",
    text: "text-[var(--status-success)]",
    defaultLabel: "Aprobado",
  },
  observado: {
    badge: "bg-[color-mix(in_srgb,var(--status-error)_30%,transparent)] border-[var(--status-error)] text-[var(--status-error)]",
    text: "text-[var(--status-error)]",
    defaultLabel: "Observado",
  },
  activo: {
    badge: "bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)] border-[var(--status-success)] text-[var(--status-success)]",
    text: "text-[var(--status-success)]",
    defaultLabel: "Activo",
  },
  inactivo: {
    badge:
      "bg-[var(--bg-base)] border-[var(--border-default)] text-[var(--text-secondary)]",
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
