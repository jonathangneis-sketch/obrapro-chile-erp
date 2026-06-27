"use client";

import React, { useState } from 'react';
import { FileText, Search, Filter, Plus, FileSignature, AlertCircle, CheckCircle2, DollarSign, Calendar } from 'lucide-react';
import { EngineeringCard, StatusBadge, TelemetryCard } from '@/components/kernel/BaseElements';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { motion } from 'framer-motion';

// Mock Data
const SUBCONTRATOS_MOCK = [
  { id: 'SUB-2026-01', proveedor: 'Excavaciones Robles', especialidad: 'Movimiento de Tierras', monto: 45000000, avance: 45, estado: 'Vigente', f30: 'Al Día', retencion: 2250000 },
  { id: 'SUB-2026-02', proveedor: 'Instalaciones ElecSur', especialidad: 'Eléctrico', monto: 12000000, avance: 10, estado: 'Vigente', f30: 'Pendiente', retencion: 600000 },
  { id: 'SUB-2026-03', proveedor: 'Climatización Austral', especialidad: 'Clima', monto: 8500000, avance: 0, estado: 'Firma Pendiente', f30: 'N/A', retencion: 0 },
  { id: 'SUB-2026-04', proveedor: 'Pinturas Tricolor', especialidad: 'Terminaciones', monto: 5400000, avance: 100, estado: 'Finalizado', f30: 'Al Día', retencion: 0 },
];

export default function SubcontratosPage() {
  const [searchTerm, setSearchTerm] = useState('');

  const getF30Variant = (f30: string) => {
    switch (f30) {
      case 'Al Día': return 'green';
      case 'Pendiente': return 'red';
      default: return 'neutral';
    }
  };

  const getEstadoVariant = (estado: string) => {
    switch (estado) {
      case 'Vigente': return 'navy';
      case 'Firma Pendiente': return 'orange';
      case 'Finalizado': return 'green';
      default: return 'neutral';
    }
  };

  return (
    <div className="p-8 pb-24 space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
              <FileText className="text-purple-500" size={20} />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Subcontratos</h1>
          </div>
          <p className="text-sm text-zinc-400 pl-14">
            Gestión de estados de pago (EDP), retenciones y control laboral (F30/F30-1).
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-5 py-2 bg-purple-600 text-white text-sm font-bold rounded-xl hover:bg-purple-500 transition-colors shadow-lg shadow-purple-900/20">
            <Plus size={16} /> Crear Subcontrato
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="Subcontratos Activos" value="12" icon={FileSignature} color="navy" />
        <TelemetryCard label="Monto Total Comprometido" value="$450M" icon={DollarSign} color="navy" />
        <TelemetryCard label="Alertas F30/F30-1" value="1" icon={AlertCircle} color="red" />
        <TelemetryCard label="EDPs Próximos" value="3" icon={Calendar} color="orange" />
      </div>

      {/* Main Data Table */}
      <EngineeringCard title="Registro de Contratos" variant="navy">
        <div className="p-4 border-b border-zinc-800 flex flex-col sm:flex-row gap-4 items-center justify-between bg-zinc-950/50">
          <div className="w-full sm:w-96">
            <InputGroup>
              <div className="pl-3 pr-2 flex items-center text-zinc-500"><Search size={16} /></div>
              <InputGroupInput 
                placeholder="Buscar por ID, proveedor o especialidad..." 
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
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-900/50 border-b border-zinc-800 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                <th className="p-4 whitespace-nowrap">ID Contrato</th>
                <th className="p-4 whitespace-nowrap">Proveedor</th>
                <th className="p-4 whitespace-nowrap">Especialidad</th>
                <th className="p-4 whitespace-nowrap">Monto Total</th>
                <th className="p-4 whitespace-nowrap">Avance</th>
                <th className="p-4 whitespace-nowrap">Retenciones (5%)</th>
                <th className="p-4 whitespace-nowrap">Estado Laboral (F30)</th>
                <th className="p-4 whitespace-nowrap">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50 text-sm text-zinc-300">
              {SUBCONTRATOS_MOCK.map((sub, i) => (
                <motion.tr 
                  key={sub.id} 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-zinc-800/20 transition-colors cursor-pointer"
                >
                  <td className="p-4 font-mono font-bold text-white">{sub.id}</td>
                  <td className="p-4 font-semibold text-zinc-200">{sub.proveedor}</td>
                  <td className="p-4 text-zinc-400">{sub.especialidad}</td>
                  <td className="p-4 font-mono text-white">
                    ${sub.monto.toLocaleString('es-CL')}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${sub.avance === 100 ? 'bg-green-500' : 'bg-purple-500'}`} 
                          style={{ width: `${sub.avance}%` }} 
                        />
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500">{sub.avance}%</span>
                    </div>
                  </td>
                  <td className="p-4 font-mono text-zinc-400">
                    ${sub.retencion.toLocaleString('es-CL')}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={sub.f30} variant={getF30Variant(sub.f30)} />
                  </td>
                  <td className="p-4">
                    <StatusBadge status={sub.estado} variant={getEstadoVariant(sub.estado)} />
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
