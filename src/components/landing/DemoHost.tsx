"use client";

import { useEffect, useState } from "react";
import { DemoModal } from "@/components/ui/DemoModal";
import { EVENTO_DEMO } from "./abrirDemo";
import type { LeadOrigen } from "./leadSchema";

/** Una sola instancia del modal para toda la página; los botones lo abren por evento. */
export function DemoHost() {
  const [abierto, setAbierto] = useState(false);
  const [origen, setOrigen] = useState<LeadOrigen>("otro");

  useEffect(() => {
    const alAbrir = (e: Event) => {
      const detalle = (e as CustomEvent<{ origen?: LeadOrigen }>).detail;
      setOrigen(detalle?.origen ?? "otro");
      setAbierto(true);
    };
    window.addEventListener(EVENTO_DEMO, alAbrir);
    return () => window.removeEventListener(EVENTO_DEMO, alAbrir);
  }, []);

  return <DemoModal isOpen={abierto} onClose={() => setAbierto(false)} origen={origen} />;
}
