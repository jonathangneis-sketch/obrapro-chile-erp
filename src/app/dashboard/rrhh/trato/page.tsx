"use client";

import React from "react";
import { HrEmptyState } from "@/components/rrhh/HrEmptyState";
import { Briefcase } from "lucide-react";

export default function Page() {
  return (
    <HrEmptyState 
      title="Trabajo a Trato (Art. 44)"
      description="Registra el avance por unidad o partida para incluirlo automáticamente en la liquidación de sueldo."
      actionLabel="Ingresar Trato"
      icon={<Briefcase size={32} />}
    />
  );
}
