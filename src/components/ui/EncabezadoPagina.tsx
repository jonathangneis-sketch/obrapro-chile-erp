import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Encabezado estándar de una página del panel — identidad ObraPro: ícono
 * cuadrado, título en mono mayúsculas y una línea sólida debajo (la misma de
 * Finanzas y del Centro de Operaciones de RRHH). El tamaño y la tipografía del
 * <h1> los fija globals.css, así todas las pantallas se leen igual.
 */
export function EncabezadoPagina({
  icono: Icono,
  titulo,
  descripcion,
  acciones,
}: {
  icono?: LucideIcon;
  titulo: string;
  descripcion?: ReactNode;
  acciones?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-[var(--text-primary)] pb-5 @2xl:flex-row @2xl:items-end @2xl:justify-between">
      <div className="min-w-0">
        <h1 className="flex items-center gap-3 break-words">
          {Icono && <Icono size={26} className="shrink-0" aria-hidden />}
          <span className="min-w-0">{titulo}</span>
        </h1>
        {descripcion && (
          <p className="mt-2 max-w-2xl font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
            {descripcion}
          </p>
        )}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </header>
  );
}
