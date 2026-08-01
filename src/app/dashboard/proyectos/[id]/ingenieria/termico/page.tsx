"use client";

/**
 * Ingeniería Térmica — herramienta real (antes era una maqueta estática).
 *
 * La página mostraba un select de zona y un input de transmitancia sin estado.
 * El componente MemoriaTermica (1567 líneas: envolvente térmica CEV, cálculo de
 * transmitancia U por elemento, zonificación NCh 853 / OGUC y exportación)
 * existía pero estaba huérfano. Ahora la ruta monta la herramienta real,
 * escopada al proyecto activo.
 */

import { useParams } from "next/navigation";
import MemoriaTermica from "@/components/engineering/thermal/MemoriaTermica";

export default function TermicoPage() {
  const { id } = useParams<{ id: string }>();
  return <MemoriaTermica projectId={id} />;
}
