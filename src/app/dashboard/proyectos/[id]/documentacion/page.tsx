"use client";

import { useParams } from "next/navigation";
import { FileText } from "lucide-react";
import { EstadoNoDisponible } from "@/components/kernel/EstadoNoDisponible";

// ⚠ Auditoría 4-ago-2026: esta ruta mostraba carpetas y archivos inventados
// (nombres, tamaños y fechas de ejemplo) con "Subir"/"Descargar" sin acción.
// No existe todavía un repositorio de documentos de proyecto real — se
// retira la maqueta en vez de simular un explorador de archivos vacío por
// dentro.
export default function DocumentacionPage() {
  const params = useParams();
  const id = params?.id as string;

  return (
    <EstadoNoDisponible
      icon={FileText}
      titulo="Documentación del Proyecto"
      descripcion="El repositorio de planos, especificaciones y certificados del proyecto todavía no está construido — no se listan archivos de ejemplo que no existen."
      backHref={`/dashboard/proyectos/${id}/resumen`}
      backLabel="Volver al Proyecto"
    />
  );
}
