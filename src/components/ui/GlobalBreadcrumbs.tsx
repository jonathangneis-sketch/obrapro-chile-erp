"use client";

import { usePathname } from "next/navigation";
import { BackLink } from "@/components/kernel/BackLink";
import { resolverVolver } from "@/lib/navegacion/volver";

/**
 * Botón "Volver" global del panel. La decisión (a dónde apunta y cuándo se
 * oculta) vive en `lib/navegacion/volver.ts`, que tiene pruebas.
 */
export function GlobalBreadcrumbs() {
  const pathname = usePathname();
  const destino = resolverVolver(pathname);
  if (!destino) return null;

  return (
    <div
      data-fila-volver={destino.href === "/dashboard" ? "panel" : "pagina"}
      className="w-full max-w-7xl mx-auto px-4 md:px-6 pt-4"
    >
      <BackLink href={destino.href} label={destino.label} />
    </div>
  );
}
