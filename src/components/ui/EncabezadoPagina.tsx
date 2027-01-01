import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { DatoPrincipal, type DatoPrincipalProps } from "./DatoPrincipal";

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
 * En pantallas angostas las acciones bajan debajo del texto, en una grilla de
 * dos botones iguales (globals.css → «Celular: una sola plantilla»).
 */
export function EncabezadoPagina({
  seccion,
  titulo,
  descripcion,
  acciones,
  dato,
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
  /** El dato principal de la pantalla: va bajo el título, en tamaño display. */
  dato?: DatoPrincipalProps;
  /** Contenido extra bajo la descripción (chips de estado, avisos breves). */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      data-sobre-escena
      className={`mb-6 flex flex-col gap-4 @2xl:mb-8 @2xl:flex-row @2xl:items-end @2xl:justify-between ${className}`}
    >
      <div className="min-w-0">
        {seccion && (
          <p className="mb-2 inline-flex items-center gap-2 text-caption font-medium text-[var(--text-muted)]">
            {seccion}
          </p>
        )}
        <h1 className="break-words text-titulo">
          <span className="min-w-0">{titulo}</span>
        </h1>
        {descripcion && (
          <p className="mt-2 max-w-2xl text-cuerpo leading-relaxed text-[var(--text-secondary)] @max-xl:line-clamp-2">{descripcion}</p>
        )}
        {dato && <DatoPrincipal {...dato} />}
        {children}
      </div>
      {acciones && (
        <div data-acciones-pagina className="flex flex-wrap items-center gap-2 [&>*]:max-w-full [&>*]:flex-auto @2xl:[&>*]:flex-none">{acciones}</div>
      )}
    </header>
  );
}
