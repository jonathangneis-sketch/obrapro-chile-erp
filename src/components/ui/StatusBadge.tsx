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
    badge: "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)]",
    text: "text-[var(--status-info)]",
    defaultLabel: "En Revisión",
  },
  aprobado: {
    badge: "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)]",
    text: "text-[var(--status-success)]",
    defaultLabel: "Aprobado",
  },
  observado: {
    badge: "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)]",
    text: "text-[var(--status-error)]",
    defaultLabel: "Observado",
  },
  activo: {
    badge: "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)]",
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
        "inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold",
        config.badge,
        className,
      )}
    >
      {label || config.defaultLabel}
    </span>
  );
}
