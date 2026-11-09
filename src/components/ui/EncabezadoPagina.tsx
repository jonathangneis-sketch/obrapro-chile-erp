import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Encabezado estándar de una página del panel — la anatomía única de ObraPro.
 *
 *   ■ SECCIÓN                      (opcional: módulo o área a la que pertenece)
 *   [ícono] TÍTULO DE LA PÁGINA    (mono, mayúsculas; tamaño fijado en globals.css)
 *   Descripción en una o dos líneas, en Inter.
 *   ─────────────────────────────  (regla sólida)     [acciones a la derecha]
 *
 * Todas las páginas lo usan para que ninguna "se lea distinta": sin palabras en
 * cursiva ni de colores dentro del título, sin cajas de distinto estilo arriba.
 * En pantallas angostas las acciones bajan debajo del texto y ocupan el ancho.
 */
export function EncabezadoPagina({
  icono: Icono,
  seccion,
  titulo,
  descripcion,
  acciones,
  children,
  className = "",
}: {
  icono?: LucideIcon;
  /** Área o módulo, se muestra arriba en mono chico con el cuadrado naranja. */
  seccion?: string;
  titulo: ReactNode;
  descripcion?: ReactNode;
  acciones?: ReactNode;
  /** Contenido extra bajo la descripción (chips de estado, avisos breves). */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={`mb-6 flex flex-col gap-4 border-b border-[var(--text-primary)] pb-5 @2xl:flex-row @2xl:items-end @2xl:justify-between ${className}`}
    >
      <div className="min-w-0">
        {seccion && (
          <p className="mb-2 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
            <span className="h-2 w-2 shrink-0 bg-[var(--accent)]" aria-hidden />
            {seccion}
          </p>
        )}
        <h1 className="flex items-center gap-3 break-words text-3xl">
          {Icono && <Icono size={26} className="shrink-0" aria-hidden />}
          <span className="min-w-0">{titulo}</span>
        </h1>
        {descripcion && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] @max-xl:line-clamp-2">{descripcion}</p>
        )}
        {children}
      </div>
      {acciones && (
        <div className="flex flex-wrap items-center gap-2 [&>*]:max-w-full [&>*]:flex-1 @2xl:[&>*]:flex-none">{acciones}</div>
      )}
    </header>
  );
}
