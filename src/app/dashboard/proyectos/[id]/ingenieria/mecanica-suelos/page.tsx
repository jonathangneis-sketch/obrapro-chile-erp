"use client";

/**
 * Mecánica de Suelos — calculadora real (antes era una maqueta estática).
 *
 * La página tenía inputs con defaultValue que no computaban nada. Ahora monta
 * SuelosAssayPanel, que calcula en vivo el factor de esponjamiento (NCh 1532)
 * a partir de los parámetros de laboratorio. La inyección automática a los APUs
 * (WedgeSyncService) queda pendiente del sub-flujo de vinculación de partidas;
 * el panel entrega el factor listo para aplicar, sin simular una inyección.
 */

import SuelosAssayPanel from "@/components/engineering/SuelosAssayPanel";

export default function MecanicaSuelosPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
      <SuelosAssayPanel />
    </div>
  );
}
