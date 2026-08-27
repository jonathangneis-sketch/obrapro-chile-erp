"use client";

import React from "react";
import { HrEmptyState } from "@/components/rrhh/HrEmptyState";
import { CheckSquare } from "lucide-react";

export default function Page() {
  return (
    <HrEmptyState 
      title="Control y Conciliación"
      description="Revisa y ajusta jornadas ordinarias, horas extraordinarias y ausencias. Reportes listos para la DT."
      actionLabel="Exportar Libro de Asistencia"
      icon={<CheckSquare size={32} />}
    />
  );
}
