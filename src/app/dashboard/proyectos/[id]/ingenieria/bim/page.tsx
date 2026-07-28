"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Box, UploadCloud } from "lucide-react";

export default function BimPage() {
  const { id } = useParams();

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/ingenieria`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              Visor BIM <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 uppercase">IFC</span>
            </h1>
            <p className="text-sm text-gray-500">Coordinación 3D y detección de interferencias</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <UploadCloud size={16} /> Importar Modelo
          </button>
        </div>
      </div>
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
