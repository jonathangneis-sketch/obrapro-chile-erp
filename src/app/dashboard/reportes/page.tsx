"use client";

import React from "react";
import { PieChart, TrendingUp, BarChart3, Filter, Download } from "lucide-react";

export default function ReportesPage() {
  return (
    <div className="h-full flex flex-col bg-white">
      <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between bg-white shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            Inteligencia de Negocios <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 uppercase">PowerBI Sync</span>
          </h1>
          <p className="text-sm text-gray-500">Métricas consolidadas de todos los proyectos activos</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors">
            <Filter size={16} />
            Filtrar Período
          </button>
          <button className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-black rounded-md hover:bg-gray-900 transition-colors">
            <Download size={16} />
            Exportar Reporte
          </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-auto p-6 bg-gray-50">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                  <TrendingUp size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-500 uppercase">Facturación Total (YTD)</h3>
              </div>
              <div className="text-3xl font-bold text-gray-900">$4,250M</div>
              <div className="text-sm text-green-600 mt-2 font-medium">+15% vs año anterior</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center">
                  <BarChart3 size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-500 uppercase">Desviación Promedio (SPI)</h3>
              </div>
              <div className="text-3xl font-bold text-amber-600">0.94</div>
              <div className="text-sm text-gray-500 mt-2 font-medium">Requiere atención en 2 proyectos</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-green-50 text-green-600 rounded-lg flex items-center justify-center">
                  <PieChart size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-500 uppercase">Margen Operativo</h3>
              </div>
              <div className="text-3xl font-bold text-gray-900">12.4%</div>
              <div className="text-sm text-green-600 mt-2 font-medium">Dentro del rango esperado (10-15%)</div>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm flex flex-col items-center justify-center min-h-[400px]">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4 text-gray-400">
              <PieChart size={32} />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Gráficos interactivos en construcción</h3>
            <p className="text-gray-500 max-w-md text-center">
              El motor de visualización de datos está sincronizando los cubos OLAP. Pronto podrás ver desglose por partidas, curvas S agregadas y flujos de caja proyectados.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
