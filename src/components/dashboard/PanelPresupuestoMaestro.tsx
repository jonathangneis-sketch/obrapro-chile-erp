"use client";

import React, { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  DollarSign, CalendarRange, Receipt, Plus, Trash2, ChevronDown,
  ChevronUp, Check, FileText, TrendingUp, AlertTriangle, Download,
  Edit3, Save, X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { presupuestoMaestroService, Partida, EDP, EDPPartida } from "@/lib/services/presupuestoMaestroService";

type ActiveTab = "partidas" | "gantt" | "edp";

const ESTADO_COLORS: Record<EDP["estado"], string> = {
  borrador: "bg-zinc-800 text-zinc-400",
  enviado: "bg-amber-500/20 text-amber-400",
  aprobado: "bg-blue-500/20 text-blue-400",
  pagado: "bg-emerald-500/20 text-emerald-400",
};

const ESTADO_LABELS: Record<EDP["estado"], string> = {
  borrador: "Borrador",
  enviado: "Enviado",
  aprobado: "Aprobado",
  pagado: "Pagado ✓",
};

function formatCLP(n: number) {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
}

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────
function TabButton({ id, label, icon: Icon, active, onClick }: {
  id: string; label: string; icon: React.ElementType;
  active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2.5 px-6 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
        active ? "bg-blue-600 text-white shadow-lg shadow-blue-900/30" : "text-zinc-500 hover:text-zinc-300"
      )}
    >
      <Icon size={15} />
      {label}
    </button>
  );
}

