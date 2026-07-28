"use client";
import { toast } from "sonner";

import { useState, useEffect, useCallback } from "react";
import { APU } from "@/types/apu";
import { Plus, Search, GitMerge, AlertTriangle, TrendingDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { APURepository } from "@/lib/repositories/APURepository";

import { motion } from "framer-motion";

export default function APUsListPage() {
  const [apus, setApus] = useState<APU[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const { user, sesion } = useAuth();

  const fetchApus = useCallback(async () => {
    try {
      if (!sesion?.organizationId) return;
      const repo = new APURepository();
      const data = await repo.listByOrganization(sesion.organizationId);
      setApus(data);
    } catch (error) {
      console.error("Error fetching APUs:", error);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setLoading(false);
    }
  }, [sesion]);

  useEffect(() => {
    fetchApus();
  }, [fetchApus]);

  const filteredApus = apus.filter(
    (a) =>
      a.descripcion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.codigo.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleCreate = async () => {
    if (!sesion?.organizationId || !user) return;
    try {
      const idToken = await user.getIdToken();
      const response = await fetch("/api/apus", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({}),
      });
      
      if (!response.ok) {
        throw new Error("Error en el servidor");
      }
      
      const newApu = await response.json();
      router.push(`/dashboard/apus/${newApu.id}`);
    } catch (error) {
      console.error("Error al crear la partida:", error);
      toast.error("Ocurrió un error en la operación.");
      alert("Error al crear la partida. Verifica tus permisos.");
    }
  };

  // KPIs
  const totalCostoDirecto = apus.reduce((acc, a) => acc + (a.costoDirecto || 0), 0);
  const totalPartidas = apus.length;
  const avgCosto = totalPartidas > 0 ? totalCostoDirecto / totalPartidas : 0;

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] font-inter selection:bg-[var(--accent)]/30">
      <header className="sticky top-0 z-40 bg-[var(--bg-base)]/80 backdrop-blur-md border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 shadow-inner">
              <GitMerge size={16} strokeWidth={2.5} />
            </div>
            <h1 className="text-[14px] font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2 uppercase">
              Catálogo Maestro APUs
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={handleCreate}
              className="flex items-center gap-2 bg-[var(--accent)] hover:bg-orange-600 text-white px-5 py-2 rounded-full text-[12px] font-bold transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5"
            >
              <Plus size={14} strokeWidth={2.5} />
              Nueva Partida
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        
        {/* KPIs Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--primary)]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.15em] mb-2">Total Partidas Maestras</p>
            <p className="text-3xl font-black text-[var(--text-primary)] tracking-tighter">
              {loading ? "..." : totalPartidas}
            </p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.15em] mb-2">Costo Directo Promedio</p>
            <p className="text-3xl font-black text-[var(--text-primary)] tracking-tighter">
              {loading ? "..." : `$${avgCosto.toLocaleString("es-CL", { maximumFractionDigits: 0 })}`}
            </p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group flex flex-col justify-center">
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Buscar por código o descripción..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-3 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 transition-all bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)] shadow-inner"
              />
            </div>
          </motion.div>
        </div>

        {/* ── Moonshot AI-First: Motor Predictivo de Quiebre de Margen & Control Bodega ── */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="p-6 rounded-3xl bg-gradient-to-r from-blue-900/40 via-indigo-900/30 to-purple-900/40 border border-blue-500/30 shadow-xl relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/30 shadow-inner">
                <TrendingDown size={24} strokeWidth={2.5} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest bg-blue-500 text-black px-2 py-0.5 rounded font-mono shadow-sm">
                    MOONSHOT AI-FIRST
                  </span>
                  <span className="text-xs font-bold text-blue-400 font-mono flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                    MOTOR PREDICTIVO DE RENTABILIDAD
                  </span>
                </div>
                <h3 className="text-base font-bold text-white mb-1 font-sora">
                  Alerta Temprana: Descuadre Bodega vs APU en Obra Gruesa
                </h3>
                <p className="text-xs text-blue-100/80 leading-relaxed max-w-3xl">
                  La IA detectó una desviación del <strong className="text-amber-300 font-mono">+4.2%</strong> en el consumo de hormigón respecto al APU teórico. De mantenerse esta tendencia de mermas en terreno, la rentabilidad del proyecto caerá del <strong className="text-white font-mono">11.5% al 7.8%</strong> en el Día 45.
                </p>
              </div>
            </div>
            <button
              onClick={() => toast.info("Generando informe predictivo con Gemini 1.5 Pro...")}
              className="shrink-0 bg-blue-500 hover:bg-blue-400 text-black px-5 py-3 rounded-2xl text-xs font-extrabold uppercase tracking-wider transition-all shadow-lg hover:scale-105 flex items-center gap-2"
            >
              Auditar Partida con IA
            </button>
          </div>
        </motion.div>



        {/* Table card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
          className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] shadow-[0_4px_24px_rgba(0,0,0,0.02)] overflow-hidden"
        >
          {loading ? (
            <div className="flex flex-col items-center justify-center p-20 text-[var(--text-muted)] animate-pulse">
              <div className="w-10 h-10 border-4 border-[var(--primary)]/20 border-t-[var(--primary)] rounded-full animate-spin mb-4" />
              <p className="text-[13px] font-bold uppercase tracking-widest">Cargando Catálogo...</p>
            </div>
          ) : filteredApus.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-20 text-[var(--text-muted)]">
              <GitMerge size={48} strokeWidth={1} className="mb-4 opacity-30" />
              <p className="text-[15px] font-bold text-[var(--text-primary)] mb-2">No hay partidas maestras</p>
              <p className="text-[13px] text-[var(--text-secondary)]">Crea una Nueva Partida para iniciar la construcción.</p>
            </div>
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-elevated)]/50 border-b border-[var(--border-subtle)]">
                    <th className="px-6 py-4 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] whitespace-nowrap">Código</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">Descripción</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] text-center whitespace-nowrap">Unidad</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] text-right whitespace-nowrap">Rend. Diario</th>
                    <th className="px-6 py-4 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] text-right whitespace-nowrap">Costo Directo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredApus.map((apu) => (
                    <tr
                      key={apu.id}
                      onClick={() => router.push(`/dashboard/apus/${apu.id}`)}
                      className="group cursor-pointer hover:bg-[var(--bg-elevated)] transition-colors duration-200"
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono text-[11px] font-bold text-[var(--primary)]/70 bg-[var(--primary)]/5 px-2 py-1 rounded border border-[var(--primary)]/10">
                          {apu.codigo}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-[13px] font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">{apu.descripcion}</p>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="text-[11px] font-medium text-[var(--text-secondary)] bg-[var(--bg-base)] px-2 py-1 rounded border border-[var(--border-default)]">
                          {apu.unidad}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                          {apu.rendimientoDiario}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-[14px] font-black tracking-tight text-[var(--text-primary)] group-hover:text-[var(--primary)] transition-colors">
                          ${(apu.costoDirecto || 0).toLocaleString("es-CL")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
