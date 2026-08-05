"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronLeft,
  Package,
  Search,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";
import { useBodega } from "@/hooks/useBodega";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// ⚠ Auditoría 4-ago-2026: esta ruta mostraba un inventario 100% inventado
// ("Cemento Polpaico Especial 25kg", stock 120, "Items en Stock: 1.245"
// fijos) y botones sin onClick, mientras el proyecto real ya usaba bodega
// real (useBodega/bodegaService) en abastecimiento/bodega-central. Ahora
// esta ruta lee y escribe la bodega real del PROYECTO de la ruta (el id de
// params, no el proyecto activo global).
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
        toast.success("Ingreso registrado.");
      } else {
        if (!form.partidaId) {
          toast.error("Selecciona la partida que consume esta salida.");
          setSaving(false);
          return;
        }
        await salir(form.itemId, cantidad, form.partidaId, form.partidaId, form.observacion || undefined);
        toast.success("Salida registrada.");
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
    <div className="h-full flex flex-col bg-[var(--bg-base)]">
      {/* HEADER */}
      <div className="border-b border-[var(--border-default)] px-6 py-4 flex items-center justify-between bg-[var(--bg-surface)] shrink-0">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/proyectos/${id}/resumen`} className="p-2 hover:bg-[var(--bg-elevated)] rounded-md text-[var(--text-secondary)] transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Bodega e Inventario</h1>
            <p className="text-sm text-[var(--text-secondary)]">Control de ingresos, salidas y stock crítico de este proyecto</p>
          </div>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-[var(--primary)] rounded-md hover:opacity-90 transition-colors"
        >
          <Plus size={16} />
          Registrar Movimiento
        </button>
      </div>

      {/* METRICS */}
      <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 flex flex-wrap gap-6 shrink-0">
        <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-default)] shadow-sm flex-1 min-w-[200px] flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">Items en Stock</div>
            <div className="text-2xl font-bold text-[var(--text-primary)]">{loading ? "…" : items.length}</div>
          </div>
          <div className="w-12 h-12 bg-[var(--primary)]/10 text-[var(--primary)] rounded-full flex items-center justify-center">
            <Package size={24} />
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-4 rounded-xl border border-red-500/20 shadow-sm flex-1 min-w-[200px]">
          <div className="text-xs font-semibold text-red-500 uppercase tracking-wide mb-1">Stock Crítico</div>
          <div className="text-2xl font-bold text-red-500">{loading ? "…" : alertas.length}</div>
          <div className="text-xs text-red-500/80 mt-1">Requieren OC urgente</div>
        </div>
      </div>

      {/* TABLE */}
      <div className="flex-1 overflow-auto p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={16} />
            <input
              type="text"
              placeholder="Buscar material o código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 text-sm border border-[var(--border-default)] rounded-md focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)] outline-none w-80 bg-[var(--bg-surface)] text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="border border-[var(--border-default)] rounded-xl overflow-hidden bg-[var(--bg-surface)] shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)]">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase">Código</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase">Descripción</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase">Categoría</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase text-center">Unidad</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-[var(--text-muted)] uppercase text-right">Mínimo</th>
                <th className="py-3 px-4 text-xs font-semibold tracking-wide text-[var(--text-primary)] uppercase text-right border-l border-[var(--border-default)] bg-[var(--bg-elevated)]">Stock Actual</th>
              </tr>
            </thead>
            <tbody>
              {(loading || filtered.length === 0) && (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-[var(--text-muted)] text-sm">
                    {loading
                      ? "Cargando inventario…"
                      : items.length === 0
                        ? "Bodega sin inventario. Registra el primer ingreso de material."
                        : "Sin resultados para la búsqueda."}
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((item) => {
                  const critico = alertaIds.has(item.id);
                  return (
                    <tr key={item.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/50 transition-colors">
                      <td className="py-4 px-4 text-xs font-bold text-[var(--text-muted)] font-mono">{item.id}</td>
                      <td className="py-4 px-4 text-sm font-medium text-[var(--text-primary)]">{item.nombre}</td>
                      <td className="py-4 px-4 text-sm text-[var(--text-secondary)]">{item.categoria ?? "—"}</td>
                      <td className="py-4 px-4 text-sm text-[var(--text-muted)] text-center">{item.unidad}</td>
                      <td className="py-4 px-4 text-sm text-[var(--text-secondary)] text-right">{item.stockCritico}</td>
                      <td className={`py-4 px-4 text-sm font-bold text-right border-l border-[var(--border-default)] ${critico ? "bg-red-500/10 text-red-500" : "text-[var(--text-primary)]"}`}>
                        {item.stockActual}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL */}
      <Dialog open={modalOpen} onOpenChange={(open) => { setModalOpen(open); if (!open) resetForm(); }}>
        <DialogContent style={{ background: "var(--bg-surface)", maxWidth: 460 }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>Registrar Movimiento</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, tipo: "ENTRADA" }))}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold border transition-colors ${form.tipo === "ENTRADA" ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-600" : "border-[var(--border-default)] text-[var(--text-secondary)]"}`}
              >
                <ArrowDownRight size={16} /> Ingreso
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, tipo: "SALIDA" }))}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold border transition-colors ${form.tipo === "SALIDA" ? "bg-red-500/10 border-red-500/40 text-red-600" : "border-[var(--border-default)] text-[var(--text-secondary)]"}`}
              >
                <ArrowUpRight size={16} /> Salida
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Material</label>
              <select
                value={form.itemId}
                onChange={(e) => setForm((p) => ({ ...p, itemId: e.target.value, partidaId: "" }))}
                required
                className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-primary)] text-sm"
              >
                <option value="">Selecciona material...</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>{it.nombre} — stock {it.stockActual} {it.unidad}</option>
                ))}
              </select>
            </div>

            {form.tipo === "SALIDA" && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Partida que consume</label>
                {itemSeleccionado && itemSeleccionado.partidasVinculadas.length > 0 ? (
                  <select
                    value={form.partidaId}
                    onChange={(e) => setForm((p) => ({ ...p, partidaId: e.target.value }))}
                    required
                    className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-primary)] text-sm"
                  >
                    <option value="">Selecciona partida...</option>
                    {itemSeleccionado.partidasVinculadas.map((pid) => (
                      <option key={pid} value={pid}>{pid}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-md p-2">
                    {itemSeleccionado
                      ? "Este material no tiene partidas vinculadas — no se puede registrar una salida trazable todavía."
                      : "Selecciona un material primero."}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Cantidad</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.cantidad}
                onChange={(e) => setForm((p) => ({ ...p, cantidad: e.target.value }))}
                required
                className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-primary)] text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Observaciones</label>
              <textarea
                value={form.observacion}
                onChange={(e) => setForm((p) => ({ ...p, observacion: e.target.value }))}
                placeholder="Nº Guía, solicitante, etc."
                className="w-full px-3 py-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-primary)] text-sm min-h-[70px]"
              />
            </div>

            <div className="flex justify-end gap-3 mt-2">
              <button
                type="button"
                onClick={() => { setModalOpen(false); resetForm(); }}
                className="px-4 py-2 rounded-md border border-[var(--border-default)] text-[var(--text-secondary)] text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || (form.tipo === "SALIDA" && !itemSeleccionado?.partidasVinculadas.length)}
                className="px-4 py-2 rounded-md bg-[var(--primary)] text-white text-sm font-semibold disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar Movimiento"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
