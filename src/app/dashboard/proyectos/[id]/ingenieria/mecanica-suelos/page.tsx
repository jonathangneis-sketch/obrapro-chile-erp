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
import SuelosEstudioPanel from "@/components/engineering/SuelosEstudioPanel";
import { useParams } from "next/navigation";

export default function MecanicaSuelosPage() {
  const params = useParams();
  const projectId = typeof params?.id === "string" ? params.id : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 md:px-8">
      <SuelosEstudioPanel projectId={projectId} />
      <SuelosAssayPanel />
    </div>
  );
}
