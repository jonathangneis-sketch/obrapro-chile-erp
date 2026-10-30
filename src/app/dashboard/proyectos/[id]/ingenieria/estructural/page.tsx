"use client";

/**
 * Ingeniería estructural guiada por pasos (Tipo → Datos → Análisis sísmico →
 * Elementos → Revisión). Ver `FlujoEstructural`; el encabezado de la página
 * (`EncabezadoPagina`) lo dibuja `FlujoPasos`.
 */

import { useParams } from "next/navigation";
import FlujoEstructural from "@/components/engineering/estructural/flujo/FlujoEstructural";

export default function EstructuralPage() {
  const { id } = useParams<{ id: string }>();
  return <FlujoEstructural projectId={id} />;
}
