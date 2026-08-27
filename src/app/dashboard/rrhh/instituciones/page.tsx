"use client";

import React from "react";
import { HrEmptyState } from "@/components/rrhh/HrEmptyState";
import { Building2 } from "lucide-react";

export default function Page() {
  return (
    <HrEmptyState 
      title="Previred y Mutuales"
      description="Genera el archivo oficial de Previred y calcula la cotización de la Ley 16.744 de Accidentes del Trabajo."
      actionLabel="Generar Archivo de Pago"
      icon={<Building2 size={32} />}
    />
  );
}
