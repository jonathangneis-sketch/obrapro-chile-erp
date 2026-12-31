import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/**
 * Mapa de accesos: todos los módulos de un área a la vista, ordenados por tema,
 * cada uno con una línea que dice qué hay adentro.
 *
 * Reemplaza al botón «Más» que escondía la mitad de los módulos (pedido del
 * dueño, 30-dic-2026: «mostrar todo ahí mismo para que sepamos dónde está la
 * información, didáctico y práctico»). Se usa igual en el hub de RRHH y en la
 * ficha de obra para que todo el ERP se lea de la misma forma.
 *
 * Cada acceso es una fila con ícono, nombre y descripción, como los ajustes de
 * un teléfono: en el celular una lista agrupada en una sola tarjeta, y con más
 * ancho una tarjeta por acceso en columnas.
 */
export interface AccesoMapa {
  href: string;
  etiqueta: string;
  /** Qué encuentra la persona al entrar, en una línea. */
  descripcion: string;
  icono: LucideIcon;
  /** Referencia legal corta («Art. 67 CT»), si corresponde. */
  nota?: string;
}

export interface GrupoMapa {
  id: string;
  titulo: string;
  accesos: AccesoMapa[];
}

export function MapaAccesos({
  titulo,
  descripcion,
  grupos,
  etiquetaSeccion,
}: {
  titulo: string;
  descripcion?: string;
  grupos: GrupoMapa[];
  /** Nombre accesible de la sección («Accesos de RRHH»). */
  etiquetaSeccion: string;
}) {
  return (
    <section aria-label={etiquetaSeccion}>
      <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[var(--text-primary)]">{titulo}</h2>
      {descripcion && <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{descripcion}</p>}

      <div className="mt-5 space-y-7">
        {grupos
          .filter((g) => g.accesos.length > 0)
          .map((g) => (
            <div key={g.id} role="group" aria-labelledby={`mapa-${g.id}`}>
              <h3 id={`mapa-${g.id}`} className="mb-2.5 text-[13px] font-semibold text-[var(--text-muted)]">
                {g.titulo}
              </h3>
              {/* Celular: una lista agrupada (una tarjeta con líneas finas entre filas).
                  Con más ancho: una tarjeta por acceso, en columnas. */}
              <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl bg-[var(--bg-surface)] shadow-card @lg:grid @lg:grid-cols-2 @lg:gap-2 @lg:divide-y-0 @lg:overflow-visible @lg:rounded-none @lg:bg-transparent @lg:shadow-none @4xl:grid-cols-3 @7xl:grid-cols-4">
                {g.accesos.map((a) => {
                  const Icono = a.icono;
                  return (
                    <li key={a.href} className="min-w-0">
                      <Link
                        href={a.href}
                        className="group flex h-full min-h-14 items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-subtle)] @lg:rounded-xl @lg:bg-[var(--bg-surface)] @lg:shadow-card @lg:hover:bg-[var(--bg-elevated)]"
                      >
                        <Icono size={20} strokeWidth={1.8} aria-hidden className="mt-0.5 shrink-0 text-[var(--text-secondary)]" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold leading-snug text-[var(--text-primary)]">
                            {a.etiqueta}
                          </span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-[var(--text-secondary)]">
                            {a.descripcion}
                          </span>
                          {a.nota && (
                            <span className="mt-1 block text-[12px] text-[var(--text-muted)]">{a.nota}</span>
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
      </div>
    </section>
  );
}
