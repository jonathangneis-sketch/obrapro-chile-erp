"use client";

/**
 * Ingeniería sanitaria guiada por pasos (Tipo → Datos → Agua → Alcantarillado →
 * Cálculo → Revisión RIDAA → Documentos). Ver `FlujoSanitario`.
 */

import { useParams } from "next/navigation";
import FlujoSanitario from "@/components/engineering/sanitario/flujo/FlujoSanitario";

export default function SanitarioPage() {
  const { id } = useParams<{ id: string }>();
  return <FlujoSanitario projectId={id} />;
}
