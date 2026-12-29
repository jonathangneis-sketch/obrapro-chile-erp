import React from "react";
import { cn } from "@/lib/utils";
import {
  B2BEmptyState,
  B2BErrorState,
  B2BLoadingState,
} from "@/components/b2b/B2BStates";

interface B2BTableProps {
  children?: React.ReactNode;
  className?: string;
  /** Muestra el estado de carga en vez de las filas. */
  cargando?: boolean;
  /** Mensaje de error: si viene, se muestra en vez de las filas. */
  error?: string | null;
  /** Sin registros: se muestra el estado vacío en vez de las filas. */
  vacio?: boolean;
  tituloVacio?: string;
  detalleVacio?: string;
}

export function B2BTable({
  children,
  className,
  cargando,
  error,
  vacio,
  tituloVacio,
  detalleVacio,
}: B2BTableProps) {
  // Prioridad: carga, luego error, luego vacío; sin banderas se comporta como antes.
  const estado = cargando ? (
    <B2BLoadingState />
  ) : error ? (
    <B2BErrorState mensaje={error} />
  ) : vacio ? (
    <B2BEmptyState titulo={tituloVacio} detalle={detalleVacio} />
  ) : null;
  return (
    <div className={cn("bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-card overflow-hidden", className)}>
      {estado ?? children}
    </div>
  );
}

interface B2BTableHeaderProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTableHeader({ children, className }: B2BTableHeaderProps) {
  return (
    <div
      className={cn(
        "hidden @5xl:grid grid-cols-12 gap-4 px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]",
        className
      )}
    >
      {children}
    </div>
  );
}

interface B2BTableBodyProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTableBody({ children, className }: B2BTableBodyProps) {
  return (
    <div className={cn("divide-y divide-[var(--border-subtle)]", className)}>
      {children}
    </div>
  );
}

interface B2BTableRowProps {
  children: React.ReactNode;
  className?: string;
}

export function B2BTableRow({ children, className }: B2BTableRowProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 p-4 grid-cols-12 @5xl:grid @5xl:gap-4 @5xl:px-5 @5xl:py-3.5 @5xl:items-center hover:bg-[var(--bg-elevated)] transition-colors group",
        className
      )}
    >
      {children}
    </div>
  );
}
