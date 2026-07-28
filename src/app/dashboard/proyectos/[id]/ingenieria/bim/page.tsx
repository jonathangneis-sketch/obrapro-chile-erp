"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Box, UploadCloud } from "lucide-react";
import { EngineeringActionHeader } from "@/components/engineering/EngineeringActionHeader";

export default function BimPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <EngineeringActionHeader
        disciplina="bim"
        titulo="Modelo BIM y Coordinación 5D"
        badge="ISO 19650 · BIM Chile"
        badgeColor="bg-purple-100 text-purple-800"
        descripcion="PEB, visor IFC 5D y vínculo automático con partidas de presupuesto"
        btnLabel="Validar y Guardar Federación BIM"
        icon={Box}
        normativa="ISO 19650 · Estándar BIM Chile MINVU"
        resumenDefault="Modelo Federado LOD 300 | 0 interferencias críticas | Sincronizado Gantt"
      />
      <div className="flex-1 overflow-auto p-6 bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 bg-purple-100 text-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <Box size={48} />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Visor 3D WebGL</h2>
          <p className="text-sm text-gray-500 max-w-sm mx-auto">El motor de renderizado BIM está siendo inicializado. Requiere modelos IFC u OBJ cargados en el proyecto.</p>
        </div>
      </div>
    </div>
  );
}
