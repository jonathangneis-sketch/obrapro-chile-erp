"use client";

import React, { useState } from 'react';
import { Package, Search, Filter, Plus, AlertTriangle, Box, ArrowDownToLine, ArrowUpFromLine, Download } from 'lucide-react';
import { EngineeringCard, StatusBadge, TelemetryCard } from '@/components/kernel/BaseElements';
import { InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { motion } from 'framer-motion';

// Mock Data
const INVENTARIO_MOCK = [
  { id: 'MAT-001', nombre: 'Cemento Polpaico Especial 25kg', familia: 'Obra Gruesa', unidad: 'Saco', stock: 1200, minimo: 500 },
  { id: 'MAT-002', nombre: 'Hormigón H30 90/20/06', familia: 'Hormigones', unidad: 'm3', stock: 45, minimo: 50 },
  { id: 'MAT-003', nombre: 'Acero A630S 12mm', familia: 'Fierro', unidad: 'kg', stock: 8500, minimo: 4000 },
  { id: 'MAT-004', nombre: 'Pino Bruto 2x2"', familia: 'Maderas', unidad: 'c/u', stock: 150, minimo: 300 },
  { id: 'MAT-005', nombre: 'Clavo Corriente 3"', familia: 'Ferretería', unidad: 'kg', stock: 80, minimo: 100 },
  { id: 'MAT-006', nombre: 'Alambre Cocido #18', familia: 'Ferretería', unidad: 'kg', stock: 450, minimo: 200 },
];

export default function BodegaCentralPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [tab, setTab] = useState<'inventario' | 'ingresos' | 'egresos'>('inventario');

  const getStockStatus = (stock: number, minimo: number) => {
    if (stock <= 0) return { label: 'Sin Stock', variant: 'red' as const };
    if (stock <= minimo) return { label: 'Bajo Mínimo', variant: 'orange' as const };
    return { label: 'Stock Óptimo', variant: 'green' as const };
  };

  const bajoStockCount = INVENTARIO_MOCK.filter(i => i.stock <= i.minimo).length;

  return (
    <div className="p-8 pb-24 space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
              <Package className="text-orange-500" size={20} />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Bodega Central</h1>
          </div>
          <p className="text-sm text-zinc-400 pl-14">
            Inventario en tiempo real, ingresos con Guía de Despacho y egresos de consumo.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-300 text-sm font-bold rounded-xl hover:bg-zinc-800 transition-colors">
            <Download size={16} /> Kardex
          </button>
          <button className="flex items-center gap-2 px-5 py-2 bg-orange-600 text-white text-sm font-bold rounded-xl hover:bg-orange-500 transition-colors shadow-lg shadow-orange-900/20">
            <Plus size={16} /> Registrar Movimiento
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="Total Ítems" value={INVENTARIO_MOCK.length.toString()} icon={Box} color="navy" />
        <TelemetryCard label="Alertas de Quiebre" value={bajoStockCount.toString()} icon={AlertTriangle} color="red" />
        <TelemetryCard label="Ingresos (Hoy)" value="4" icon={ArrowDownToLine} color="cyan" />
        <TelemetryCard label="Vales Consumo (Hoy)" value="12" icon={ArrowUpFromLine} color="orange" />
      </div>

      <div className="flex items-center gap-2 border-b border-zinc-800 pb-px">
        <button 
          onClick={() => setTab('inventario')}
          className={`px-6 py-3 text-sm font-bold border-b-2 transition-colors ${tab === 'inventario' ? 'border-orange-500 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
        >
          Inventario Actual
        </button>
        <button 
          onClick={() => setTab('ingresos')}
          className={`px-6 py-3 text-sm font-bold border-b-2 transition-colors ${tab === 'ingresos' ? 'border-orange-500 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
        >
          Historial Ingresos
        </button>
        <button 
          onClick={() => setTab('egresos')}
          className={`px-6 py-3 text-sm font-bold border-b-2 transition-colors ${tab === 'egresos' ? 'border-orange-500 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
        >
          Vales de Consumo
        </button>
      </div>

      {/* Main Data Table */}
      {tab === 'inventario' && (
        <EngineeringCard title="Catálogo de Materiales" variant="orange">
          <div className="p-4 border-b border-zinc-800 flex flex-col sm:flex-row gap-4 items-center justify-between bg-zinc-950/50">
            <div className="w-full sm:w-96">
              <InputGroup>
                <div className="pl-3 pr-2 flex items-center text-zinc-500"><Search size={16} /></div>
                <InputGroupInput 
                  placeholder="Buscar material o SKU..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-sm"
                />
              </InputGroup>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <button className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm font-bold rounded-lg hover:text-white transition-colors">
                <Filter size={16} /> Familia
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-900/50 border-b border-zinc-800 text-[10px] uppercase tracking-widest text-zinc-500 font-bold">
                  <th className="p-4 whitespace-nowrap">Código</th>
                  <th className="p-4 whitespace-nowrap">Descripción</th>
                  <th className="p-4 whitespace-nowrap">Familia</th>
                  <th className="p-4 whitespace-nowrap">Unidad</th>
                  <th className="p-4 whitespace-nowrap text-right">Stock Actual</th>
                  <th className="p-4 whitespace-nowrap text-right">Mínimo</th>
                  <th className="p-4 whitespace-nowrap">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50 text-sm text-zinc-300">
                {INVENTARIO_MOCK.map((item, i) => {
                  const status = getStockStatus(item.stock, item.minimo);
                  return (
                    <motion.tr 
                      key={item.id} 
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="hover:bg-zinc-800/20 transition-colors cursor-pointer"
                    >
                      <td className="p-4 font-mono font-bold text-zinc-500">{item.id}</td>
                      <td className="p-4 font-semibold text-white">{item.nombre}</td>
                      <td className="p-4 text-zinc-400">{item.familia}</td>
                      <td className="p-4 text-zinc-500">{item.unidad}</td>
                      <td className={`p-4 text-right font-mono font-bold ${item.stock <= item.minimo ? 'text-orange-400' : 'text-white'}`}>
                        {item.stock.toLocaleString('es-CL')}
                      </td>
                      <td className="p-4 text-right text-zinc-500 font-mono">
                        {item.minimo.toLocaleString('es-CL')}
                      </td>
                      <td className="p-4">
                        <StatusBadge status={status.label} variant={status.variant} />
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </EngineeringCard>
      )}

      {tab !== 'inventario' && (
        <div className="p-12 text-center border border-dashed border-zinc-800 rounded-2xl bg-zinc-950">
          <AlertTriangle className="mx-auto text-zinc-600 mb-4" size={32} />
          <h3 className="text-zinc-300 font-bold">Vista en construcción</h3>
          <p className="text-zinc-500 text-sm mt-2">La tabla de historial estará disponible pronto.</p>
        </div>
      )}
    </div>
  );
}
