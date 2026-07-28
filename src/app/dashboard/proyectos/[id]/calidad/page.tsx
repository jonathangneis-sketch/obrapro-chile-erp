"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, FileCheck, Search, Filter, Plus, AlertCircle, CheckCircle2 } from "lucide-react";

export default function CalidadPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState("protocolos");

  const PROTOCOLOS = [
    { id: "PRT-001", elemento: "Losa Piso 1, Ejes A-C", tipo: "Hormigonado", estado: "Aprobado", fecha: "2026-02-10", inspector: "J. Pérez" },
    { id: "PRT-002", elemento: "Muros Eje 4", tipo: "Enfierradura", estado: "Rechazado", fecha: "2026-02-12", inspector: "J. Pérez" },
    { id: "PRT-003", elemento: "Tabiquería Nivel 2", tipo: "Trazado", estado: "Pendiente", fecha: "2026-02-14", inspector: "M. Soto" },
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
            <h1 className="text-xl font-bold text-gray-900">Control de Calidad (PAC)</h1>
            <p className="text-sm text-gray-500">Protocolos, Ensayos, NCR y Listas de Chequeo</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Plus size={16} />
            Nuevo Protocolo
          </button>
        </div>
      </div>

      {/* TABS & FILTERS */}
      <div className="px-6 py-3 border-b border-gray-100 bg-gray-50/50 flex flex-wrap gap-4 shrink-0 justify-between items-center">
        <div className="flex bg-gray-200/50 p-1 rounded-lg">
          <button 
            onClick={() => setActiveTab("protocolos")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'protocolos' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Protocolos
          </button>
          <button 
            onClick={() => setActiveTab("ensayos")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'ensayos' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Ensayos de Lab
          </button>
          <button 
            onClick={() => setActiveTab("ncr")}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === 'ncr' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            No Conformidades (NCR)
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Buscar..."
              className="pl-9 pr-4 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none w-64"
            />
          </div>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 border border-gray-300 bg-white rounded-md hover:bg-gray-50 transition-colors">
            <Filter size={16} />
            Filtros
          </button>
        </div>
      </div>

      {/* TABLE */}
      <div className="flex-1 overflow-auto p-6">
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Folio</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Elemento / Ubicación</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Tipo de Check</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Fecha</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Inspector (ITO/Auto)</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-center">Estado</th>
              </tr>
            </thead>
            <tbody>
              {PROTOCOLOS.map((prot) => (
                <tr key={prot.id} className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors cursor-pointer">
                  <td className="py-4 px-4 text-sm font-bold text-gray-900">{prot.id}</td>
                  <td className="py-4 px-4 text-sm font-medium text-gray-700">{prot.elemento}</td>
                  <td className="py-4 px-4 text-sm text-gray-600">{prot.tipo}</td>
                  <td className="py-4 px-4 text-sm text-gray-500">{prot.fecha}</td>
                  <td className="py-4 px-4 text-sm text-gray-600">{prot.inspector}</td>
                  <td className="py-4 px-4 text-center">
                    {prot.estado === "Aprobado" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle2 size={14} /> Aprobado</span>
                    )}
                    {prot.estado === "Rechazado" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800"><AlertCircle size={14} /> Rechazado (NCR)</span>
                    )}
                    {prot.estado === "Pendiente" && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Pendiente Firma</span>
                    )}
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
