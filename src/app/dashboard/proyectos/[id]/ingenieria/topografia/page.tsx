"use client";

/**
 * Topografía — calculadora real (antes era una maqueta estática).
 *
 * La página tenía inputs con defaultValue que no computaban nada. Ahora monta
 * TopografiaPanel, que calcula en vivo el balance de tierras (corte − terraplén
 * = excedente a botadero o déficit a importar), el dato que alimenta el costo de
 * movimiento de tierras. La inyección automática a los APUs (WedgeSyncService)
 * queda pendiente del sub-flujo de vinculación de partidas.
 */

import TopografiaPanel from "@/components/engineering/TopografiaPanel";

export default function TopografiaPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
      <TopografiaPanel />
    </div>
  );
}
