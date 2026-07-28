"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, FileSpreadsheet, Download, Plus, CheckCircle2, Clock, AlertCircle } from "lucide-react";

const MOCK_EDP = [
  { id: "EDP-001", periodo: "Enero 2026", avanceAnterior: 0, avanceActual: 15.5, avanceAcumulado: 15.5, montoNeto: 26350000, estado: "Pagado", fecha: "2026-02-05" },
  { id: "EDP-002", periodo: "Febrero 2026", avanceAnterior: 15.5, avanceActual: 18.2, avanceAcumulado: 33.7, montoNeto: 30940000, estado: "Aprobado", fecha: "2026-03-05" },
  { id: "EDP-003", periodo: "Marzo 2026", avanceAnterior: 33.7, avanceActual: 12.0, avanceAcumulado: 45.7, montoNeto: 20400000, estado: "En Revisión", fecha: "2026-04-02" },
];

export default function EDPPage() {
  const { id } = useParams();

  const getStatusBadge = (estado: string) => {
    switch (estado) {
      case "Pagado":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"><CheckCircle2 size={14} /> Pagado</span>;
      case "Aprobado":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"><CheckCircle2 size={14} /> Aprobado</span>;
      case "En Revisión":
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800"><Clock size={14} /> En Revisión</span>;
      default:
        return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">{estado}</span>;
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(val);
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* HEADER */}
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/finanzas`} className="p-2 hover:bg-gray-100 rounded-md text-gray-500 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Estados de Pago (EDP)</h1>
            <p className="text-sm text-gray-500">Gestión de cobros contra avance físico</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Plus size={16} />
            Generar Nuevo EDP
          </button>
        </div>
      </div>

      {/* METRICS */}
      <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex flex-wrap gap-6 shrink-0">
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[200px]">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Avance Financiero Acum.</div>
          <div className="text-2xl font-bold text-gray-900">45.7%</div>
          <div className="mt-2 w-full bg-gray-200 rounded-full h-1.5">
            <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: "45.7%" }}></div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[200px]">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Monto Total Pagado</div>
          <div className="text-2xl font-bold text-gray-900 font-mono">{formatCurrency(26350000)}</div>
          <div className="text-sm text-green-600 mt-1 flex items-center gap-1"><TrendingUp size={14}/> +1 EDP Pagado</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[200px]">
          <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Monto por Cobrar (Aprobado)</div>
          <div className="text-2xl font-bold text-gray-900 font-mono">{formatCurrency(30940000)}</div>
          <div className="text-sm text-gray-500 mt-1">Factura emitida, pdte. pago</div>
        </div>
      </div>

      {/* TABLE */}
      <div className="flex-1 overflow-auto p-6">
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">EDP N°</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">Periodo</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Avance Ant.</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Avance del Mes</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Avance Acum.</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Monto Neto</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-center">Estado</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-gray-500 uppercase text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_EDP.map((edp) => (
                <tr key={edp.id} className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors">
                  <td className="py-4 px-4 text-sm font-bold text-gray-900">{edp.id}</td>
                  <td className="py-4 px-4 text-sm font-medium text-gray-700">{edp.periodo}</td>
                  <td className="py-4 px-4 text-sm text-gray-600 text-right">{edp.avanceAnterior}%</td>
                  <td className="py-4 px-4 text-sm text-blue-600 font-semibold text-right">+{edp.avanceActual}%</td>
                  <td className="py-4 px-4 text-sm font-bold text-gray-900 text-right">{edp.avanceAcumulado}%</td>
                  <td className="py-4 px-4 text-sm font-medium text-gray-900 text-right font-mono">{formatCurrency(edp.montoNeto)}</td>
                  <td className="py-4 px-4 text-center">{getStatusBadge(edp.estado)}</td>
                  <td className="py-4 px-4 text-right">
                    <button className="text-gray-400 hover:text-black transition-colors" title="Descargar Certificado">
                      <Download size={18} />
                    </button>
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

// Dummy component for TrendingUp icon that I missed in imports but used
function TrendingUp(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline></svg>;
}
