"use client";

import { useParams } from "next/navigation";
import { Box } from "lucide-react";
import { EstadoNoDisponible } from "@/components/kernel/EstadoNoDisponible";

export default function BimPage() {
  const params = useParams();
  const id = params?.id as string;

  return (
    <EstadoNoDisponible
      icon={Box}
      titulo="Modelo BIM y Coordinación 5D"
      descripcion="No existe todavía un motor de ingesta IFC ni un visor 3D real conectado — mostrar un modelo o un estado de aprobación aquí sería inventar datos que nadie calculó."
      yaExiste={[
        "Falta: parser IFC, visor WebGL, y detección de interferencias",
        "Falta: vínculo automático de elementos del modelo con partidas de presupuesto",
      ]}
      backHref={`/dashboard/proyectos/${id}/ingenieria`}
      backLabel="Volver al Hub de Ingeniería"
    />
  );
}
