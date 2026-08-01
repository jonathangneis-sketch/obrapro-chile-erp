"use client";

/**
 * Ingeniería Eléctrica — herramienta real (antes era una maqueta estática).
 *
 * La página tenía inputs con defaultValue sin estado y una tabla de cargas
 * hardcodeada (1200/2500/4000 W) que no usaba el motor `electric.ts` pese a
 * que este está completo y testeado. Ahora monta MemoriaElectrica, que consume
 * useElectricalState (persistencia por proyecto) y corre ElectricalEngine
 * .auditTablero (RIC SEC): secciones, protecciones, caída de tensión y regla
 * de oro con citas normativas reales.
 */

import { useParams } from "next/navigation";
import MemoriaElectrica from "@/components/engineering/electrico/MemoriaElectrica";

export default function ElectricoPage() {
  const { id } = useParams<{ id: string }>();
  return <MemoriaElectrica projectId={id} />;
}
