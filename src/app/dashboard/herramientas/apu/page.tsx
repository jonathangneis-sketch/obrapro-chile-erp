"use client";

/**
 * APU DETALLADO — Análisis de Precios Unitarios
 * NCh 1156 (Estructuración presupuesto) / NCh 353 (Leyes Sociales 20%)
 * UI completa: materiales + mano de obra + herramientas → precio unitario
 */

import React, { useState, useMemo, startTransition, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown, Activity,
  ChevronDown, ChevronUp, Settings, Calculator, BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  APUEngine, LEYES_SOCIALES_PCT,
  type APUDetallado, type MaterialAPU, type ManoObraAPU, type HerramientaAPU,
} from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";
import CatalogoPicker from "@/components/engineering/presupuesto/CatalogoPicker";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ─── Utilidades ──────────────────────────────────────────────────────────────

let _uidCtr = 0;
function uid() { return `item_${++_uidCtr}`; }

function newMaterial(): MaterialAPU {
  return { id: uid(), descripcion: "Material", unidad: "m2", precioComercial: 5000, rendimiento: 1 };
}
function newManoObra(): ManoObraAPU {
  return { id: uid(), cargo: "Maestro 1ª Categoría", sueldoDiarioCLP: 45000, rendimientoDiario: 10 };
}
function newHerramienta(): HerramientaAPU {
  return { id: uid(), descripcion: "Herramienta", precioHerramienta: 50000, factorDesgaste: 0.01 };
}

function partidaVacia(n: number): APUDetallado {
  return {
    id: uid(),
    codigo: `1.${n}`,
    descripcion: `Partida ${n}`,
    unidad: "m2",
    cantidad: 100,
    materiales: [newMaterial()],
    manoObra: [newManoObra()],
    herramientas: [newHerramienta()],
  };
}

// ─── Componente editor de partida ────────────────────────────────────────────

