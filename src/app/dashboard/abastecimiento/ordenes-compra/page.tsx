"use client";

import React, { useState } from 'react';
import { ShoppingCart, Search, Filter, Plus, FileText, CheckCircle2, Clock, AlertTriangle, ChevronRight, Download } from 'lucide-react';
import { EngineeringCard, StatusBadge, TelemetryCard } from '@/components/kernel/BaseElements';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { motion } from 'framer-motion';

// Mock Data
const OCS_MOCK = [
  { id: 'OC-2026-001', proveedor: 'Sodimac S.A.', fecha: '2026-06-20', total: 1250000, estado: 'Borrador', rcepcion: 0 },
  { id: 'OC-2026-002', proveedor: 'Construmart', fecha: '2026-06-21', total: 3400000, estado: 'Emitida', rcepcion: 0 },
  { id: 'OC-2026-003', proveedor: 'Hormigones Cruz', fecha: '2026-06-22', total: 8900000, estado: 'Recepción Parcial', rcepcion: 40 },
  { id: 'OC-2026-004', proveedor: 'Gerdau AZA', fecha: '2026-06-15', total: 14500000, estado: 'Recepcionada', rcepcion: 100 },
  { id: 'OC-2026-005', proveedor: 'ElecChile', fecha: '2026-06-18', total: 850000, estado: 'Facturada', rcepcion: 100 },
];

export default function OrdenesCompraPage() {
  const [searchTerm, setSearchTerm] = useState('');

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'Borrador': return 'neutral';
      case 'Emitida': return 'cyan';
      case 'Recepción Parcial': return 'orange';
      case 'Recepcionada': return 'navy';
      case 'Facturada': return 'green';
      default: return 'neutral';
    }
  };

  return (
    <div className="p-8 pb-24 space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <ShoppingCart className="text-blue-500" size={20} />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Órdenes de Compra</h1>
          </div>
          <p className="text-sm text-zinc-400 pl-14">
            Emisión, seguimiento y recepción de adquisiciones centralizadas.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-300 text-sm font-bold rounded-xl hover:bg-zinc-800 transition-colors">
            <Download size={16} /> Exportar Excel
          </button>
          <button className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-500 transition-colors shadow-lg shadow-blue-900/20">
            <Plus size={16} /> Nueva Orden (OC)
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="OCs Activas" value="14" icon={Clock} color="cyan" />
        <TelemetryCard label="Pendiente Recepción" value="$24.5M" icon={AlertTriangle} color="orange" />
        <TelemetryCard label="Recepcionado (Mes)" value="$82.1M" icon={CheckCircle2} color="navy" />
        <TelemetryCard label="Total Facturado" value="$145M" icon={FileText} color="navy" />
      </div>

      {/* Main Data Table */}
      <EngineeringCard title="Registro Maestro de OCs" variant="navy">
        <div className="p-4 border-b border-zinc-800 flex flex-col sm:flex-row gap-4 items-center justify-between bg-zinc-950/50">
          <div className="w-full sm:w-96">
            <InputGroup>
              <div className="pl-3 pr-2 flex items-center text-zinc-500"><Search size={16} /></div>
              <InputGroupInput 
                placeholder="Buscar por ID, proveedor o proyecto..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-sm"
              />
            </InputGroup>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm font-bold rounded-lg hover:text-white transition-colors">
              <Filter size={16} /> Estado
            </button>
            <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm font-bold rounded-lg hover:text-white transition-colors">
              <Filter size={16} /> Fecha
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-900/50 border-b border-zinc-800 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                <th className="p-4 whitespace-nowrap">ID OC</th>
                <th className="p-4 whitespace-nowrap">Fecha Emisión</th>
                <th className="p-4 whitespace-nowrap">Proveedor</th>
                <th className="p-4 whitespace-nowrap">Monto Total</th>
                <th className="p-4 whitespace-nowrap">Estado</th>
                <th className="p-4 whitespace-nowrap">Recepción</th>
                <th className="p-4 whitespace-nowrap text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50 text-sm text-zinc-300">
              {OCS_MOCK.map((oc, i) => (
                <motion.tr 
                  key={oc.id} 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-zinc-800/20 transition-colors group cursor-pointer"
                >
                  <td className="p-4 font-mono font-bold text-white">{oc.id}</td>
                  <td className="p-4 text-zinc-400 font-mono">{oc.fecha}</td>
                  <td className="p-4 font-semibold text-zinc-200">{oc.proveedor}</td>
                  <td className="p-4 font-mono text-white">
                    ${oc.total.toLocaleString('es-CL')}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={oc.estado} variant={getStatusVariant(oc.estado)} />
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${oc.rcepcion === 100 ? 'bg-green-500' : 'bg-blue-500'}`} 
                          style={{ width: `${oc.rcepcion}%` }} 
                        />
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500">{oc.rcepcion}%</span>
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <button className="text-zinc-500 group-hover:text-blue-400 transition-colors p-2 hover:bg-blue-500/10 rounded-lg">
                      <ChevronRight size={18} />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </EngineeringCard>
    </div>
  );
}
