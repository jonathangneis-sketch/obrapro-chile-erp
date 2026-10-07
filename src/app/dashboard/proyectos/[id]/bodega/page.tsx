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
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { SelectorPartida } from "@/components/abastecimiento/SelectorPartida";

// ⚠ Auditoría 4-ago-2026: esta ruta lee y escribe la bodega real del PROYECTO 
// de la ruta (el id de params, no el proyecto activo global).
export default function BodegaPage() {
  const params = useParams();
  const id = params?.id as string;

  const { items, alertas, loading, entrar, salir } = useBodega(id);
  const { partidas, loading: cargandoPartidas } = usePartidasProyecto(id);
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
      (i.recursoCodigo ?? i.id).toLowerCase().includes(search.toLowerCase()),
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
        const partida = partidas.find((p) => p.id === form.partidaId);
        await salir(form.itemId, cantidad, form.partidaId, partida?.codigo ?? "", form.observacion || undefined);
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
    <div className="min-h-full bg-[var(--bg-base)] selection:bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)] font-inter relative overflow-hidden">
      
      {/* ── AMBIENT GLOW (Teal/Emerald for Inventory) ── */}
      <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] rounded-full bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] blur-[120px] pointer-events-none" />
      <div className="absolute top-[20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] blur-[100px] pointer-events-none" />

      {/* ── TOP NAV ── */}
      <header className="sticky top-0 z-40 bg-[color-mix(in_srgb,var(--bg-elevated)_80%,transparent)] backdrop-blur-xl border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 @xl:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex items-center gap-3 @md:gap-4 min-w-0">
            <Link 
              href={`/dashboard/proyectos/${id}/resumen`}
              className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full hover:bg-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors border border-transparent hover:border-[var(--border-default)]"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </Link>
            <div className="h-4 w-px bg-[var(--border-subtle)]" />
            <div className="flex items-center gap-2 min-w-0">
              <Warehouse size={16} className="text-[var(--status-success)] shrink-0" />
              <h1 className="text-[14px] font-bold tracking-tight text-[var(--text-primary)] truncate">
                Bodega y Pañol
              </h1>
            </div>
          </div>
          
          <button
            onClick={() => setModalOpen(true)}
            className="h-9 px-4 shrink-0 whitespace-nowrap rounded-full bg-[var(--status-success)] hover:brightness-110 text-[var(--bg-surface)] text-[12px] font-bold uppercase tracking-widest transition-all flex items-center gap-2 shadow-[0_4px_14px_rgba(20,184,166,0.3)] hover:shadow-[0_6px_20px_rgba(20,184,166,0.4)] hover:scale-105 active:scale-95"
          >
            <Plus size={14} strokeWidth={2.5} />
            Movimiento
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 @xl:px-6 py-8 space-y-8 relative z-10">
        
        {/* ── BENTO GRID METRICS ── */}
        <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-4">
          
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="@3xl:col-span-8 min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-6 @md:p-8 relative overflow-hidden shadow-sm"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)] rounded-full blur-[60px]" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] w-fit mb-6">
                <Boxes size={12} className="text-[var(--status-success)]" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--status-success)]">Total SKUs</span>
              </div>
              <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
                <h2 className="text-6xl font-black tracking-tighter text-[var(--text-primary)] leading-none">
                  {loading ? "…" : items.length}
                </h2>
                <span className="text-[var(--text-muted)] font-medium mb-2">Materiales en catálogo</span>
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="@3xl:col-span-4 min-w-0 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-6 @md:p-8 relative overflow-hidden shadow-sm group hover:border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] transition-colors"
          >
            <div className="absolute top-0 right-0 w-48 h-48 bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)] rounded-full blur-[40px] group-hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] transition-colors" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] w-fit mb-6">
                <AlertTriangle size={12} className="text-[var(--status-error)]" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--status-error)]">Quiebres de Stock</span>
              </div>
              <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
                <h2 className="text-5xl font-black tracking-tighter text-[var(--status-error)] leading-none">
                  {loading ? "…" : alertas.length}
                </h2>
                <span className="text-[var(--text-muted)] font-medium mb-1">Ítems críticos</span>
              </div>
            </div>
          </motion.div>

        </div>

        {/* ── INVENTORY TABLE ── */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl shadow-sm overflow-hidden"
        >
          {/* Table Header/Toolbar */}
          <div className="p-4 @md:p-6 border-b border-[var(--border-subtle)] flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-4">
            <h3 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Package size={18} className="text-[var(--status-success)]" />
              Inventario de Materiales
            </h3>
            
            <div className="relative w-full @2xl:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
              <input
                type="text"
                placeholder="Buscar material o código..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 h-10 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl text-[13px] font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-success)_20%,transparent)] focus:border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] transition-all"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                  <th className="py-4 px-6 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest whitespace-nowrap">Código</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Descripción</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest text-center">Unidad</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest text-right">Mínimo</th>
                  <th className="py-4 px-6 text-[10px] font-bold text-[var(--status-success)] uppercase tracking-widest text-right border-l border-[var(--border-subtle)] bg-[color-mix(in_srgb,var(--status-success)_50%,transparent)]">Stock Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {(loading || filtered.length === 0) && (
                  <tr>
                    <td colSpan={5} className="py-16 px-6 text-center text-[var(--text-muted)]">
                      {loading ? (
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-6 h-6 border-2 border-[var(--status-success)] border-t-transparent rounded-full animate-spin" />
                          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Cargando inventario...</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <Package size={24} className="text-[var(--text-muted)]" />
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
                        className="group hover:bg-[var(--bg-elevated)] transition-colors"
                      >
                        <td className="py-4 px-6 text-[12px] font-mono font-medium text-[var(--text-muted)] whitespace-nowrap">{item.recursoCodigo ?? item.id.slice(0, 6).toUpperCase()}</td>
                        <td className="py-4 px-6">
                          <div className="text-[13px] font-bold text-[var(--text-primary)]">{item.nombre}</div>
                          {item.categoria && (
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">{item.categoria}</div>
                          )}
                        </td>
                        <td className="py-4 px-6 text-[12px] font-medium text-[var(--text-secondary)] text-center">
                          <span className="px-2 py-1 rounded-md bg-[var(--bg-base)]">{item.unidad}</span>
                        </td>
                        <td className="py-4 px-6 text-[13px] font-mono text-[var(--text-muted)] text-right whitespace-nowrap tabular-nums">
                          {item.stockCritico}
                        </td>
                        <td className={cn(
                          "py-4 px-6 text-[14px] font-mono font-bold text-right whitespace-nowrap tabular-nums border-l border-[var(--border-subtle)] transition-colors",
                          critico 
                            ? "bg-[color-mix(in_srgb,var(--status-error)_50%,transparent)] text-[var(--status-error)]" 
                            : "bg-[color-mix(in_srgb,var(--status-success)_30%,transparent)] text-[var(--text-primary)]"
                        )}>
                          <div className="flex items-center justify-end gap-2">
                            {critico && <AlertTriangle size={14} className="text-[var(--status-error)] animate-pulse" />}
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
        <DialogContent className="max-w-[480px] p-0 max-h-[90dvh] overflow-y-auto bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] backdrop-blur-2xl border-[color-mix(in_srgb,var(--border-subtle)_50%,transparent)] shadow-2xl">
          <div className="p-6 border-b border-[color-mix(in_srgb,var(--border-subtle)_50%,transparent)] flex items-center justify-between bg-[color-mix(in_srgb,var(--bg-elevated)_50%,transparent)] ">
            <DialogTitle className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Activity size={18} className="text-[var(--status-success)]" />
              Registrar Movimiento
            </DialogTitle>
          </div>
          
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            
            {/* Toggle Tipo */}
            <div className="flex bg-[var(--bg-base)] rounded-xl p-1 relative">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, tipo: "ENTRADA" }))}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all relative z-10",
                  form.tipo === "ENTRADA" ? "text-[var(--bg-surface)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                {form.tipo === "ENTRADA" && (
                  <motion.div layoutId="tipoMovimiento" className="absolute inset-0 bg-[var(--status-success)] rounded-lg shadow-sm -z-10" transition={{ type: "spring", bounce: 0.2, duration: 0.6 }} />
                )}
                <ArrowDownRight size={16} strokeWidth={2.5} /> Ingreso
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, tipo: "SALIDA" }))}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all relative z-10",
                  form.tipo === "SALIDA" ? "text-[var(--bg-surface)]" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                )}
              >
                {form.tipo === "SALIDA" && (
                  <motion.div layoutId="tipoMovimiento" className="absolute inset-0 bg-[var(--status-error)] rounded-lg shadow-sm -z-10" transition={{ type: "spring", bounce: 0.2, duration: 0.6 }} />
                )}
                <ArrowUpRight size={16} strokeWidth={2.5} /> Salida
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest ml-1">Material</label>
                <select
                  value={form.itemId}
                  onChange={(e) => setForm((p) => ({ ...p, itemId: e.target.value, partidaId: "" }))}
                  required
                  className="w-full h-11 px-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-success)_20%,transparent)] focus:border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] transition-all appearance-none"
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
                  <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest ml-1">Partida que consume</label>
                  <SelectorPartida
                    partidas={partidas}
                    loading={cargandoPartidas}
                    value={form.partidaId || undefined}
                    placeholder="Selecciona la partida destino..."
                    onChange={(pid) => setForm((p) => ({ ...p, partidaId: pid ?? "" }))}
                    style={{ height: 44, borderRadius: 12, padding: "0 16px", fontSize: 14 }}
                  />
                  {!cargandoPartidas && partidas.length === 0 && (
                    <div className="px-4 py-3 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] rounded-xl text-[12px] font-medium text-[var(--status-warning)]">
                      Este proyecto no tiene partidas en su presupuesto: no se puede imputar el consumo.
                    </div>
                  )}
                </motion.div>
              )}

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest ml-1">Cantidad</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.cantidad}
                    onChange={(e) => setForm((p) => ({ ...p, cantidad: e.target.value }))}
                    required
                    placeholder="0.00"
                    className="w-full h-11 pl-4 pr-12 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm font-mono font-bold text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-success)_20%,transparent)] focus:border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] transition-all"
                  />
                  {itemSeleccionado && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[var(--text-muted)]">
                      {itemSeleccionado.unidad}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-widest ml-1">Observaciones (Opcional)</label>
                <textarea
                  value={form.observacion}
                  onChange={(e) => setForm((p) => ({ ...p, observacion: e.target.value }))}
                  placeholder="Nº Guía, vale de consumo, solicitante..."
                  className="w-full p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[13px] font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--status-success)_20%,transparent)] focus:border-[color-mix(in_srgb,var(--status-success)_50%,transparent)] transition-all min-h-[80px] resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-[color-mix(in_srgb,var(--border-subtle)_50%,transparent)]">
              <button
                type="button"
                onClick={() => { setModalOpen(false); resetForm(); }}
                className="flex-1 h-11 rounded-xl bg-[var(--bg-base)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] text-[13px] font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || (form.tipo === "SALIDA" && !form.partidaId)}
                className={cn(
                  "flex-1 h-11 rounded-xl text-[var(--bg-surface)] text-[13px] font-bold transition-all shadow-md flex items-center justify-center gap-2",
                  form.tipo === "ENTRADA" 
                    ? "bg-[var(--status-success)] hover:brightness-110 shadow-[color:color-mix(in_srgb,var(--status-success)_20%,transparent)]" 
                    : "bg-[var(--status-error)] hover:brightness-110 shadow-[color:color-mix(in_srgb,var(--status-error)_20%,transparent)]",
                  (saving || (form.tipo === "SALIDA" && !form.partidaId)) && "opacity-50 cursor-not-allowed hover:scale-100"
                )}
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-[var(--text-inverse)] rounded-full animate-spin" />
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
