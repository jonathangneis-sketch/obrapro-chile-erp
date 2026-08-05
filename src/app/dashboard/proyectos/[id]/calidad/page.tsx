"use client";

import { useParams } from "next/navigation";
import { FileCheck } from "lucide-react";
import { EstadoNoDisponible } from "@/components/kernel/EstadoNoDisponible";

// ⚠ Auditoría 4-ago-2026: esta ruta mostraba protocolos de calidad
// hardcodeados (inspector ficticio "J. Pérez", estados Aprobado/Rechazado
// fijos) y las pestañas Ensayos/NCR cambiaban de estado pero siempre
// renderizaban la misma tabla falsa. No existe todavía un backend de
// protocolos de calidad en el repo — se retira la maqueta en vez de dejarla
// simulando datos de inspección que nadie generó.
export default function CalidadPage() {
  const params = useParams();
  const id = params?.id as string;

  return (
    <EstadoNoDisponible
      icon={FileCheck}
      titulo="Control de Calidad (PAC)"
      descripcion="Los protocolos de aceptación, ensayos de laboratorio y no conformidades todavía no tienen un backend real en ObraPro — no se muestran datos de inspección inventados."
      backHref={`/dashboard/proyectos/${id}/resumen`}
      backLabel="Volver al Proyecto"
    />
  );
}
