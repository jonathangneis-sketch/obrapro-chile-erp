"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Box, Sliders } from "lucide-react";
import { EngineeringActionHeader } from "@/components/engineering/EngineeringActionHeader";

export default function EstructuralPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <EngineeringActionHeader
        disciplina="estructural"
        titulo="Ingeniería Estructural"
        badge="NCh 433 · NCh 430"
        badgeColor="bg-indigo-100 text-indigo-800"
        descripcion="Análisis sísmico NCh 433, vigas HA, losas, pilares y zapatas"
        btnLabel="Procesar y Guardar Espectro Sísmico"
        icon={Box}
        normativa="NCh 433:2009 · NCh 430 · NCh 427"
        resumenDefault="Espectro NCh 433 Zona 3 | Suelo Tipo C | R=7 | Aprobado Sismorresistente"
      />
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center shrink-0">
            <Sliders size={24} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Parámetros Sísmicos</h2>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Zona Sísmica (Ao)</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>Zona 1 (0.20g)</option>
                  <option>Zona 2 (0.30g)</option>
                  <option selected>Zona 3 (0.40g)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Tipo de Suelo (NCh 433)</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>Roca (A)</option>
                  <option>Suelo Muy Denso (B)</option>
                  <option>Suelo Denso (C)</option>
                  <option selected>Suelo Medianamente Denso (D)</option>
                  <option>Suelo Blando (E)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Categoría Edificio</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>I - Menor</option>
                  <option selected>II - Habitacional / Normal</option>
                  <option>III - Especial</option>
                  <option>IV - Crítico / Hospital</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
