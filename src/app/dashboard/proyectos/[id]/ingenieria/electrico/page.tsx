"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Zap, Download, FileText, CheckCircle2, Sliders } from "lucide-react";

export default function ElectricoPage() {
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
              Ingeniería Eléctrica <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 uppercase">Norma RIC</span>
            </h1>
            <p className="text-sm text-gray-500">Cálculo de cuadros de carga y protecciones</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <FileText size={16} /> Memoria TE1
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Zap size={16} /> Procesar Cuadro
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex items-start gap-6">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0">
              <Sliders size={24} />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Parámetros del Empalme</h2>
              <div className="grid grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Tipo Empalme</label>
                  <select className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500">
                    <option>Monofásico (Aereos)</option>
                    <option>Trifásico (Subterráneo)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Potencia Instalada (kW)</label>
                  <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="15.5" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Factor Demanda</label>
                  <input type="number" className="w-full text-sm border border-gray-300 rounded-md p-2 outline-none focus:border-blue-500" defaultValue="0.75" />
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 font-bold text-gray-800">
              Cuadro de Cargas de Alumbrado y Enchufes
            </div>
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50/50 border-b border-gray-200">
                <tr>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Cto</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Ubicación</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Potencia (W)</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Disyuntor (A)</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Conductor (mm2)</th>
                  <th className="py-2 px-4 text-xs font-semibold text-gray-500 uppercase">Tubería</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <tr><td className="py-3 px-4 font-mono text-gray-500">1</td><td className="py-3 px-4">Alumbrado General</td><td className="py-3 px-4">1200</td><td className="py-3 px-4">1x10A</td><td className="py-3 px-4">1.5</td><td className="py-3 px-4">16mm</td></tr>
                <tr><td className="py-3 px-4 font-mono text-gray-500">2</td><td className="py-3 px-4">Enchufes Cocina</td><td className="py-3 px-4">2500</td><td className="py-3 px-4">1x16A</td><td className="py-3 px-4">2.5</td><td className="py-3 px-4">20mm</td></tr>
                <tr><td className="py-3 px-4 font-mono text-gray-500">3</td><td className="py-3 px-4">Calefacción</td><td className="py-3 px-4">4000</td><td className="py-3 px-4">1x20A</td><td className="py-3 px-4">4.0</td><td className="py-3 px-4">20mm</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
