"use client";

import React, { useState, useTransition } from "react";
import { X, Calculator, ShieldCheck, DollarSign, Activity, FileText, AlertTriangle } from "lucide-react";
import { simularLiquidacion } from "@/app/actions/rrhh";

interface ExpedienteDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  trabajador: any;
}

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

export default function ExpedienteDrawer({ isOpen, onClose, trabajador }: ExpedienteDrawerProps) {
  const [isPending, startTransition] = useTransition();
  const [liquidacion, setLiquidacion] = useState<any>(null);

  if (!isOpen || !trabajador) return null;

  const handleSimular = () => {
    startTransition(async () => {
      const res = await simularLiquidacion(trabajador.id);
      if (res.success) {
        setLiquidacion(res.data?.liquidacion);
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      
      {/* Drawer */}
      <div className="relative w-full max-w-xl bg-white dark:bg-[#0A0A0A] h-full shadow-2xl flex flex-col border-l border-zinc-200 dark:border-zinc-800 animate-in slide-in-from-right duration-300">
        
        {/* Header */}
        <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex items-start justify-between bg-zinc-50 dark:bg-zinc-900/50">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold px-2 py-0.5 bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded uppercase tracking-wider">
                Expediente Digital
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${trabajador.status === 'Activo' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {trabajador.status}
              </span>
            </div>
            <h2 className="text-2xl font-black text-zinc-900 dark:text-white">{trabajador.name}</h2>
            <p className="text-sm text-zinc-500 font-mono mt-0.5">{trabajador.rut} • {trabajador.role}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-full transition-colors text-zinc-500">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          
          {/* Info Contrato */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <p className="text-xs font-bold text-zinc-500 uppercase mb-1">Obra Asignada</p>
              <p className="font-semibold text-zinc-900 dark:text-white text-sm">{trabajador.site}</p>
            </div>
            <div className="bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <p className="text-xs font-bold text-zinc-500 uppercase mb-1">Tipo Contrato</p>
              <p className="font-semibold text-zinc-900 dark:text-white text-sm">{trabajador.contract}</p>
            </div>
          </div>

          {/* Liquidación Simulador */}
          <div className="border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between">
              <h3 className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <Calculator className="text-blue-500" size={18} /> Simulador de Liquidación
              </h3>
              <button 
                onClick={handleSimular}
                disabled={isPending}
                className="text-xs font-bold bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 px-3 py-1.5 rounded-lg hover:scale-105 transition-transform disabled:opacity-50"
              >
                {isPending ? "Calculando..." : "Ejecutar Motor MOP"}
              </button>
            </div>

            {liquidacion ? (
              <div className="p-5 bg-zinc-50/50 dark:bg-zinc-900/20 space-y-6">
                
                {/* Haberes */}
                <div>
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <DollarSign size={14} className="text-emerald-500"/> Haberes Imponibles
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-zinc-600 dark:text-zinc-400">Sueldo Base (Días Asistidos)</span>
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-200">{fmt(liquidacion.haberes.sueldoBaseProporcional)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-600 dark:text-zinc-400">Horas Extras (Factor 42h)</span>
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-200">{fmt(liquidacion.haberes.totalHorasExtras)}</span>
                    </div>
                    <div className="flex justify-between text-blue-600 dark:text-blue-400 font-medium bg-blue-50 dark:bg-blue-900/10 p-1 rounded">
                      <span>Tratos Terreno (Avance Obra)</span>
                      <span className="font-mono">{fmt(liquidacion.haberes.tratosTerreno)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-600 dark:text-zinc-400">Gratificación (Art 50. Tope)</span>
                      <span className="font-mono font-medium text-zinc-900 dark:text-zinc-200">{fmt(liquidacion.haberes.gratificacion)}</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 font-bold">
                    <span className="text-zinc-800 dark:text-white">Total Imponible</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmt(liquidacion.haberes.totalImponible)}</span>
                  </div>
                </div>

                {/* Descuentos Legales */}
                <div>
                  <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <ShieldCheck size={14} className="text-rose-500"/> Descuentos Legales (Previred)
                  </h4>
                  <div className="space-y-2 text-sm text-rose-600/80 dark:text-rose-400/80">
                    <div className="flex justify-between">
                      <span>AFP (Capitalización + Comisión)</span>
                      <span className="font-mono">-{fmt(liquidacion.descuentos.dsctoAfp)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Salud (Fonasa/Isapre)</span>
                      <span className="font-mono">-{fmt(liquidacion.descuentos.dsctoSalud)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Seguro Cesantía (0.6% Indef)</span>
                      <span className="font-mono">-{fmt(liquidacion.descuentos.dsctoAfc)}</span>
                    </div>
                    {liquidacion.descuentos.dsctoTrabajoPesado > 0 && (
                      <div className="flex justify-between bg-rose-50 dark:bg-rose-900/10 p-1 rounded font-medium">
                         <span>Trabajo Pesado (Ley 19.404)</span>
                         <span className="font-mono">-{fmt(liquidacion.descuentos.dsctoTrabajoPesado)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 font-bold text-rose-600 dark:text-rose-500">
                    <span>Total Leyes Sociales</span>
                    <span className="font-mono">-{fmt(liquidacion.descuentos.totalDescuentosLegales)}</span>
                  </div>
                </div>

                {/* Impuestos */}
                <div className="bg-amber-50 dark:bg-amber-900/10 p-4 rounded-xl border border-amber-200 dark:border-amber-900/50">
                  <div className="flex justify-between items-center text-sm mb-1 text-amber-800 dark:text-amber-500">
                    <span className="font-bold flex items-center gap-1"><AlertTriangle size={14}/> Base Tributable SII</span>
                    <span className="font-mono font-medium">{fmt(liquidacion.baseTributable)}</span>
                  </div>
                  <div className="flex justify-between items-center font-bold text-amber-900 dark:text-amber-400">
                    <span>Impuesto Único Retenido</span>
                    <span className="font-mono text-lg">-{fmt(liquidacion.descuentos.impuestoUnico)}</span>
                  </div>
                </div>

                {/* Alcance Líquido */}
                <div className="bg-zinc-900 dark:bg-white text-white dark:text-black p-5 rounded-2xl shadow-inner flex justify-between items-end">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-1">Alcance Líquido Pagar</p>
                    <p className="text-sm opacity-90 flex items-center gap-1"><Activity size={14}/> Transferencia Nómina</p>
                  </div>
                  <div className="text-3xl font-black font-mono tracking-tight">
                    {fmt(liquidacion.liquidoAPagar)}
                  </div>
                </div>

              </div>
            ) : (
              <div className="p-12 text-center text-zinc-500 flex flex-col items-center">
                <FileText size={40} className="mb-4 text-zinc-300 dark:text-zinc-700 opacity-50" />
                <p className="text-sm font-medium">No se ha simulado el mes en curso.</p>
                <p className="text-xs mt-1">Presiona &quot;Ejecutar Motor&quot; para cruzar tratos de obra, asistencia y topes impositivos.</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