// ─── PARTIDAS TAB ─────────────────────────────────────────────────────────────
function PartidasTab({ partidas, proyectoId }: {
  partidas: Partida[];
  proyectoId: string;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<Partida>>({});

  const addPartida = async () => {
    const nueva: Partida = {
      id: crypto.randomUUID(),
      codigo: `P-${(partidas.length + 1).toString().padStart(3, "0")}`,
      descripcion: "Nueva partida",
      unidad: "m²",
      cantidad: 1,
      precioUnitario: 0,
      subtotal: 0,
      itemId: "",
      avancePct: 0,
    };
    await presupuestoMaestroService.savePartida(proyectoId, nueva);
    setEditId(nueva.id);
    setEditData(nueva);
  };

  const saveEdit = async () => {
    if (!editId) return;
    const base = partidas.find(p => p.id === editId);
    if (base) {
      const merged = { ...base, ...editData };
      merged.subtotal = merged.cantidad * merged.precioUnitario;
      await presupuestoMaestroService.savePartida(proyectoId, merged);
    }
    setEditId(null);
    setEditData({});
  };

  const deletePartida = async (id: string) => {
    await presupuestoMaestroService.deletePartida(proyectoId, id);
  };

  const total = partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Presupuesto Maestro</p>
          <p className="text-2xl font-black text-emerald-400 font-mono">{formatCLP(total)}</p>
        </div>
        <button onClick={addPartida} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all">
          <Plus size={14} /> Agregar Partida
        </button>
      </div>

      <div className="rounded-2xl border border-zinc-800 overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-12 gap-2 px-5 py-3 bg-zinc-800/60 text-[9px] font-black uppercase tracking-widest text-zinc-500">
          <div className="col-span-1">Código</div>
          <div className="col-span-4">Descripción</div>
          <div className="col-span-1 text-center">Unidad</div>
          <div className="col-span-2 text-right">Cantidad</div>
          <div className="col-span-2 text-right">P. Unitario</div>
          <div className="col-span-1 text-right">Subtotal</div>
          <div className="col-span-1" />
        </div>

        {partidas.length === 0 ? (
          <div className="py-16 text-center">
            <DollarSign size={40} className="mx-auto text-zinc-700 mb-3" />
            <p className="text-sm font-medium text-zinc-600">Sin partidas. Agrega la primera.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {partidas.map(p => (
              <div key={p.id}>
                {editId === p.id ? (
                  <div className="grid grid-cols-12 gap-2 px-5 py-3 items-center bg-zinc-800/40">
                    <input className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs font-mono text-zinc-100 outline-none" value={editData.codigo ?? ""} onChange={e => setEditData(prev => ({ ...prev, codigo: e.target.value }))} />
                    <input className="col-span-4 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-zinc-100 outline-none" value={editData.descripcion ?? ""} onChange={e => setEditData(prev => ({ ...prev, descripcion: e.target.value }))} />
                    <input className="col-span-1 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-zinc-100 outline-none text-center" value={editData.unidad ?? ""} onChange={e => setEditData(prev => ({ ...prev, unidad: e.target.value }))} />
                    <input type="number" className="col-span-2 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-zinc-100 outline-none text-right" value={editData.cantidad ?? 0} onChange={e => setEditData(prev => ({ ...prev, cantidad: Number(e.target.value) }))} />
                    <input type="number" className="col-span-2 bg-zinc-700 border border-zinc-600 rounded-lg px-2 py-1.5 text-xs text-zinc-100 outline-none text-right" value={editData.precioUnitario ?? 0} onChange={e => setEditData(prev => ({ ...prev, precioUnitario: Number(e.target.value) }))} />
                    <div className="col-span-1 text-right text-xs font-mono text-emerald-400">
                      {formatCLP((editData.cantidad ?? 0) * (editData.precioUnitario ?? 0))}
                    </div>
                    <div className="col-span-1 flex gap-1 justify-end">
                      <button onClick={saveEdit} className="p-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition-colors"><Check size={12} /></button>
                      <button onClick={() => setEditId(null)} className="p-1.5 rounded-lg bg-zinc-700 text-zinc-400 hover:bg-zinc-600 transition-colors"><X size={12} /></button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-12 gap-2 px-5 py-3 items-center hover:bg-zinc-800/30 transition-colors group">
                    <div className="col-span-1 text-[10px] font-mono text-zinc-500">{p.codigo}</div>
                    <div className="col-span-4">
                      <p className="text-xs font-medium text-zinc-100">{p.descripcion}</p>
                      {p.avancePct > 0 && (
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-16 h-1 rounded-full bg-zinc-700 overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${p.avancePct}%` }} />
                          </div>
                          <span className="text-[9px] font-bold text-blue-400">{p.avancePct}%</span>
                        </div>
                      )}
                    </div>
                    <div className="col-span-1 text-center text-xs text-zinc-500">{p.unidad}</div>
                    <div className="col-span-2 text-right text-xs font-mono text-zinc-400">{p.cantidad.toLocaleString("es-CL")}</div>
                    <div className="col-span-2 text-right text-xs font-mono text-zinc-400">{formatCLP(p.precioUnitario)}</div>
                    <div className="col-span-1 text-right text-xs font-mono font-bold text-emerald-400">{formatCLP(p.cantidad * p.precioUnitario)}</div>
                    <div className="col-span-1 flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditId(p.id); setEditData(p); }} className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-700 transition-colors"><Edit3 size={12} /></button>
                      <button onClick={() => deletePartida(p.id)} className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-700 transition-colors"><Trash2 size={12} /></button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Totales */}
        {partidas.length > 0 && (
          <div className="border-t border-zinc-700 bg-zinc-800/40 px-5 py-4 space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-zinc-400">
              <span>Subtotal Neto</span>
              <span className="font-mono">{formatCLP(total)}</span>
            </div>
            <div className="flex justify-between text-xs font-medium text-zinc-400">
              <span>IVA (19%)</span>
              <span className="font-mono">{formatCLP(total * 0.19)}</span>
            </div>
            <div className="flex justify-between text-sm font-black text-emerald-400 pt-1.5 border-t border-zinc-700">
              <span className="uppercase tracking-wider">Total con IVA</span>
              <span className="font-mono">{formatCLP(total * 1.19)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── EDP TAB ─────────────────────────────────────────────────────────────────
function EDPTab({ edps, partidas, proyectoId }: {
  edps: EDP[];
  partidas: Partida[];
  proyectoId: string;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newObs, setNewObs] = useState("");

  const totalPagado = edps.filter(e => e.estado === "pagado").reduce((s, e) => s + e.montoTotal, 0);
  const totalAprobado = edps.filter(e => e.estado === "aprobado").reduce((s, e) => s + e.montoTotal, 0);

  const createEDP = async () => {
    const edpPartidas: EDPPartida[] = partidas.map(p => {
      const ultEDP = [...edps].reverse().find(e => e.partidas.find(ep => ep.partidaId === p.id));
      const avanceAnterior = ultEDP?.partidas.find(ep => ep.partidaId === p.id)?.avancePct ?? 0;
      return {
        partidaId: p.id,
        descripcion: p.descripcion,
        avancePct: avanceAnterior,
        avanceAnteriorPct: avanceAnterior,
        cantidadContrato: p.cantidad,
        precioUnitario: p.precioUnitario,
        montoEDP: 0,
      };
    });

    const nuevo: EDP = {
      id: crypto.randomUUID(),
      numero: edps.length + 1,
      fecha: new Date().toISOString().split("T")[0],
      estado: "borrador",
      partidas: edpPartidas,
      montoNeto: 0,
      iva: 0,
      montoTotal: 0,
      observaciones: newObs,
    };
    
    await presupuestoMaestroService.saveEDP(proyectoId, nuevo);

    setCreating(false);
    setNewObs("");
    setExpandedId(nuevo.id);
  };

  const updateEDPPartida = async (edp: EDP, partidaId: string, avancePct: number) => {
    const newPartidas = edp.partidas.map(ep => {
      if (ep.partidaId !== partidaId) return ep;
      const deltaAvance = Math.max(0, avancePct - ep.avanceAnteriorPct);
      const monto = (deltaAvance / 100) * ep.cantidadContrato * ep.precioUnitario;
      return { ...ep, avancePct, montoEDP: monto };
    });
    const montoNeto = newPartidas.reduce((s, ep) => s + ep.montoEDP, 0);
    const updatedEDP = { ...edp, partidas: newPartidas, montoNeto, iva: montoNeto * 0.19, montoTotal: montoNeto * 1.19 };
    
    await presupuestoMaestroService.saveEDP(proyectoId, updatedEDP);
  };

  const advanceEstado = async (edp: EDP) => {
    const order: EDP["estado"][] = ["borrador", "enviado", "aprobado", "pagado"];
    const idx = order.indexOf(edp.estado);
    const newEstado = order[Math.min(idx + 1, 3)];
    await presupuestoMaestroService.updateEDPEstado(proyectoId, edp.id, newEstado);
  };

  const exportEDP = (edp: EDP) => {
    const rows = edp.partidas.filter(ep => ep.montoEDP > 0).map(ep =>
      `<tr><td>${ep.descripcion}</td><td style="text-align:center">${ep.avanceAnteriorPct}%</td><td style="text-align:center">${ep.avancePct}%</td><td style="text-align:right">${formatCLP(ep.montoEDP)}</td></tr>`
    ).join("");

    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>
    <style>body{font-family:Arial,sans-serif;font-size:10pt;padding:20mm;color:#1a1a2e}
    h1{font-size:18pt;color:#2D6BE4;border-bottom:3px solid #2D6BE4;padding-bottom:8px}
    table{width:100%;border-collapse:collapse;margin-top:16px}
    th{background:#F1F5F9;padding:8px 12px;text-align:left;font-size:8pt;font-weight:700;text-transform:uppercase;letter-spacing:.5px;border:1px solid #E2E8F0}
    td{padding:8px 12px;border:1px solid #E2E8F0;font-size:9pt}
    .total{font-weight:700;font-size:11pt;text-align:right;margin-top:12px}
    .estado{display:inline-block;padding:2px 10px;border-radius:20px;font-size:8pt;font-weight:700;text-transform:uppercase;background:#EFF6FF;color:#2D6BE4}</style>
    </head><body>
    <h1>Estado de Pago N° ${edp.numero}</h1>
    <p><strong>Fecha:</strong> ${edp.fecha} &nbsp;&nbsp; <span class="estado">${ESTADO_LABELS[edp.estado]}</span></p>
    <p><strong>Observaciones:</strong> ${edp.observaciones || "—"}</p>
    <table><thead><tr><th>Partida</th><th>Avance Anterior</th><th>Avance Actual</th><th>Monto EDP</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <div class="total"><p>Monto Neto: ${formatCLP(edp.montoNeto)}</p><p>IVA (19%): ${formatCLP(edp.iva)}</p><p style="font-size:14pt;color:#2D6BE4">Total: ${formatCLP(edp.montoTotal)}</p></div>
    <p style="margin-top:32px;font-size:7pt;color:#94A3B8">Generado por ObraPro Chile · EDP N°${edp.numero}</p>
    </body></html>`;
    const win = window.open("", "_blank");
    if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 400); }
  };

  return (
    <div className="space-y-4">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total Pagado", value: totalPagado, color: "text-emerald-400" },
          { label: "En Aprobación", value: totalAprobado, color: "text-blue-400" },
          { label: "Nº EDPs", value: edps.length, color: "text-zinc-300", isCnt: true },
        ].map(k => (
          <div key={k.label} className="p-4 rounded-2xl border border-zinc-800 bg-zinc-900">
            <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-1">{k.label}</p>
            <p className={cn("text-xl font-black font-mono", k.color)}>
              {k.isCnt ? k.value : formatCLP(k.value as number)}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Estados de Pago</p>
        <button onClick={() => setCreating(true)} disabled={creating || partidas.length === 0} className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all disabled:opacity-40">
          <Plus size={14} /> Nuevo EDP
        </button>
      </div>

      {partidas.length === 0 && (
        <div className="py-10 text-center border border-dashed border-zinc-700 rounded-2xl">
          <AlertTriangle size={32} className="mx-auto text-amber-500 mb-2" />
          <p className="text-sm font-medium text-zinc-500">Debes agregar partidas al presupuesto antes de crear un EDP.</p>
        </div>
      )}

      {creating && (
        <div className="p-5 border border-blue-500/30 rounded-2xl bg-blue-600/5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-400">Nuevo Estado de Pago N° {edps.length + 1}</p>
          <textarea
            placeholder="Observaciones (opcional)"
            value={newObs}
            onChange={e => setNewObs(e.target.value)}
            rows={2}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-sm text-zinc-100 outline-none resize-none"
          />
          <div className="flex gap-3">
            <button onClick={createEDP} className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all">
              Crear EDP
            </button>
            <button onClick={() => setCreating(false)} className="px-5 py-3 bg-zinc-800 text-zinc-400 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-700 transition-all">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {edps.map(edp => (
        <div key={edp.id} className="border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 bg-zinc-900">
            <div className="flex items-center gap-4">
              <span className={cn("text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full", ESTADO_COLORS[edp.estado])}>
                {ESTADO_LABELS[edp.estado]}
              </span>
              <div>
                <p className="text-sm font-black text-zinc-100">EDP N° {edp.numero}</p>
                <p className="text-[10px] font-medium text-zinc-500">{edp.fecha}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[9px] font-bold text-zinc-500">Total EDP</p>
                <p className="text-base font-black text-emerald-400 font-mono">{formatCLP(edp.montoTotal)}</p>
              </div>
              <button onClick={() => exportEDP(edp)} className="p-2.5 rounded-xl border border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600 transition-all">
                <Download size={14} />
              </button>
              {edp.estado !== "pagado" && (
                <button onClick={() => advanceEstado(edp)} className="px-4 py-2 rounded-xl bg-blue-600/20 text-blue-400 text-[10px] font-black uppercase tracking-widest hover:bg-blue-600/30 transition-all whitespace-nowrap">
                  → {ESTADO_LABELS[({ borrador: "enviado", enviado: "aprobado", aprobado: "pagado", pagado: "pagado" } as Record<EDP["estado"], EDP["estado"]>)[edp.estado]]}
                </button>
              )}
              <button onClick={() => setExpandedId(expandedId === edp.id ? null : edp.id)} className="p-2.5 rounded-xl text-zinc-500 hover:text-zinc-300 transition-all">
                {expandedId === edp.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {expandedId === edp.id && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }}>
                <div className="p-5 border-t border-zinc-800 bg-zinc-900/50 space-y-3">
                  <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Avance por Partida</p>
                  {edp.partidas.map(ep => (
                    <div key={ep.partidaId} className="flex items-center gap-4 py-2 border-b border-zinc-800/60 last:border-0">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-zinc-300 truncate">{ep.descripcion}</p>
                        <p className="text-[9px] text-zinc-600">Anterior: {ep.avanceAnteriorPct}%</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[9px] font-bold text-zinc-600">Actual:</span>
                        <input
                          type="number" min={ep.avanceAnteriorPct} max={100}
                          value={ep.avancePct}
                          onChange={e => updateEDPPartida(edp, ep.partidaId, Math.min(100, Math.max(ep.avanceAnteriorPct, Number(e.target.value))))}
                          className="w-16 bg-zinc-800 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-100 outline-none text-right"
                          disabled={edp.estado === "pagado"}
                        />
                        <span className="text-[10px] text-zinc-500">%</span>
                      </div>
                      <div className="w-28 text-right">
                        <p className="text-xs font-mono font-bold text-emerald-400">{formatCLP(ep.montoEDP)}</p>
                      </div>
                    </div>
                  ))}
                  {edp.observaciones && (
                    <div className="mt-2 p-3 bg-zinc-800/50 rounded-xl">
                      <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500 mb-1">Observaciones</p>
                      <p className="text-xs text-zinc-400">{edp.observaciones}</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

// ─── MAIN PANEL ──────────────────────────────────────────────────────────────
interface Props {
  proyectoId: string | null;
  proyectoNombre?: string;
  presupuestoBase?: number;
}

export function PanelPresupuestoMaestro({ proyectoId, proyectoNombre, presupuestoBase }: Props) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("partidas");
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [edps, setEdps] = useState<EDP[]>([]);

  useEffect(() => {
    if (!proyectoId) return;
    
    // Suscribir a datos en tiempo real (Offline-first gracias a Firebase persistence cache)
    const unsubPartidas = presupuestoMaestroService.subscribeToPartidas(proyectoId, setPartidas);
    const unsubEDPs = presupuestoMaestroService.subscribeToEDPs(proyectoId, setEdps);
    
    return () => {
      unsubPartidas();
      unsubEDPs();
    };
  }, [proyectoId]);

  const total = partidas.reduce((s, p) => s + p.cantidad * p.precioUnitario, 0);
  const totalEDPs = edps.filter(e => e.estado === "pagado" || e.estado === "aprobado").reduce((s, e) => s + e.montoNeto, 0);
  const avanceFinanciero = total > 0 ? Math.round((totalEDPs / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
              <DollarSign size={16} className="text-emerald-400" strokeWidth={1.5} />
            </div>
            <h2 className="text-lg font-black uppercase tracking-tighter text-zinc-100">Presupuesto Maestro</h2>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            APU encadenado · Gantt · Estados de Pago
          </p>
        </div>

        {/* Avance financiero global */}
        <div className="flex items-center gap-5 px-5 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-right">
            <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Avance Financiero</p>
            <p className="text-2xl font-black text-blue-400 font-mono">{avanceFinanciero}%</p>
          </div>
          <div className="w-24 h-2 rounded-full bg-zinc-700 overflow-hidden">
            <motion.div className="h-full bg-blue-500 rounded-full" animate={{ width: `${avanceFinanciero}%` }} transition={{ duration: 0.7 }} />
          </div>
          <div className="text-right">
            <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Presupuesto Total</p>
            <p className="text-base font-black text-emerald-400 font-mono">{formatCLP(total)}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-1.5 rounded-2xl border border-zinc-800 bg-zinc-900 gap-1">
        <TabButton id="partidas" label="Partidas y APU" icon={FileText} active={activeTab === "partidas"} onClick={() => setActiveTab("partidas")} />
        <TabButton id="edp" label="Estados de Pago" icon={Receipt} active={activeTab === "edp"} onClick={() => setActiveTab("edp")} />
        <TabButton id="gantt" label="Gantt de Obra" icon={CalendarRange} active={activeTab === "gantt"} onClick={() => setActiveTab("gantt")} />
      </div>

      {/* Content */}
      <AnimatePresence mode="wait">
        {activeTab === "partidas" && (
          <motion.div key="partidas" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <PartidasTab partidas={partidas} proyectoId={proyectoId ?? ""} />
          </motion.div>
        )}
        {activeTab === "edp" && (
          <motion.div key="edp" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <EDPTab edps={edps} partidas={partidas} proyectoId={proyectoId ?? ""} />
          </motion.div>
        )}
        {activeTab === "gantt" && (
          <motion.div key="gantt" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div className="rounded-2xl border border-zinc-800 overflow-hidden" style={{ height: "600px" }}>
              {proyectoId ? (
                <GanttViewWrapper proyectoId={proyectoId} />
              ) : (
                <div className="flex items-center justify-center h-full text-zinc-600">Sin proyecto</div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Lazy wrapper para el Gantt
function GanttViewWrapper({ proyectoId }: { proyectoId: string }) {
  const [GanttView, setGanttView] = React.useState<React.ComponentType<{ projectId: string }> | null>(null);

  React.useEffect(() => {
    import("@/components/programacion/GanttView").then(m => setGanttView(() => m.default));
  }, []);

  if (!GanttView) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Cargando Gantt...</p>
        </div>
      </div>
    );
  }

  return <GanttView projectId={proyectoId} />;
}
