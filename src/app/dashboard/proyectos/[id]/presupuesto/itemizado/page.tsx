"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Search, Filter, Download, Plus, Settings2 } from "lucide-react";

// MOCK DATA for Itemizado
const MOCK_ITEMIZADO = [
  {
    id: "1",
    codigo: "1.0",
    nombre: "OBRA GRUESA",
    unidad: "",
    cantidad: null,
    pu: null,
    total: 125000000,
    tipo: "capitulo",
    children: [
      {
        id: "1.1",
        codigo: "1.1",
        nombre: "Hormigones",
        unidad: "",
        cantidad: null,
        pu: null,
        total: 85000000,
        tipo: "partida",
        children: [
          {
            id: "1.1.1",
            codigo: "1.1.1",
            nombre: "Hormigón H30 Fundaciones",
            unidad: "m3",
            cantidad: 150.5,
            pu: 120000,
            total: 18060000,
            tipo: "item",
          },
          {
            id: "1.1.2",
            codigo: "1.1.2",
            nombre: "Hormigón H30 Muros",
            unidad: "m3",
            cantidad: 420.0,
            pu: 135000,
            total: 56700000,
            tipo: "item",
          }
        ]
      },
      {
        id: "1.2",
        codigo: "1.2",
        nombre: "Acero de Refuerzo",
        unidad: "kg",
        cantidad: 25000,
        pu: 1200,
        total: 30000000,
        tipo: "item",
      }
    ]
  },
  {
    id: "2",
    codigo: "2.0",
    nombre: "TERMINACIONES",
    unidad: "",
    cantidad: null,
    pu: null,
    total: 45000000,
    tipo: "capitulo",
    children: [
      {
        id: "2.1",
        codigo: "2.1",
        nombre: "Pinturas",
        unidad: "m2",
        cantidad: 1200,
        pu: 4500,
        total: 5400000,
        tipo: "item",
      }
    ]
  }
];

export default function ItemizadoPage() {
  const { id } = useParams();
  const [searchTerm, setSearchTerm] = useState("");

  const formatCurrency = (val: number | null) => {
    if (val === null) return "-";
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(val);
  };

  const formatNumber = (val: number | null) => {
    if (val === null) return "-";
    return new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 }).format(val);
  };

  const renderRow = (row: any, level: number = 0) => {
    const isCapitulo = row.tipo === "capitulo";
    const isPartida = row.tipo === "partida";
    
    return (
      <React.Fragment key={row.id}>
        <tr className={`border-b border-gray-100 hover:bg-gray-50/50 transition-colors ${isCapitulo ? 'bg-gray-50/80' : ''}`}>
          <td className="py-3 px-4 font-mono text-xs text-gray-500 w-24">
            {row.codigo}
          </td>
          <td className="py-3 px-4">
            <div 
              className={`flex items-center ${isCapitulo ? 'font-bold text-gray-900' : isPartida ? 'font-semibold text-gray-800' : 'text-gray-600'}`}
              style={{ paddingLeft: `${level * 1.5}rem` }}
            >
              {row.nombre}
            </div>
          </td>
          <td className="py-3 px-4 text-center text-sm text-gray-500 w-24">
            {row.unidad || "-"}
          </td>
          <td className="py-3 px-4 text-right text-sm text-gray-600 w-32 font-mono">
            {formatNumber(row.cantidad)}
          </td>
          <td className="py-3 px-4 text-right text-sm text-gray-600 w-32 font-mono">
            {formatCurrency(row.pu)}
          </td>
          <td className="py-3 px-4 text-right text-sm font-medium text-gray-900 w-40 font-mono">
            {formatCurrency(row.total)}
          </td>
          <td className="py-3 px-4 text-right w-16">
            {!isCapitulo && !isPartida && (
              <button className="text-blue-600 hover:text-blue-800 text-xs font-medium">APU</button>
            )}
          </td>
        </tr>
        {row.children && row.children.map((child: any) => renderRow(child, level + 1))}
      </React.Fragment>
    );
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/presupuesto`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Presupuesto Itemizado</h1>
            <p className="text-sm text-gray-500">Desglose de costos directos de la obra</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <Download size={16} />
            Exportar Excel
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Plus size={16} />
            Nueva Partida
          </button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="px-6 py-3 border-b border-gray-100 bg-gray-50/50 flex flex-wrap gap-4 shrink-0">
        <div className="relative flex-1 min-w-[250px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Buscar por código o descripción..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
        <button className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 border border-gray-300 bg-white rounded-md hover:bg-gray-50 transition-colors">
          <Filter size={16} />
          Filtros
        </button>
        <button className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 border border-gray-300 bg-white rounded-md hover:bg-gray-50 transition-colors">
          <Settings2 size={16} />
          Configurar Columnas
        </button>
      </div>

      {/* TABLE DATA */}
      <div className="flex-1 overflow-auto">
        <table className="w-full min-w-[800px] text-left border-collapse">
          <thead className="bg-white sticky top-0 shadow-sm z-10">
            <tr>
              <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase border-b border-gray-200">Ítem</th>
              <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase border-b border-gray-200">Descripción</th>
              <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase border-b border-gray-200 text-center">Unidad</th>
              <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase border-b border-gray-200 text-right">Cantidad</th>
              <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase border-b border-gray-200 text-right">Precio Unitario</th>
              <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase border-b border-gray-200 text-right">Precio Total</th>
              <th className="py-3 px-4 border-b border-gray-200"></th>
            </tr>
          </thead>
          <tbody>
            {MOCK_ITEMIZADO.map(row => renderRow(row))}
          </tbody>
        </table>
        
        {/* SUMMARY FOOTER */}
        <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex items-center justify-between z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
          <div className="text-sm text-gray-500">Mostrando presupuesto base</div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs text-gray-500 uppercase font-semibold">Costo Directo Total</div>
              <div className="text-xl font-bold text-gray-900 font-mono">$170.000.000</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
