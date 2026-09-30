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
      <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_40%,transparent)] backdrop-blur-sm" onClick={onClose} />
      
      {/* Drawer */}
      <div className="relative w-full max-w-xl bg-[var(--bg-surface)] h-full shadow-2xl flex flex-col border-l border-[var(--border-subtle)] animate-in slide-in-from-right duration-300">
        
        {/* Header */}
        <div className="p-6 border-b border-[var(--border-subtle)] flex items-start justify-between bg-[var(--bg-elevated)]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold px-2 py-0.5 bg-[var(--border-subtle)] text-[var(--text-secondary)] rounded uppercase tracking-wider">
                Expediente Digital
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${trabajador.status === 'Activo' ? 'bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)]' : 'bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)]'}`}>
                {trabajador.status}
              </span>
            </div>
            <h2 className="text-2xl font-black text-[var(--text-primary)]">{trabajador.name}</h2>
            <p className="text-sm text-[var(--text-muted)] font-mono mt-0.5">{trabajador.rut} • {trabajador.role}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-[var(--border-subtle)] rounded-full transition-colors text-[var(--text-muted)]">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          
          {/* Info Contrato */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Obra Asignada</p>
              <p className="font-semibold text-[var(--text-primary)] text-sm">{trabajador.site}</p>
            </div>
            <div className="bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-subtle)]">
              <p className="text-xs font-bold text-[var(--text-muted)] uppercase mb-1">Tipo Contrato</p>
              <p className="font-semibold text-[var(--text-primary)] text-sm">{trabajador.contract}</p>
            </div>
          </div>

          {/* Liquidación Simulador */}
          <div className="border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between">
              <h3 className="font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Calculator className="text-[var(--status-info)]" size={18} /> Simulador de Liquidación
              </h3>
              <button 
                onClick={handleSimular}
                disabled={isPending}
                className="text-xs font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] px-3 py-1.5 rounded-lg hover:scale-105 transition-transform disabled:opacity-50"
              >
                {isPending ? "Calculando..." : "Ejecutar Motor MOP"}
              </button>
            </div>

            {liquidacion ? (
              <div className="p-5 bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)] space-y-6">
                
                {/* Haberes */}
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-3 flex items-center gap-2">
                    <DollarSign size={14} className="text-[var(--status-success)]"/> Haberes Imponibles
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Sueldo Base (Días Asistidos)</span>
                      <span className="font-mono font-medium text-[var(--text-primary)]">{fmt(liquidacion.haberes.sueldoBaseProporcional)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Horas Extras (Factor 42h)</span>
                      <span className="font-mono font-medium text-[var(--text-primary)]">{fmt(liquidacion.haberes.totalHorasExtras)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--status-info)] font-medium bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] p-1 rounded">
                      <span>Tratos Terreno (Avance Obra)</span>
                      <span className="font-mono">{fmt(liquidacion.haberes.tratosTerreno)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Gratificación (Art 50. Tope)</span>
                      <span className="font-mono font-medium text-[var(--text-primary)]">{fmt(liquidacion.haberes.gratificacion)}</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-[var(--border-subtle)] font-bold">
                    <span className="text-[var(--text-primary)]">Total Imponible</span>
                    <span className="font-mono text-[var(--status-success)]">{fmt(liquidacion.haberes.totalImponible)}</span>
                  </div>
                </div>

                {/* Descuentos Legales */}
                <div>
                  <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-3 flex items-center gap-2">
                    <ShieldCheck size={14} className="text-[var(--status-error)]"/> Descuentos Legales (Previred)
                  </h4>
                  <div className="space-y-2 text-sm text-[color-mix(in_srgb,var(--status-error)_80%,transparent)]">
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
                      <div className="flex justify-between bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] p-1 rounded font-medium">
                         <span>Trabajo Pesado (Ley 19.404)</span>
                         <span className="font-mono">-{fmt(liquidacion.descuentos.dsctoTrabajoPesado)}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between items-center mt-3 pt-3 border-t border-[var(--border-subtle)] font-bold text-[var(--status-error)]">
                    <span>Total Leyes Sociales</span>
                    <span className="font-mono">-{fmt(liquidacion.descuentos.totalDescuentosLegales)}</span>
                  </div>
                </div>

                {/* Impuestos */}
                <div className="bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]">
                  <div className="flex justify-between items-center text-sm mb-1 text-[var(--status-warning)]">
                    <span className="font-bold flex items-center gap-1"><AlertTriangle size={14}/> Base Tributable SII</span>
                    <span className="font-mono font-medium">{fmt(liquidacion.baseTributable)}</span>
                  </div>
                  <div className="flex justify-between items-center font-bold text-[var(--status-warning)]">
                    <span>Impuesto Único Retenido</span>
                    <span className="font-mono text-lg">-{fmt(liquidacion.descuentos.impuestoUnico)}</span>
                  </div>
                </div>

                {/* Alcance Líquido */}
                <div className="bg-[var(--text-primary)] text-[var(--bg-surface)] p-5 rounded-2xl shadow-inner flex justify-between items-end">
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
              <div className="p-12 text-center text-[var(--text-muted)] flex flex-col items-center">
                <FileText size={40} className="mb-4 text-[var(--text-muted)] opacity-50" />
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
