"use client";

/**
 * Mecánica de Suelos guiada por pasos (Tipo → Datos → Informe geotécnico →
 * Ensayo → Revisión). Ver `FlujoSuelos`.
 */

import { useParams } from "next/navigation";
import FlujoSuelos from "@/components/engineering/suelos/flujo/FlujoSuelos";

export default function MecanicaSuelosPage() {
  const { id } = useParams<{ id: string }>();
  return <FlujoSuelos projectId={id} />;
}
