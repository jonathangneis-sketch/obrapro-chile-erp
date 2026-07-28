"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Droplets, FileText, Sliders } from "lucide-react";

export default function SanitarioPage() {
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
              Ingeniería Sanitaria <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-100 text-cyan-800 uppercase">RIDAA</span>
            </h1>
            <p className="text-sm text-gray-500">Cálculo de equivalencia hidráulica y alcantarillado</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Droplets size={16} /> Procesar Cuadro UEH
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
            <div className="w-12 h-12 bg-cyan-50 text-cyan-600 rounded-lg flex items-center justify-center shrink-0">
              <Sliders size={24} />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Parámetros del Remarcador</h2>
              <div className="grid grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Presión Red Pública (mca)</label>
                  <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="25" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Tipo de Tubería Matriz</label>
                  <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                    <option>Cobre</option>
                    <option>PPR</option>
                    <option>HDPE</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Caudal Instalado (L/min)</label>
                  <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="120" />
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 font-bold text-gray-800">
              Cuadro de Artefactos (UEH)
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50/50 border-b border-gray-200">
                <tr>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Artefacto</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase text-center">Cant.</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase text-center">UEH Unitario</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase text-center">UEH Total</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase text-right">Caudal Máx (L/m)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <tr><td className="py-3 px-4 font-medium">Inodoro (WC)</td><td className="py-3 px-4 text-center">4</td><td className="py-3 px-4 text-center">3</td><td className="py-3 px-4 text-center font-bold">12</td><td className="py-3 px-4 text-right">30</td></tr>
                <tr><td className="py-3 px-4 font-medium">Lavamanos</td><td className="py-3 px-4 text-center">5</td><td className="py-3 px-4 text-center">1</td><td className="py-3 px-4 text-center font-bold">5</td><td className="py-3 px-4 text-right">12</td></tr>
                <tr><td className="py-3 px-4 font-medium">Ducha</td><td className="py-3 px-4 text-center">3</td><td className="py-3 px-4 text-center">2</td><td className="py-3 px-4 text-center font-bold">6</td><td className="py-3 px-4 text-right">15</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