function PartidaCard({
  partida,
  onUpdate,
  onRemove,
}: {
  partida: APUDetallado;
  onUpdate: (p: APUDetallado) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  const calc = useMemo(() => APUEngine.calcularAPUDetallado(partida), [partida]);

  function updateField(key: keyof APUDetallado, val: string | number) {
    onUpdate({ ...partida, [key]: val });
  }

  function updateMat(id: string, patch: Partial<MaterialAPU>) {
    onUpdate({ ...partida, materiales: partida.materiales.map(m => m.id === id ? { ...m, ...patch } : m) });
  }
  function removeMat(id: string) {
    onUpdate({ ...partida, materiales: partida.materiales.filter(m => m.id !== id) });
  }
  function addMat() {
    onUpdate({ ...partida, materiales: [...partida.materiales, newMaterial()] });
  }

  function updateMO(id: string, patch: Partial<ManoObraAPU>) {
    onUpdate({ ...partida, manoObra: partida.manoObra.map(m => m.id === id ? { ...m, ...patch } : m) });
  }
  function removeMO(id: string) {
    onUpdate({ ...partida, manoObra: partida.manoObra.filter(m => m.id !== id) });
  }
  function addMO() {
    onUpdate({ ...partida, manoObra: [...partida.manoObra, newManoObra()] });
  }

  function updateHerr(id: string, patch: Partial<HerramientaAPU>) {
    onUpdate({ ...partida, herramientas: partida.herramientas.map(h => h.id === id ? { ...h, ...patch } : h) });
  }
  function removeHerr(id: string) {
    onUpdate({ ...partida, herramientas: partida.herramientas.filter(h => h.id !== id) });
  }
  function addHerr() {
    onUpdate({ ...partida, herramientas: [...partida.herramientas, newHerramienta()] });
  }

  const matCost = calc.costoMateriales ?? 0;
  const moCost = calc.costoManoObra ?? 0;
  const herrCost = calc.costoHerramientas ?? 0;
  const pu = calc.precioUnitario ?? 0;
  const total = calc.totalNeto ?? 0;
  const pctMat = pu > 0 ? (matCost / pu) * 100 : 0;
  const pctMO = pu > 0 ? (moCost / pu) * 100 : 0;
  const pctHerr = pu > 0 ? (herrCost / pu) * 100 : 0;

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-4">
      {/* Header partida */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 cursor-pointer" onClick={() => setExpanded(v => !v)}>
        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-3">
              <input
                value={partida.codigo}
                onChange={e => { e.stopPropagation(); updateField("codigo", e.target.value); }}
                onClick={e => e.stopPropagation()}
                className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[10px] text-slate-300 w-16 focus:outline-none"
                placeholder="Código"
              />
              <input
                value={partida.descripcion}
                onChange={e => { e.stopPropagation(); updateField("descripcion", e.target.value); }}
                onClick={e => e.stopPropagation()}
                className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-sm text-slate-100 font-black w-64 focus:outline-none"
                placeholder="Descripción de la partida"
              />
            </div>
            <div className="flex items-center gap-2 mt-1">
              <select value={partida.unidad} onChange={e => updateField("unidad", e.target.value)} onClick={e => e.stopPropagation()} className="bg-slate-900 border border-white/10 rounded px-1 py-0.5 text-[9px] text-slate-300 focus:outline-none">
                {UNIDADES_MEDIDA.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
              <span className="text-[9px] text-slate-500">Cant:</span>
              <input type="number" value={partida.cantidad} onChange={e => updateField("cantidad", Number(e.target.value))} onClick={e => e.stopPropagation()} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-20 focus:outline-none text-center" />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-[9px] text-slate-500 uppercase font-bold">P. Unitario</p>
            <p className="text-lg font-black text-emerald-300">$ {pu.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}</p>
            <p className="text-[9px] text-slate-500">{partida.unidad}</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] text-slate-500 uppercase font-bold">Total Neto</p>
            <p className="text-base font-black text-amber-300">$ {total.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}</p>
            <p className="text-[9px] text-slate-500">{partida.cantidad} {partida.unidad}</p>
          </div>
          <button onClick={e => { e.stopPropagation(); onRemove(); }} className="text-slate-600 hover:text-red-400 transition-colors p-1">
            <Trash2 size={14} />
          </button>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="p-5 space-y-4">
              {/* Barra distribución costos */}
              <div className="flex gap-0 rounded-full overflow-hidden h-3 mb-1">
                <div className="bg-cyan-500 transition-all" style={{ width: `${pctMat}%` }} title={`Materiales ${pctMat.toFixed(0)}%`} />
                <div className="bg-orange-500 transition-all" style={{ width: `${pctMO}%` }} title={`MO ${pctMO.toFixed(0)}%`} />
                <div className="bg-purple-500 transition-all" style={{ width: `${pctHerr}%` }} title={`Herramientas ${pctHerr.toFixed(0)}%`} />
              </div>
              <div className="flex gap-4 text-[9px]">
                <span className="flex items-center gap-1"><span className="w-2 h-2 bg-cyan-500 rounded-full" />Mat {pctMat.toFixed(0)}%</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 bg-orange-500 rounded-full" />MO+LS {pctMO.toFixed(0)}%</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 bg-purple-500 rounded-full" />Herr {pctHerr.toFixed(0)}%</span>
              </div>

              {/* Materiales */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-cyan-400">Materiales — Σ ${matCost.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}/{partida.unidad}</p>
                  <button onClick={addMat} className="flex items-center gap-1 px-2 py-1 bg-cyan-600/20 border border-cyan-500/20 rounded text-[9px] font-black text-cyan-300 hover:bg-cyan-600/30 transition-colors">
                    <Plus size={10} /> Material
                  </button>
                </div>
                <table className="w-full table-enterprise">
                  <thead>
                    <tr className="bg-black/20">
                      {["Descripción", "Unidad", "Precio Comercial ($)", "Rendimiento", "Costo Unit. ($/UO)", ""].map(h => (
                        <th key={h} className="px-3 py-2 text-left font-black text-[9px] text-slate-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(calc.materiales ?? partida.materiales).map(m => (
                      <tr key={m.id} className="border-b border-white/5">
                        <td className="px-3 py-2"><input value={m.descripcion} onChange={e => updateMat(m.id, { descripcion: e.target.value })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-full focus:outline-none" /></td>
                        <td className="px-3 py-2"><input value={m.unidad} onChange={e => updateMat(m.id, { unidad: e.target.value })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-16 focus:outline-none" /></td>
                        <td className="px-3 py-2"><input type="number" value={m.precioComercial} onChange={e => updateMat(m.id, { precioComercial: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-28 focus:outline-none text-right" /></td>
                        <td className="px-3 py-2"><input type="number" step="0.01" value={m.rendimiento} onChange={e => updateMat(m.id, { rendimiento: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-20 focus:outline-none text-right" /></td>
                        <td className="px-3 py-2 text-cyan-300 font-mono font-black">$ {(m.costoUnitario ?? 0).toFixed(0)}</td>
                        <td className="px-3 py-2"><button onClick={() => removeMat(m.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={10} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mano de Obra */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-orange-400">Mano de Obra + Leyes Sociales ({(LEYES_SOCIALES_PCT * 100).toFixed(0)}%) — Σ ${moCost.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}/{partida.unidad}</p>
                  <button onClick={addMO} className="flex items-center gap-1 px-2 py-1 bg-orange-600/20 border border-orange-500/20 rounded text-[9px] font-black text-orange-300 hover:bg-orange-600/30 transition-colors">
                    <Plus size={10} /> MO
                  </button>
                </div>
                <table className="w-full table-enterprise">
                  <thead>
                    <tr className="bg-black/20">
                      {["Cargo", "Sueldo Diario ($)", "Rendimiento (UO/día)", "Costo+LS ($/UO)", ""].map(h => (
                        <th key={h} className="px-3 py-2 text-left font-black text-[9px] text-slate-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(calc.manoObra ?? partida.manoObra).map(m => (
                      <tr key={m.id} className="border-b border-white/5">
                        <td className="px-3 py-2"><input value={m.cargo} onChange={e => updateMO(m.id, { cargo: e.target.value })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-full focus:outline-none" /></td>
                        <td className="px-3 py-2"><input type="number" value={m.sueldoDiarioCLP} onChange={e => updateMO(m.id, { sueldoDiarioCLP: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-28 focus:outline-none text-right" /></td>
                        <td className="px-3 py-2"><input type="number" step="0.1" value={m.rendimientoDiario} onChange={e => updateMO(m.id, { rendimientoDiario: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-24 focus:outline-none text-right" /></td>
                        <td className="px-3 py-2 text-orange-300 font-mono font-black">$ {(m.costoUnitario ?? 0).toFixed(0)}</td>
                        <td className="px-3 py-2"><button onClick={() => removeMO(m.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={10} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Herramientas */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-purple-400">Herramientas / Equipos — Σ ${herrCost.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}/{partida.unidad}</p>
                  <button onClick={addHerr} className="flex items-center gap-1 px-2 py-1 bg-purple-600/20 border border-purple-500/20 rounded text-[9px] font-black text-purple-300 hover:bg-purple-600/30 transition-colors">
                    <Plus size={10} /> Herramienta
                  </button>
                </div>
                <table className="w-full table-enterprise">
                  <thead>
                    <tr className="bg-black/20">
                      {["Descripción", "Precio Herramienta ($)", "Factor Desgaste", "Costo Unit. ($/UO)", ""].map(h => (
                        <th key={h} className="px-3 py-2 text-left font-black text-[9px] text-slate-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(calc.herramientas ?? partida.herramientas).map(h => (
                      <tr key={h.id} className="border-b border-white/5">
                        <td className="px-3 py-2"><input value={h.descripcion} onChange={e => updateHerr(h.id, { descripcion: e.target.value })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-full focus:outline-none" /></td>
                        <td className="px-3 py-2"><input type="number" value={h.precioHerramienta} onChange={e => updateHerr(h.id, { precioHerramienta: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-28 focus:outline-none text-right" /></td>
                        <td className="px-3 py-2"><input type="number" step="0.001" value={h.factorDesgaste} onChange={e => updateHerr(h.id, { factorDesgaste: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-24 focus:outline-none text-right" /></td>
                        <td className="px-3 py-2 text-purple-300 font-mono font-black">$ {(h.costoUnitario ?? 0).toFixed(0)}</td>
                        <td className="px-3 py-2"><button onClick={() => removeHerr(h.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={10} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Resumen APU */}
              <div className="bg-black/30 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-[9px] text-cyan-400 font-bold uppercase mb-0.5">Materiales</p>
                  <p className="text-sm font-black text-cyan-200">$ {matCost.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}</p>
                  <p className="text-[8px] text-slate-500">{pctMat.toFixed(0)}% del PU</p>
                </div>
                <div>
                  <p className="text-[9px] text-orange-400 font-bold uppercase mb-0.5">MO + Leyes Soc.</p>
                  <p className="text-sm font-black text-orange-200">$ {moCost.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}</p>
                  <p className="text-[8px] text-slate-500">{pctMO.toFixed(0)}% del PU · LS {(LEYES_SOCIALES_PCT * 100).toFixed(0)}%</p>
                </div>
                <div>
                  <p className="text-[9px] text-purple-400 font-bold uppercase mb-0.5">Herramientas</p>
                  <p className="text-sm font-black text-purple-200">$ {herrCost.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}</p>
                  <p className="text-[8px] text-slate-500">{pctHerr.toFixed(0)}% del PU</p>
                </div>
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
                  <p className="text-[9px] text-emerald-400 font-bold uppercase mb-0.5">P. Unitario</p>
                  <p className="text-base font-black text-emerald-200">$ {pu.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}/{partida.unidad}</p>
                  <p className="text-[8px] text-slate-500">Total: $ {total.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function APUPage() {
  const [partidas, setPartidas] = useState<APUDetallado[]>([
    partidaVacia(1),
  ]);
  const [capituloFiltro, setCapituloFiltro] = useState("1");
  const [pickerOpen, setPickerOpen] = useState(false);

  // ── Persistencia por proyecto activo ────────────────────────────────────────
  const { proyectoId } = useProyectoActivo();

  // Cargar APUs guardadas cuando se identifica el proyecto
  useEffect(() => {
    if (!proyectoId) return;
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_apu`);
      if (!raw) return;
      const { partidas: saved } = JSON.parse(raw) as { partidas?: APUDetallado[] };
      if (Array.isArray(saved) && saved.length > 0)
        startTransition(() => setPartidas(saved));
    } catch { /* ignore */ }
  }, [proyectoId]);

  // Guardar en cada cambio
  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(
        `proyecto_${proyectoId}_apu`,
        JSON.stringify({ partidas, savedAt: Date.now() })
      );
    } catch { /* quota exceeded */ }
  }, [partidas, proyectoId]);

  const totalesGlobal = useMemo(() => {
    const calcds = partidas.map(p => APUEngine.calcularAPUDetallado(p));
    const costoDirecto = calcds.reduce((s, c) => s + (c.totalNeto ?? 0), 0);
    return { costoDirecto, n: partidas.length };
  }, [partidas]);

  const addPartida = () => startTransition(() => setPartidas(prev => [...prev, partidaVacia(prev.length + 1)]));
  const removePartida = (id: string) => startTransition(() => setPartidas(prev => prev.filter(p => p.id !== id)));
  const updatePartida = (p: APUDetallado) => startTransition(() => setPartidas(prev => prev.map(x => x.id === p.id ? p : x)));

  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(16, 185, 129); doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("ANÁLISIS DE PRECIOS UNITARIOS (APU)", 105, 30, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("NCh 1156 (Estructuración presupuesto) · NCh 353 (Leyes Sociales 20%)", 105, 40, { align: "center" });

    let y = 55;
    for (const p of partidas) {
      const c = APUEngine.calcularAPUDetallado(p);
      doc.setFontSize(10); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text(`${p.codigo} — ${p.descripcion} (${p.unidad})`, 14, y); y += 6;

      autoTable(doc, {
        startY: y,
        head: [["Ítem", "Descripción", "Precio/Rend.", "Costo Unit."]],
        body: [
          ...c.materiales.map(m => ["Material", m.descripcion, `$${m.precioComercial}/rend.${m.rendimiento}`, `$${(m.costoUnitario ?? 0).toFixed(0)}`]),
          ...c.manoObra.map(m => ["MO+LS", m.cargo, `$${m.sueldoDiarioCLP}/rend.${m.rendimientoDiario}`, `$${(m.costoUnitario ?? 0).toFixed(0)}`]),
          ...c.herramientas.map(h => ["Herr.", h.descripcion, `fac.${h.factorDesgaste}`, `$${(h.costoUnitario ?? 0).toFixed(0)}`]),
          ["", "", "PRECIO UNITARIO =", `$${(c.precioUnitario ?? 0).toFixed(0)}`],
          ["", `Cantidad: ${p.cantidad} ${p.unidad}`, "TOTAL NETO =", `$${(c.totalNeto ?? 0).toFixed(0)}`],
        ],
        styles: { fontSize: 7, textColor: [30, 30, 40] },
        headStyles: { fillColor: [4, 78, 44], textColor: [255, 255, 255] },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;
      if (y > 240) { doc.addPage(); y = 20; }
    }

    doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(255, 255, 255);
    doc.text(`COSTO DIRECTO TOTAL: $${totalesGlobal.costoDirecto.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`, 14, y + 10);
    doc.save("APU_Detallado.pdf");
  };

  return (
    <div className="min-h-screen text-slate-100 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/herramientas" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"><ChevronLeft size={18} /></Link>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tighter text-slate-100 flex items-center gap-3">
              <span className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center"><Calculator size={18} className="text-emerald-400" /></span>
              APU Detallado
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">NCh 1156 — Análisis de Precios Unitarios · Leyes Sociales 20% (NCh 353)</p>
          </div>
        </div>
        <button onClick={exportarPDF} className="btn-primary">
          <FileDown size={14} /> Exportar PDF
        </button>
      </div>

      {/* KPIs globales */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="kpi-card p-4">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Partidas</p>
          <p className="text-2xl font-black text-slate-100">{totalesGlobal.n}</p>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 col-span-2">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Costo Directo Total</p>
          <p className="text-2xl font-black text-emerald-300">
            $ {totalesGlobal.costoDirecto.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}
          </p>
          <p className="text-[9px] text-slate-500 mt-0.5">Materiales + MO (+ LS 20%) + Herramientas</p>
        </div>
      </div>

      {/* Capítulos NCh 1156 */}
      <div className="card-enterprise p-4 mb-4">
        <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-2">Capítulos NCh 1156 — Clasificación de partidas</p>
        <div className="flex gap-2 flex-wrap">
          {CAPITULOS_NCH1156.map(c => (
            <button
              key={c.id}
              onClick={() => setCapituloFiltro(c.id)}
              className={cn("px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider border transition-colors", capituloFiltro === c.id ? "bg-emerald-600/30 border-emerald-500/40 text-emerald-300" : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200")}
            >
              {c.id}. {c.nombre}
            </button>
          ))}
        </div>
        <p className="text-[8px] text-slate-600 mt-2">El código de cada partida debe comenzar con el número del capítulo (ej: 1.1, 2.3, 3.2...)</p>
      </div>

      {/* Lista de partidas */}
      {partidas.map(p => (
        <PartidaCard key={p.id} partida={p} onUpdate={updatePartida} onRemove={() => removePartida(p.id)} />
      ))}

      {/* Botones de acción */}
      <div className="flex gap-3">
        <button
          onClick={addPartida}
          className="flex-1 flex items-center justify-center gap-2 px-5 py-4 bg-emerald-600/10 border border-emerald-500/20 border-dashed rounded-2xl hover:bg-emerald-600/20 transition-colors text-emerald-400 text-[11px] font-black uppercase tracking-wider"
        >
          <Plus size={14} /> Agregar Partida APU
        </button>
        <button
          onClick={() => setPickerOpen(true)}
          className="flex items-center justify-center gap-2 px-5 py-4 bg-blue-600/10 border border-blue-500/20 border-dashed rounded-2xl hover:bg-blue-600/20 transition-colors text-blue-400 text-[11px] font-black uppercase tracking-wider"
          title="Importar APU pre-calculado del Catálogo Maestro (Edificio Ñuñoa 2024)"
        >
          <BookOpen size={14} /> Desde Catálogo
        </button>
      </div>

      {/* Picker del catálogo maestro */}
      {pickerOpen && (
        <CatalogoPicker
          mode="apu"
          onSelectAPU={(apu) => {
            startTransition(() => setPartidas((prev) => [...prev, apu]));
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
