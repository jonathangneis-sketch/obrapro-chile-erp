"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Users, Briefcase, CheckCircle2, Plus, Target, FileText, ArrowRight } from "lucide-react";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { PropuestaComercial } from "@/lib/domain/crm/models";

export default function ComercialHubPage() {
  const [propuestas, setPropuestas] = useState<PropuestaComercial[]>([]);

  useEffect(() => {
    CRMRepository.getAllPropuestas().then(setPropuestas).catch(console.error);
  }, []);

  const aprobadas = propuestas.filter(p => p.estado === "APROBADA");
  const enviadas = propuestas.filter(p => p.estado === "ENVIADA");
  
  const dineroAprobado = aprobadas.reduce((acc, p) => acc + (p.precioVenta || 0), 0);
  const dineroPipeline = enviadas.reduce((acc, p) => acc + (p.precioVenta || 0), 0);

  const formatMoney = (amount: number) => 
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);

  const formatearFecha = (iso: string) => {
    return new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getEstadoBadge = (estado: string) => {
    switch(estado) {
      case "APROBADA": return <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">APROBADA</span>;
      case "ENVIADA": return <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">ENVIADA (PENDIENTE)</span>;
      case "RECHAZADA": return <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">RECHAZADA</span>;
      default: return <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20">EN BORRADOR</span>;
    }
  };

  return (
    <div className="flex flex-col gap-8 p-6 md:p-12 min-h-[100dvh] relative overflow-hidden bg-zinc-50 dark:bg-[#050505]">
      
      {/* Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1000px] h-[500px] opacity-20 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-purple-500/20 via-transparent to-transparent blur-3xl rounded-full" />
      </div>

      <div className="max-w-[1400px] mx-auto w-full relative z-10 space-y-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Centro de Operaciones
              </p>
            </div>
            
            <h1 className="text-4xl md:text-5xl font-black text-zinc-900 dark:text-white m-0 tracking-tighter">
              Cotizador <span className="text-purple-500 font-serif italic font-normal">Inteligente</span>
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-4 max-w-xl leading-relaxed font-medium">
              Motor de propuestas comerciales para clientes privados. Crea cotizaciones en minutos utilizando APUs e Inteligencia Artificial.
            </p>
          </div>

          <Link 
            href="/dashboard/crm/nueva"
            className="flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold px-6 py-3.5 rounded-xl transition-all shadow-lg shadow-purple-500/20 whitespace-nowrap"
          >
            <Plus size={18} />
            NUEVA COTIZACIÓN CON IA
          </Link>
        </div>

        {/* KPIs Reales */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-zinc-900/50 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <h3 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Total Propuestas</h3>
            <p className="text-3xl font-black text-zinc-900 dark:text-white">{propuestas.length}</p>
          </div>
          
          <div className="bg-white dark:bg-zinc-900/50 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <h3 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Pipeline Activo
            </h3>
            <p className="text-3xl font-black text-zinc-900 dark:text-white">{formatMoney(dineroPipeline)}</p>
            <p className="text-xs text-zinc-500 mt-1">{enviadas.length} en negociación</p>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/20 p-6 rounded-2xl border border-emerald-200 dark:border-emerald-900/30 shadow-sm relative overflow-hidden">
            <div className="absolute right-0 top-0 opacity-10 translate-x-4 -translate-y-4">
              <CheckCircle2 size={100} />
            </div>
            <h3 className="text-[11px] font-bold text-emerald-600 dark:text-emerald-500 uppercase tracking-wider mb-2">Negocios Ganados</h3>
            <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400">{formatMoney(dineroAprobado)}</p>
            <p className="text-xs text-emerald-600/70 dark:text-emerald-500/70 mt-1">{aprobadas.length} obras aprobadas</p>
          </div>
        </div>

        {/* Historial de Propuestas */}
        <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <FileText size={16} className="text-zinc-400" /> Historial de Cotizaciones
            </h2>
          </div>
          
          {propuestas.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center">
              <Target size={48} className="text-zinc-200 dark:text-zinc-800 mb-4" />
              <p className="text-zinc-500 font-medium mb-2">Aún no hay propuestas comerciales</p>
              <p className="text-xs text-zinc-400 mb-6">Empieza a enviar cotizaciones a tus clientes privados de forma inteligente.</p>
              <Link href="/dashboard/crm/nueva" className="text-xs font-bold text-purple-500 hover:text-purple-600 underline underline-offset-4">Crear mi primera cotización</Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-zinc-500 bg-zinc-50 dark:bg-zinc-950/50">
                  <tr>
                    <th className="px-6 py-4 font-medium">Cliente</th>
                    <th className="px-6 py-4 font-medium">Descripción</th>
                    <th className="px-6 py-4 font-medium text-right">Monto Venta</th>
                    <th className="px-6 py-4 font-medium text-center">Estado</th>
                    <th className="px-6 py-4 font-medium">Fecha</th>
                    <th className="px-6 py-4 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {propuestas.map(p => (
                    <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors group">
                      <td className="px-6 py-4">
                        <p className="font-bold text-zinc-900 dark:text-zinc-100">{p.cliente.nombre}</p>
                        <p className="text-xs text-zinc-500">{p.cliente.contacto}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="line-clamp-2 max-w-xs text-xs text-zinc-600 dark:text-zinc-400">{p.descripcion}</p>
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-medium">
                        {formatMoney(p.precioVenta)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {getEstadoBadge(p.estado)}
                      </td>
                      <td className="px-6 py-4 text-xs text-zinc-500">
                        {formatearFecha(p.creadoEn)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button className="text-purple-500 opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg">
                          <ArrowRight size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
