"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, FileText, Search, Filter, Upload, Folder, File, MoreVertical, Download } from "lucide-react";

export default function DocumentacionPage() {
  const { id } = useParams();
  
  const FOLDERS = [
    { name: "Planos de Arquitectura", count: 12, date: "2026-01-10" },
    { name: "Cálculo Estructural", count: 8, date: "2026-01-12" },
    { name: "Especificaciones Técnicas", count: 4, date: "2026-01-15" },
    { name: "Certificados de Materiales", count: 24, date: "2026-02-05" },
  ];

  const FILES = [
    { name: "ARQ-PL-01_Planta_General_v2.pdf", size: "4.2 MB", type: "PDF", date: "2026-01-10" },
    { name: "ARQ-PL-02_Cortes_Elevaciones_v1.pdf", size: "3.8 MB", type: "PDF", date: "2026-01-10" },
    { name: "EETT_Arquitectura_RevB.docx", size: "1.1 MB", type: "DOCX", date: "2026-01-15" },
    { name: "Certificado_Hormigon_H30_Ene.pdf", size: "0.5 MB", type: "PDF", date: "2026-02-05" },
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
            <h1 className="text-xl font-bold text-gray-900">Documentación del Proyecto</h1>
            <p className="text-sm text-gray-500">Planos, EETT, memorias y certificados</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Upload size={16} />
            Subir Archivo
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 flex flex-col gap-8">
        
        {/* BUSCADOR */}
        <div className="flex items-center justify-between">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Buscar documento por nombre..."
              className="pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none w-96 shadow-sm"
            />
          </div>
          <button className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 border border-gray-300 bg-white rounded-md hover:bg-gray-50 transition-colors shadow-sm">
            <Filter size={16} />
            Filtros Avanzados
          </button>
        </div>

        {/* CARPETAS */}
        <div>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Carpetas</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {FOLDERS.map((folder, idx) => (
              <div key={idx} className="border border-gray-200 rounded-xl p-4 bg-white hover:border-blue-400 hover:shadow-md transition-all cursor-pointer group">
                <div className="flex justify-between items-start mb-3">
                  <div className="w-10 h-10 bg-blue-50 text-blue-500 rounded-lg flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-colors">
                    <Folder size={20} fill="currentColor" className="opacity-80" />
                  </div>
                  <button className="text-gray-400 hover:text-gray-700">
                    <MoreVertical size={16} />
                  </button>
                </div>
                <h3 className="font-semibold text-gray-900 mb-1 truncate">{folder.name}</h3>
                <div className="text-xs text-gray-500 flex justify-between">
                  <span>{folder.count} archivos</span>
                  <span>{folder.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ARCHIVOS RECIENTES */}
        <div>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Archivos Recientes</h2>
          <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Nombre del Documento</th>
                  <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Fecha Subida</th>
                  <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Tamaño</th>
                  <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {FILES.map((file, idx) => (
                  <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <FileText size={18} className="text-gray-400" />
                        <span className="text-sm font-medium text-gray-900">{file.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500">{file.date}</td>
                    <td className="py-3 px-4 text-sm text-gray-500">{file.size}</td>
                    <td className="py-3 px-4 text-right">
                      <button className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Descargar">
                        <Download size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
