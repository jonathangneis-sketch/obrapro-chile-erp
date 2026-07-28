"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Map, Sliders } from "lucide-react";
import { EngineeringActionHeader } from "@/components/engineering/EngineeringActionHeader";

export default function TopografiaPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <EngineeringActionHeader
        disciplina="topografia"
        titulo="Topografía y Geomensura"
        badge="Manual MOP Vol. 5"
        badgeColor="bg-cyan-100 text-cyan-800"
        descripcion="Polígonos, nubes de puntos, movimiento de tierras y replanteos"
        btnLabel="Procesar y Guardar Topografía"
        icon={Map}
        normativa="Manual MOP Vol. 5 · SIRGAS Chile"
        resumenDefault="Área 12,450 m² | Desmonte 1,200 m³ | Terraplén 450 m³ | SIRGAS Chile"
      />
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
          <div className="w-12 h-12 bg-green-50 text-green-600 rounded-lg flex items-center justify-center shrink-0">
            <Sliders size={24} />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Movimiento de Tierras (Teórico)</h2>
            <div className="grid grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Volumen Corte (m3)</label>
                <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="12500" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Volumen Terraplén (m3)</label>
                <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="4200" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
