"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Calculator, Search, Filter, UploadCloud, Plus } from "lucide-react";

export default function CubicacionPage() {
  const { id } = useParams();
  const [searchTerm, setSearchTerm] = useState("");

  const MOCK_CUBICACIONES = [
    { id: "CUB-001", elemento: "Fundaciones Eje A-B", material: "Hormigón H30", formula: "2.5m x 1.2m x 0.8m x 4 uni", resultado: 9.6, unidad: "m3", factorPerdida: 1.05, total: 10.08, fecha: "2026-01-15" },
    { id: "CUB-002", elemento: "Muros Subterráneo", material: "Hormigón H30", formula: "25m x 0.25m x 2.4m", resultado: 15.0, unidad: "m3", factorPerdida: 1.05, total: 15.75, fecha: "2026-01-16" },
    { id: "CUB-003", elemento: "Guardapolvos Piso 1", material: "Madera Pino 3x1\"", formula: "(15m + 12m + 8m) / 3.2m tira", resultado: 10.93, unidad: "Tiras", factorPerdida: 1.10, total: 12.0, fecha: "2026-01-18" },
  ];

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/ingenieria`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Cubicaciones y Geometría</h1>
            <p className="text-sm text-gray-500">Respaldos de cálculo geométrico y pérdidas</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <UploadCloud size={16} />
            Importar CAD/BIM
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Plus size={16} />
            Nueva Cubicación
          </button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="px-6 py-3 border-b border-gray-100 bg-gray-50/50 flex flex-wrap gap-4 shrink-0">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Buscar por elemento o material..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <button className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 border border-gray-300 bg-white rounded-md hover:bg-gray-50 transition-colors">
          <Filter size={16} />
          Filtros
        </button>
      </div>

      {/* TABLE */}
      <div className="flex-1 overflow-auto p-6">
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">ID</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Elemento</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Material</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Memoria / Fórmula</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Teórico</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-center">% Pérdida</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-900 uppercase text-right border-l border-gray-200 bg-gray-100">Total Compra</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-center">Unidad</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_CUBICACIONES.map((cub) => (
                <tr key={cub.id} className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors">
                  <td className="py-3 px-4 text-xs font-bold text-gray-500 font-mono">{cub.id}</td>
                  <td className="py-3 px-4 text-sm font-medium text-gray-900">{cub.elemento}</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{cub.material}</td>
                  <td className="py-3 px-4 text-xs text-gray-500 font-mono bg-gray-50 rounded mx-2">{cub.formula}</td>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 text-right">{cub.resultado.toFixed(2)}</td>
                  <td className="py-3 px-4 text-xs text-amber-600 text-center font-medium">+{(cub.factorPerdida - 1) * 100}%</td>
                  <td className="py-3 px-4 text-sm font-bold text-blue-700 text-right border-l border-gray-200 bg-blue-50/30">{cub.total.toFixed(2)}</td>
                  <td className="py-3 px-4 text-sm font-medium text-gray-500 text-center">{cub.unidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
