import React from "react";
import Link from "next/link";
import { Plus, Database, Box, Hammer, Truck, Activity, LayoutGrid } from "lucide-react";
import { getResourcesAction, getApusAction } from "@/lib/actions/apu";
import { Resource, APU } from "@/types/apu";

export const dynamic = "force-dynamic";

export default async function APUMaestroPage() {
  const [resRecursos, resApus] = await Promise.all([
    getResourcesAction(),
    getApusAction()
  ]);

  const recursos: Resource[] = resRecursos.success && resRecursos.data ? resRecursos.data : [];
  const apus: APU[] = resApus.success && resApus.data ? resApus.data : [];

  const formatMoney = (amount: number) => 
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(amount);

  const stats = {
    materiales: recursos.filter(r => r.categoria === "MATERIAL").length,
    manoObra: recursos.filter(r => r.categoria === "MANO_OBRA").length,
    equipos: recursos.filter(r => r.categoria === "EQUIPO").length,
    apusActivos: apus.length
  };

  return (
    <div className="flex flex-col gap-8 p-6 md:p-8 min-h-[100dvh] bg-zinc-50 dark:bg-[#050505]">
      
      {/* Header Compacto */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 max-w-[1400px] mx-auto w-full">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.05] mb-4">
            <Database size={12} className="text-blue-500" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">Ingeniería & Costos</p>
          </div>
          <h1 className="text-3xl font-black text-zinc-900 dark:text-white m-0 tracking-tight">
            Maestro de <span className="text-blue-500 font-serif italic font-normal">APUs</span>
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium mt-2 max-w-xl">
            Catálogo centralizado de recursos (Materiales, Mano de Obra, Equipos) y Análisis de Precios Unitarios.
          </p>
        </div>

        <div className="flex gap-3">
          {/* BOTÓN SEEDER DE PRUEBAS */}
          {recursos.length === 0 && (
            <form action={async () => {
              "use server";
              const { seedRecursosBaseAction } = await import("@/lib/actions/apu");
              await seedRecursosBaseAction();
            }}>
              <button 
                type="submit"
                className="flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold px-4 py-2.5 rounded-xl transition-all text-sm whitespace-nowrap"
              >
                <Database size={16} /> INYECTAR DATOS BASE
              </button>
            </form>
          )}

          <Link 
            href="/dashboard/apu/recursos/nuevo"
            className="flex items-center justify-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold px-4 py-2.5 rounded-xl transition-all text-sm whitespace-nowrap"
          >
            <Plus size={16} /> NUEVO RECURSO
          </Link>
          <Link 
            href="/dashboard/apu/nuevo"
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-blue-500/20 text-sm whitespace-nowrap"
          >
            <Plus size={16} /> CREAR APU
          </Link>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* KPI Cards */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-500/10 text-orange-600 flex items-center justify-center">
            <Box size={24} />
          </div>
          <div>
            <p className="text-2xl font-black text-zinc-900 dark:text-white">{stats.materiales}</p>
            <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Materiales</p>
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
            <Hammer size={24} />
          </div>
          <div>
            <p className="text-2xl font-black text-zinc-900 dark:text-white">{stats.manoObra}</p>
            <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Mano de Obra</p>
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-yellow-500/10 text-yellow-600 flex items-center justify-center">
            <Truck size={24} />
          </div>
          <div>
            <p className="text-2xl font-black text-zinc-900 dark:text-white">{stats.equipos}</p>
            <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Equipos/Maq.</p>
          </div>
        </div>
        <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-900/30 rounded-2xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <LayoutGrid size={24} />
          </div>
          <div>
            <p className="text-2xl font-black text-blue-700 dark:text-blue-400">{stats.apusActivos}</p>
            <p className="text-[11px] font-bold text-blue-600/70 dark:text-blue-500/70 uppercase tracking-wider">APUs Ensamblados</p>
          </div>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 xl:grid-cols-2 gap-8">
        
        {/* Catálogo de Recursos (Base) */}
        <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center bg-zinc-50 dark:bg-zinc-950/50">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Database size={16} className="text-zinc-400" /> Catálogo de Recursos Base
            </h2>
          </div>
          <div className="flex-1 overflow-auto max-h-[600px]">
            {recursos.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">
                <Box size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">No hay materiales ni mano de obra registrados.</p>
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-zinc-500 bg-white dark:bg-zinc-900 sticky top-0">
                  <tr>
                    <th className="px-5 py-3 font-medium">Cód.</th>
                    <th className="px-5 py-3 font-medium">Descripción</th>
                    <th className="px-5 py-3 font-medium text-center">Unidad</th>
                    <th className="px-5 py-3 font-medium text-right">Precio Base</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {recursos.map(r => (
                    <tr key={r.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                      <td className="px-5 py-3 font-mono text-xs text-zinc-500">{r.codigo}</td>
                      <td className="px-5 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                        {r.descripcion}
                        <span className="block text-[10px] text-zinc-400 uppercase mt-0.5">{r.categoria}</span>
                      </td>
                      <td className="px-5 py-3 text-center text-zinc-500">{r.unidad}</td>
                      <td className="px-5 py-3 text-right font-mono font-medium text-blue-600 dark:text-blue-400">
                        {formatMoney(r.precioBase)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Listado de APUs (Ensamblados) */}
        <div className="bg-white dark:bg-zinc-900/80 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex justify-between items-center bg-blue-50 dark:bg-blue-950/20">
            <h2 className="text-sm font-bold flex items-center gap-2 text-blue-800 dark:text-blue-300">
              <LayoutGrid size={16} className="text-blue-500" /> APUs (Análisis de Precios Unitarios)
            </h2>
          </div>
          <div className="flex-1 overflow-auto max-h-[600px]">
            {apus.length === 0 ? (
              <div className="p-12 text-center text-zinc-500">
                <Activity size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">No has ensamblado ninguna partida aún.</p>
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-zinc-500 bg-white dark:bg-zinc-900 sticky top-0">
                  <tr>
                    <th className="px-5 py-3 font-medium">Partida</th>
                    <th className="px-5 py-3 font-medium text-center">Unidad</th>
                    <th className="px-5 py-3 font-medium text-center">Rend.</th>
                    <th className="px-5 py-3 font-medium text-right">Costo Directo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {apus.map(a => (
                    <tr key={a.id} className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10 cursor-pointer">
                      <td className="px-5 py-3">
                        <p className="font-bold text-zinc-900 dark:text-zinc-100">{a.descripcion}</p>
                        <p className="text-[10px] text-zinc-500 font-mono mt-0.5">{a.codigo}</p>
                      </td>
                      <td className="px-5 py-3 text-center text-zinc-500">{a.unidad}</td>
                      <td className="px-5 py-3 text-center text-zinc-500 text-xs">
                        {a.rendimientoDiario} {a.unidadRendimiento}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {formatMoney(a.costoDirecto)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
