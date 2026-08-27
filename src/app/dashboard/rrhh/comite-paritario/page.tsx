"use client";

import React from "react";
import { HrEmptyState } from "@/components/rrhh/HrEmptyState";
import { Users } from "lucide-react";

export default function Page() {
  return (
    <HrEmptyState 
      title="Comité Paritario (DS N°54)"
      description="Control de actas, reuniones, acuerdos e integrantes titulares y suplentes del Comité."
      actionLabel="Subir Acta CPHS"
      icon={<Users size={32} />}
    />
  );
}
