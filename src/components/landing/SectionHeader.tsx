import type { ReactNode } from "react";

/** Encabezado estándar de sección: etiqueta (con el marcador naranja), título y bajada. */
export function SectionHeader({
  etiqueta,
  titulo,
  children,
  id,
}: {
  etiqueta: string;
  titulo: ReactNode;
  children?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-10 md:mb-14 max-w-3xl">
      <p className="lp-label mb-4">{etiqueta}</p>
      <h2 id={id} className="lp-h2">
        {titulo}
      </h2>
      {children ? <p className="lp-lead mt-4">{children}</p> : null}
    </div>
  );
}
