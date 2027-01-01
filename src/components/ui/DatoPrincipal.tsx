import Link from "next/link";
import type { ReactNode } from "react";

/**
 * El dato principal de una pantalla (1-ene-2027, pedido del dueño: «lo que
 * importa, primero y en grande»). Uno por pantalla, arriba, en tamaño display;
 * todo lo demás es secundario. Se dibuja directo sobre la escena de obra, sin
 * tarjeta: el halo de `globals.css` lo hace legible sobre cualquier zona de la foto.
 *
 * Con `data-dato-principal` presente, `globals.css` baja el título de la página
 * a tamaño título para que nada compita con la cifra.
 */
export interface DatoPrincipalProps {
  /** La cifra, ya formateada ("$1.240 M", "87", "12"). */
  valor: ReactNode;
  /** Unidad junto a la cifra ("%", "/ 40", "trabajadores"). */
  unidad?: ReactNode;
  /** Qué es la cifra, en una línea. */
  etiqueta: ReactNode;
  /** Detalle breve bajo la etiqueta. */
  nota?: ReactNode;
  /** Si la cifra ya llevaba a otra pantalla, sigue llevando ahí. */
  href?: string;
}

export function DatoPrincipal({ valor, unidad, etiqueta, nota, href }: DatoPrincipalProps) {
  const contenido = (
    <>
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="dato-principal__valor min-w-0 break-words text-[var(--text-primary)]">{valor}</span>
        {unidad && <span className="text-titulo font-medium text-[var(--text-secondary)]">{unidad}</span>}
      </p>
      <p className="mt-2 text-cuerpo font-medium text-[var(--text-secondary)]">{etiqueta}</p>
      {nota && <p className="mt-2 text-caption text-[var(--text-muted)]">{nota}</p>}
    </>
  );
  if (href) {
    return (
      <Link
        data-dato-principal
        href={href}
        className="mt-6 block min-w-0 rounded-xl outline-none transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]"
      >
        {contenido}
      </Link>
    );
  }
  return (
    <div data-dato-principal className="mt-6 min-w-0">
      {contenido}
    </div>
  );
}
