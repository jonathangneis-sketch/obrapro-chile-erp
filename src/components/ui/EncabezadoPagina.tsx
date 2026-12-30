import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Encabezado estándar de una página del panel — la anatomía única de ObraPro.
 *
 *   Sección                        (opcional: módulo o área a la que pertenece)
 *   Título de la página            (grande y apretado; tamaño en globals.css)
 *   Descripción en una o dos líneas.                  [acciones a la derecha]
 *
 * Estilo sereno (30-dic-2026): el título va solo, sin ícono al lado; el
 * tamaño y el peso bastan para saber dónde estoy. `icono` se acepta por
 * compatibilidad y ya no se dibuja (el menú y la barra inferior lo muestran).
 * Todas las páginas lo usan para que ninguna "se lea distinta": sin palabras en
 * cursiva ni de colores dentro del título, sin cajas de distinto estilo arriba.
 * En pantallas angostas las acciones bajan debajo del texto y ocupan el ancho.
 */
export function EncabezadoPagina({
  seccion,
  titulo,
  descripcion,
  acciones,
  children,
  className = "",
}: {
  /** Ya no se dibuja (estilo sereno); se conserva para no romper llamadas. */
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
      className={`mb-6 flex flex-col gap-4 @2xl:mb-8 @2xl:flex-row @2xl:items-end @2xl:justify-between ${className}`}
    >
      <div className="min-w-0">
        {seccion && (
          <p className="mb-1 inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text-muted)]">
            {seccion}
          </p>
        )}
        <h1 className="break-words text-3xl">
          <span className="min-w-0">{titulo}</span>
        </h1>
        {descripcion && (
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[var(--text-secondary)] @max-xl:line-clamp-2">{descripcion}</p>
        )}
        {children}
      </div>
      {acciones && (
        <div className="flex flex-wrap items-center gap-2 [&>*]:max-w-full [&>*]:flex-auto @2xl:[&>*]:flex-none">{acciones}</div>
      )}
    </header>
  );
}
