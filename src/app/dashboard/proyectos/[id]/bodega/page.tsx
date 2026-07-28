"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Package, Search, Filter, Plus, ArrowDownRight, ArrowUpRight } from "lucide-react";

export default function BodegaPage() {
  const { id } = useParams();
  
  const INVENTARIO = [
    { id: "MAT-001", nombre: "Cemento Polpaico Especial 25kg", stock: 120, unidad: "Sacos", min: 50, ubicacion: "Bodega Principal" },
    { id: "MAT-002", nombre: "Clavos 3\"", stock: 15, unidad: "Cajas", min: 10, ubicacion: "Pañol 1" },
    { id: "MAT-003", nombre: "Madera Pino 2x2\"", stock: 5, unidad: "Piezas", min: 50, ubicacion: "Patio Acopio" },
  ];

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/resumen`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Bodega e Inventario</h1>
            <p className="text-sm text-gray-500">Control de ingresos, salidas y stock crítico</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <ArrowDownRight size={16} className="text-green-600" />
            Ingreso (Guía)
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <ArrowUpRight size={16} className="text-red-600" />
            Salida (Vale)
          </button>
        </div>
      </div>

      {/* METRICS */}
      <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex flex-wrap gap-6 shrink-0">
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[200px] flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Items en Stock</div>
            <div className="text-2xl font-bold text-gray-900">1,245</div>
          </div>
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
            <Package size={24} />
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-red-200 shadow-sm flex-1 min-w-[200px] flex items-center justify-between bg-red-50/30">
          <div>
            <div className="text-xs font-semibold text-red-600 uppercase tracking-wide mb-1">Stock Crítico</div>
            <div className="text-2xl font-bold text-red-700">12</div>
            <div className="text-xs text-red-500 mt-1">Requieren OC urgente</div>
          </div>
        </div>
      </div>

      {/* TABLE */}
      <div className="flex-1 overflow-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Buscar material o código..."
              className="pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none w-80 shadow-sm"
            />
          </div>
          <button className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 border border-gray-300 bg-white rounded-md hover:bg-gray-50 transition-colors shadow-sm">
            <Filter size={16} />
            Filtrar Categorías
          </button>
        </div>

        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Código</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Descripción de Material</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Ubicación</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-center">Unidad</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Stock Mín.</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-900 uppercase text-right border-l border-gray-200 bg-gray-100">Stock Actual</th>
              </tr>
            </thead>
            <tbody>
              {INVENTARIO.map((item) => (
                <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors">
                  <td className="py-4 px-4 text-xs font-bold text-gray-500 font-mono">{item.id}</td>
                  <td className="py-4 px-4 text-sm font-medium text-gray-900">{item.nombre}</td>
                  <td className="py-4 px-4 text-sm text-gray-600">{item.ubicacion}</td>
                  <td className="py-4 px-4 text-sm text-gray-500 text-center">{item.unidad}</td>
                  <td className="py-4 px-4 text-sm text-gray-600 text-right">{item.min}</td>
                  <td className={`py-4 px-4 text-sm font-bold text-right border-l border-gray-200 ${item.stock <= item.min ? 'bg-red-50 text-red-600' : 'bg-green-50/30 text-green-700'}`}>
                    {item.stock}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
