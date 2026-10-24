"use client";

/**
 * Ingeniería eléctrica guiada por pasos (Tipo → Datos → Circuitos → Cálculo →
 * Revisión → Documentos). Antes eran cinco pestañas por norma con herramientas
 * sueltas; ahora son los pasos de un solo proyecto. Ver `FlujoElectrico`.
 */

import { useParams } from "next/navigation";
import FlujoElectrico from "@/components/engineering/electrico/flujo/FlujoElectrico";

export default function ElectricoPage() {
  const { id } = useParams<{ id: string }>();
  return <FlujoElectrico projectId={id} />;
}
