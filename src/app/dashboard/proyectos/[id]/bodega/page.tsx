"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  Package,
  Search,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  Boxes,
  Activity,
  Warehouse
} from "lucide-react";
import { useBodega } from "@/hooks/useBodega";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// ⚠ Auditoría 4-ago-2026: esta ruta lee y escribe la bodega real del PROYECTO 
// de la ruta (el id de params, no el proyecto activo global).
export default function BodegaPage() {
  const params = useParams();
  const id = params?.id as string;

  const { items, alertas, loading, entrar, salir } = useBodega(id);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    itemId: "",
    tipo: "ENTRADA" as "ENTRADA" | "SALIDA",
    cantidad: "",
    partidaId: "",
    observacion: "",
  });

  const filtered = items.filter(
    (i) =>
      i.nombre.toLowerCase().includes(search.toLowerCase()) ||
      i.id.toLowerCase().includes(search.toLowerCase()),
  );
  
  const itemSeleccionado = items.find((i) => i.id === form.itemId);
  const alertaIds = new Set(alertas.map((a) => a.itemId));

  const resetForm = () =>
    setForm({ itemId: "", tipo: "ENTRADA", cantidad: "", partidaId: "", observacion: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cantidad = Number(form.cantidad);
    if (!form.itemId || !cantidad || cantidad <= 0) {
      toast.error("Selecciona un material y una cantidad válida.");
      return;
    }
    setSaving(true);
    try {
      if (form.tipo === "ENTRADA") {
        await entrar(form.itemId, cantidad, form.observacion || undefined);
        toast.success("Ingreso registrado correctamente.");
      } else {
        if (!form.partidaId) {
          toast.error("Selecciona la partida que consume esta salida.");
          setSaving(false);
          return;
        }
        await salir(form.itemId, cantidad, form.partidaId, form.partidaId, form.observacion || undefined);
        toast.success("Salida registrada correctamente.");
      }
      setModalOpen(false);
      resetForm();
    } catch (err) {
      console.error("Error al registrar movimiento de bodega:", err);
      toast.error(err instanceof Error ? err.message : "No se pudo registrar el movimiento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] selection:bg-teal-500/30 font-inter relative overflow-hidden">
      
      {/* ── AMBIENT GLOW (Teal/Emerald for Inventory) ── */}
      <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] rounded-full bg-teal-500/10 dark:bg-teal-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute top-[20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-emerald-500/10 dark:bg-emerald-500/5 blur-[100px] pointer-events-none" />

      {/* ── TOP NAV ── */}
      <header className="sticky top-0 z-40 bg-zinc-50/80 dark:bg-[#050505]/80 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link 
              href={`/dashboard/proyectos/${id}/resumen`}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800" />
            <div className="flex items-center gap-2">
              <Warehouse size={16} className="text-teal-500" />
              <h1 className="text-[14px] font-bold tracking-tight text-zinc-900 dark:text-white">
                Bodega y Pañol
              </h1>
            </div>
          </div>
          
          <button
            onClick={() => setModalOpen(true)}
            className="h-9 px-4 rounded-full bg-teal-500 hover:bg-teal-600 text-white text-[12px] font-bold uppercase tracking-widest transition-all flex items-center gap-2 shadow-[0_4px_14px_rgba(20,184,166,0.3)] hover:shadow-[0_6px_20px_rgba(20,184,166,0.4)] hover:scale-105 active:scale-95"
          >
            <Plus size={14} strokeWidth={2.5} />
            Movimiento
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8 relative z-10">
        
        {/* ── BENTO GRID METRICS ── */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 relative overflow-hidden shadow-sm"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-teal-500/5 rounded-full blur-[60px]" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 w-fit mb-6">
                <Boxes size={12} className="text-teal-600 dark:text-teal-400" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-teal-600 dark:text-teal-400">Total SKUs</span>
              </div>
              <div className="flex items-end gap-4">
                <h2 className="text-6xl font-black tracking-tighter text-zinc-900 dark:text-white leading-none">
                  {loading ? "…" : items.length}
                </h2>
                <span className="text-zinc-500 dark:text-zinc-400 font-medium mb-2">Materiales en catálogo</span>
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="md:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 relative overflow-hidden shadow-sm group hover:border-red-500/30 transition-colors"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-red-500/5 rounded-full blur-[40px] group-hover:bg-red-500/10 transition-colors" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 w-fit mb-6">
                <AlertTriangle size={12} className="text-red-500" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-red-500">Quiebres de Stock</span>
              </div>
              <div className="flex items-end gap-4">
                <h2 className="text-5xl font-black tracking-tighter text-red-500 leading-none">
                  {loading ? "…" : alertas.length}
                </h2>
                <span className="text-zinc-500 dark:text-zinc-400 font-medium mb-1">Ítems críticos</span>
              </div>
            </div>
          </motion.div>

        </div>

        {/* ── INVENTORY TABLE ── */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl shadow-sm overflow-hidden"
        >
          {/* Table Header/Toolbar */}
          <div className="p-6 border-b border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Package size={18} className="text-teal-500" />
              Inventario de Materiales
            </h3>
            
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
              <input
                type="text"
                placeholder="Buscar material o código..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 h-10 bg-zinc-50 dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-xl text-[13px] font-medium text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500/50 transition-all"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-[#0A0A0A] border-b border-zinc-200 dark:border-zinc-800">
                  <th className="py-4 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-widest whitespace-nowrap">Código</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Descripción</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-widest text-center">Unidad</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-zinc-500 uppercase tracking-widest text-right">Mínimo</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-teal-600 dark:text-teal-400 uppercase tracking-widest text-right border-l border-zinc-200 dark:border-zinc-800 bg-teal-50/50 dark:bg-teal-900/10">Stock Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {(loading || filtered.length === 0) && (
                  <tr>
                    <td colSpan={5} className="py-16 px-6 text-center text-zinc-500">
                      {loading ? (
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
                          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">Cargando inventario...</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <Package size={24} className="text-zinc-300 dark:text-zinc-700" />
                          <span className="text-sm font-medium">No se encontraron materiales</span>
                        </div>
                      )}
                    </td>
                  </tr>
                )}
                
                <AnimatePresence>
                  {!loading && filtered.map((item) => {
                    const critico = alertaIds.has(item.id);
                    return (
                      <motion.tr 
                        key={item.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="group hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                      >
                        <td className="py-4 px-6 text-[12px] font-mono font-medium text-zinc-500 whitespace-nowrap">{item.id}</td>
                        <td className="py-4 px-6">
                          <div className="text-[13px] font-bold text-zinc-900 dark:text-white">{item.nombre}</div>
                          {item.categoria && (
                            <div className="text-[11px] text-zinc-500 mt-1">{item.categoria}</div>
                          )}
                        </td>
                        <td className="py-4 px-6 text-[12px] font-medium text-zinc-600 dark:text-zinc-400 text-center">
                          <span className="px-2 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800">{item.unidad}</span>
                        </td>
                        <td className="py-4 px-6 text-[13px] font-mono text-zinc-500 text-right">
                          {item.stockCritico}
                        </td>
                        <td className={cn(
                          "py-4 px-6 text-[14px] font-mono font-bold text-right border-l border-zinc-200 dark:border-zinc-800 transition-colors",
                          critico 
                            ? "bg-red-50/50 dark:bg-red-500/10 text-red-600 dark:text-red-400" 
                            : "bg-teal-50/30 dark:bg-teal-900/5 text-zinc-900 dark:text-white"
                        )}>
                          <div className="flex items-center justify-end gap-2">
                            {critico && <AlertTriangle size={14} className="text-red-500 animate-pulse" />}
                            {item.stockActual.toFixed(2)}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </motion.div>
      </main>

      {/* ── GLASSMORPHISM MODAL ── */}
      <Dialog open={modalOpen} onOpenChange={(open) => { setModalOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden bg-white/90 dark:bg-[#0A0A0A]/90 backdrop-blur-2xl border-zinc-200/50 dark:border-zinc-800/50 shadow-2xl">
          <div className="p-6 border-b border-zinc-200/50 dark:border-zinc-800/50 flex items-center justify-between bg-zinc-50/50 dark:bg-[#050505]/50">
            <DialogTitle className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Activity size={18} className="text-teal-500" />
              Registrar Movimiento
            </DialogTitle>
          </div>
          
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            
            {/* Toggle Tipo */}
            <div className="flex bg-zinc-100 dark:bg-zinc-900 rounded-xl p-1 relative">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, tipo: "ENTRADA" }))}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all relative z-10",
                  form.tipo === "ENTRADA" ? "text-white" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                )}
              >
                {form.tipo === "ENTRADA" && (
                  <motion.div layoutId="tipoMovimiento" className="absolute inset-0 bg-teal-500 rounded-lg shadow-sm -z-10" transition={{ type: "spring", bounce: 0.2, duration: 0.6 }} />
                )}
                <ArrowDownRight size={16} strokeWidth={2.5} /> Ingreso
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, tipo: "SALIDA" }))}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all relative z-10",
                  form.tipo === "SALIDA" ? "text-white" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                )}
              >
                {form.tipo === "SALIDA" && (
                  <motion.div layoutId="tipoMovimiento" className="absolute inset-0 bg-red-500 rounded-lg shadow-sm -z-10" transition={{ type: "spring", bounce: 0.2, duration: 0.6 }} />
                )}
                <ArrowUpRight size={16} strokeWidth={2.5} /> Salida
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Material</label>
                <select
                  value={form.itemId}
                  onChange={(e) => setForm((p) => ({ ...p, itemId: e.target.value, partidaId: "" }))}
                  required
                  className="w-full h-11 px-4 rounded-xl bg-zinc-50 dark:bg-[#050505] border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500/50 transition-all appearance-none"
                >
                  <option value="">Selecciona un material de la lista...</option>
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.nombre} — Stock: {it.stockActual.toFixed(2)} {it.unidad}
                    </option>
                  ))}
                </select>
              </div>

              {form.tipo === "SALIDA" && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-2 overflow-hidden">
                  <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Partida que consume</label>
                  {itemSeleccionado && itemSeleccionado.partidasVinculadas.length > 0 ? (
                    <select
                      value={form.partidaId}
                      onChange={(e) => setForm((p) => ({ ...p, partidaId: e.target.value }))}
                      required
                      className="w-full h-11 px-4 rounded-xl bg-zinc-50 dark:bg-[#050505] border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/50 transition-all appearance-none"
                    >
                      <option value="">Selecciona la partida destino...</option>
                      {itemSeleccionado.partidasVinculadas.map((pid) => (
                        <option key={pid} value={pid}>{pid}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[12px] font-medium text-amber-600 dark:text-amber-500">
                      {itemSeleccionado
                        ? "Este material no tiene partidas vinculadas. No se puede registrar salida trazable."
                        : "Selecciona un material primero."}
                    </div>
                  )}
                </motion.div>
              )}

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Cantidad</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.cantidad}
                    onChange={(e) => setForm((p) => ({ ...p, cantidad: e.target.value }))}
                    required
                    placeholder="0.00"
                    className="w-full h-11 pl-4 pr-12 rounded-xl bg-zinc-50 dark:bg-[#050505] border border-zinc-200 dark:border-zinc-800 text-sm font-mono font-bold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500/50 transition-all"
                  />
                  {itemSeleccionado && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-zinc-400">
                      {itemSeleccionado.unidad}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Observaciones (Opcional)</label>
                <textarea
                  value={form.observacion}
                  onChange={(e) => setForm((p) => ({ ...p, observacion: e.target.value }))}
                  placeholder="Nº Guía, vale de consumo, solicitante..."
                  className="w-full p-4 rounded-xl bg-zinc-50 dark:bg-[#050505] border border-zinc-200 dark:border-zinc-800 text-[13px] font-medium text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500/50 transition-all min-h-[80px] resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-zinc-200/50 dark:border-zinc-800/50">
              <button
                type="button"
                onClick={() => { setModalOpen(false); resetForm(); }}
                className="flex-1 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-[13px] font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || (form.tipo === "SALIDA" && !itemSeleccionado?.partidasVinculadas.length)}
                className={cn(
                  "flex-1 h-11 rounded-xl text-white text-[13px] font-bold transition-all shadow-md flex items-center justify-center gap-2",
                  form.tipo === "ENTRADA" 
                    ? "bg-teal-500 hover:bg-teal-600 shadow-teal-500/20" 
                    : "bg-red-500 hover:bg-red-600 shadow-red-500/20",
                  (saving || (form.tipo === "SALIDA" && !itemSeleccionado?.partidasVinculadas.length)) && "opacity-50 cursor-not-allowed hover:scale-100"
                )}
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  form.tipo === "ENTRADA" ? "Confirmar Ingreso" : "Confirmar Salida"
                )}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
