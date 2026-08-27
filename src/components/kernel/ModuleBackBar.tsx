"use client";

import { usePathname } from "next/navigation";
import { BackLink } from "./BackLink";

/**
 * ModuleBackBar — retorno estándar para las sub-páginas de un módulo top-level.
 * Se coloca en el layout del módulo. No se muestra:
 *  - en el índice del módulo (`root`),
 *  - en sub-rutas que ya gestionan su propio botón (`skip`),
 *  - fuera del módulo.
 */
export function ModuleBackBar({
  root,
  label,
  skip = [],
}: {
  /** Ruta raíz del módulo, ej. "/dashboard/finanzas" */
  root: string;
  /** Nombre visible, ej. "Finanzas" */
  label: string;
  /** Sufijos de ruta que ya traen su propio retorno (evita duplicados) */
  skip?: string[];
}) {
  const pathname = usePathname();
  if (!pathname) return null;
  if (!pathname.startsWith(root + "/")) return null; // índice u otra ruta
  if (skip.some((s) => pathname.includes(s))) return null;

  return (
    <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-6 pb-1">
      <BackLink href={root} label={`Volver a ${label}`} />
    </div>
  );
}
