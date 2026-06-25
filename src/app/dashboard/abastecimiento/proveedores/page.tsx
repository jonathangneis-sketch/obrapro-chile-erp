"use client";

import React, { useState } from 'react';
import { Building2, Search, Filter, Plus, Star, StarHalf, Phone, Mail, MapPin } from 'lucide-react';
import { EngineeringCard, StatusBadge, TelemetryCard } from '@/components/kernel/BaseElements';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { motion } from 'framer-motion';

// Mock Data
const PROVEEDORES_MOCK = [
  { id: 'PROV-001', rut: '76.123.456-K', nombre: 'Sodimac S.A.', rubro: 'Materiales Construcción', rating: 4.5, estado: 'Activo', region: 'RM' },
  { id: 'PROV-002', rut: '96.987.654-3', nombre: 'Hormigones Cruz', rubro: 'Hormigón', rating: 4.8, estado: 'Activo', region: 'V' },
  { id: 'PROV-003', rut: '77.555.222-1', nombre: 'Gerdau AZA', rubro: 'Fierro y Acero', rating: 4.2, estado: 'Activo', region: 'RM' },
  { id: 'PROV-004', rut: '76.888.999-0', nombre: 'Pinturas Tricolor', rubro: 'Terminaciones', rating: 3.5, estado: 'Observado', region: 'VIII' },
  { id: 'PROV-005', rut: '75.111.333-2', nombre: 'Constructora Fallida', rubro: 'General', rating: 1.2, estado: 'Bloqueado', region: 'RM' },
];

export default function ProveedoresPage() {
  const [searchTerm, setSearchTerm] = useState('');

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (rating >= i) stars.push(<Star key={i} size={14} className="text-yellow-500 fill-yellow-500" />);
      else if (rating >= i - 0.5) stars.push(<StarHalf key={i} size={14} className="text-yellow-500 fill-yellow-500" />);
      else stars.push(<Star key={i} size={14} className="text-zinc-600" />);
    }
    return <div className="flex gap-0.5">{stars}</div>;
  };

  const getEstadoVariant = (estado: string) => {
    switch (estado) {
      case 'Activo': return 'green';
      case 'Observado': return 'orange';
      case 'Bloqueado': return 'red';
      default: return 'neutral';
    }
  };

  return (
    <div className="p-8 pb-24 space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Building2 className="text-emerald-500" size={20} />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Proveedores</h1>
          </div>
          <p className="text-sm text-zinc-400 pl-14">
            Gestión centralizada de proveedores, contratos y evaluación de desempeño.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-500 transition-colors shadow-lg shadow-emerald-900/20">
            <Plus size={16} /> Nuevo Proveedor
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="Proveedores Activos" value="84" icon={Building2} color="cyan" />
        <TelemetryCard label="Promedio Desempeño" value="4.2" icon={Star} color="orange" />
      </div>

      {/* Main Data Table */}
      <EngineeringCard title="Directorio de Proveedores" variant="cyan">
        <div className="p-4 border-b border-zinc-800 flex flex-col sm:flex-row gap-4 items-center justify-between bg-zinc-950/50">
          <div className="w-full sm:w-96">
            <InputGroup>
              <div className="pl-3 pr-2 flex items-center text-zinc-500"><Search size={16} /></div>
              <InputGroupInput 
                placeholder="Buscar por RUT, Razón Social o Rubro..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-sm"
              />
            </InputGroup>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm font-bold rounded-lg hover:text-white transition-colors">
              <Filter size={16} /> Rubro
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-900/50 border-b border-zinc-800 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                <th className="p-4 whitespace-nowrap">RUT</th>
                <th className="p-4 whitespace-nowrap">Razón Social</th>
                <th className="p-4 whitespace-nowrap">Rubro Principal</th>
                <th className="p-4 whitespace-nowrap">Región</th>
                <th className="p-4 whitespace-nowrap">Evaluación</th>
                <th className="p-4 whitespace-nowrap">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50 text-sm text-zinc-300">
              {PROVEEDORES_MOCK.map((prov, i) => (
                <motion.tr 
                  key={prov.id} 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="hover:bg-zinc-800/20 transition-colors cursor-pointer"
                >
                  <td className="p-4 font-mono font-bold text-zinc-500">{prov.rut}</td>
                  <td className="p-4 font-semibold text-white flex items-center gap-2">
                    {prov.nombre}
                  </td>
                  <td className="p-4 text-zinc-400">{prov.rubro}</td>
                  <td className="p-4 text-zinc-500 flex items-center gap-1">
                    <MapPin size={14} /> {prov.region}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      {renderStars(prov.rating)}
                      <span className="text-[10px] font-mono text-zinc-500">{prov.rating.toFixed(1)}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <StatusBadge status={prov.estado} variant={getEstadoVariant(prov.estado)} />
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
