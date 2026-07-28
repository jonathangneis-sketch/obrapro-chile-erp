"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Flame, Sliders } from "lucide-react";
import { EngineeringActionHeader } from "@/components/engineering/EngineeringActionHeader";

export default function GasPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <EngineeringActionHeader
        disciplina="gas"
        titulo="Ingeniería de Gas"
        badge="DS 66 SEC"
        badgeColor="bg-orange-100 text-orange-800"
        descripcion="Cálculo de redes interiores, reguladores y cilindros de gas licuado/natural"
        btnLabel="Procesar y Guardar Red"
        icon={Flame}
        normativa="DS N°66/2007 SEC"
        resumenDefault="Red LP 45 mbar | Caída de tensión ≤ 15 Pa | Certificación TC-6 Aprobada"
      />
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
          <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-lg flex items-center justify-center shrink-0">
            <Sliders size={24} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Poder Calorífico</h2>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Tipo de Gas</label>
                <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                  <option>Gas Licuado (GLP)</option>
                  <option>Gas Natural (GN)</option>
                  <option>Gas de Ciudad</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Potencia Total (Mcal/hr)</label>
                <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="45" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
