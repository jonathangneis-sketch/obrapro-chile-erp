"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { etiquetarTablas } from "@/lib/ui/etiquetarTablas";

/**
 * Pone `data-label` en las celdas de todas las tablas del panel para que, en
 * pantallas angostas, la CSS las muestre como tarjetas (ver etiquetarTablas.ts).
 * Observa el contenedor porque las filas aparecen después de cargar datos.
 */
export function TablasAdaptables({ idContenedor }: { idContenedor: string }) {
  const pathname = usePathname();

  useEffect(() => {
    const raiz = document.getElementById(idContenedor);
    if (!raiz) return;
    let pendiente = 0;
    const pasar = () => {
      pendiente = 0;
      etiquetarTablas(raiz);
    };
    const programar = () => {
      if (!pendiente) pendiente = window.requestAnimationFrame(pasar);
    };
    pasar();
    const obs = new MutationObserver(programar);
    obs.observe(raiz, { childList: true, subtree: true });
    return () => {
      obs.disconnect();
      if (pendiente) window.cancelAnimationFrame(pendiente);
    };
  }, [idContenedor, pathname]);

  return null;
}
