"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Pickaxe, Sliders } from "lucide-react";
import { EngineeringActionHeader } from "@/components/engineering/EngineeringActionHeader";

export default function MecanicaSuelosPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <EngineeringActionHeader
        disciplina="mecanica_suelos"
        titulo="Mecánica de Suelos"
        badge="NCh 1508 · NCh 1534"
        badgeColor="bg-amber-100 text-amber-800"
        descripcion="USCS, Terzaghi, SPT, compactación Proctor y asentamientos"
        btnLabel="Procesar y Guardar Perfil Geotécnico"
        icon={Pickaxe}
        normativa="NCh 1508 · NCh 1534 · NCh 2369"
        resumenDefault="Suelo Tipo GW-GP | q_adm = 2.4 kg/cm² | SPT N60 = 32 | Aprobado Geotécnico"
      />
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center shrink-0">
            <Sliders size={24} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Parámetros de Diseño</h2>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Capacidad Soporte (kg/cm2)</label>
                <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="2.5" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Nivel Freático (m)</label>
                <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="15" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
