"use client";

/**
 * Ingeniería de Gas — herramienta real (antes era una maqueta estática).
 *
 * La página mostraba inputs con defaultValue sin estado y una tabla hardcodeada,
 * sin usar el motor `@/lib/engines/gas`. El componente MemoriaGas (1866 líneas:
 * cálculo de redes interiores, caída de presión, reguladores, isométrico y
 * exportación) existía pero estaba huérfano — no se renderizaba en ninguna ruta.
 * Ahora la ruta monta la herramienta real, escopada al proyecto activo.
 */

import { useParams } from "next/navigation";
import MemoriaGas from "@/components/engineering/gas/MemoriaGas";

export default function GasPage() {
  const { id } = useParams<{ id: string }>();
  return <MemoriaGas projectId={id} />;
}
