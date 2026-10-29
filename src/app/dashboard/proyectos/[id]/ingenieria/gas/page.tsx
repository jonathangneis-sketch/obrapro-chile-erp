"use client";

/**
 * Ingeniería de gas guiada por pasos (Tipo → Datos → Red → Cálculo →
 * Revisión DS66 → Documentos). Ver `FlujoGas`.
 */

import { useParams } from "next/navigation";
import FlujoGas from "@/components/engineering/gas/flujo/FlujoGas";

export default function GasPage() {
  const { id } = useParams<{ id: string }>();
  return <FlujoGas projectId={id} />;
}
