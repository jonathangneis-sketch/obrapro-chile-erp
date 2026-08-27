"use client";

import React from "react";
import { HrEmptyState } from "@/components/rrhh/HrEmptyState";
import { GraduationCap } from "lucide-react";

export default function Page() {
  return (
    <HrEmptyState 
      title="Capacitación SENCE"
      description="Registro de cursos realizados, asistencia y control de credenciales de seguridad en faena."
      actionLabel="Ingresar Curso"
      icon={<GraduationCap size={32} />}
    />
  );
}
