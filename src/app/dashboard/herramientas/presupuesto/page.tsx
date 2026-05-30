"use client";

/**
 * PRESUPUESTO MAESTRO — Cierre Financiero NCh 1156
 * Capítulos + partidas + CD + GG + Utilidad + Imprevistos + IVA 19%
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown, Activity,
  ChevronDown, ChevronUp, BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { type PartidaAPU, type ConfiguracionCierre } from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";

// ─── Tipos ──────────────────────────────────────────────────────────────────

interface Capitulo {
  id: string;
  nombre: string;
  partidas: PartidaAPU[];
}

function uid() { return Math.random().toString(36).slice(2, 9); }
function fmt(n: number) { return "$ " + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

function nuevaPartida(capitulo: string): PartidaAPU {
  return {
    id: uid(),
    codigo: `${capitulo}.1`,
    descripcion: "Nueva partida",
    unidad: "m2",
    cantidad: 1,
    precioUnitario: 0,
    totalNeto: 0,
  };
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function PresupuestoPage() {
  const [nombreProyecto, setNombreProyecto] = useState("Proyecto sin nombre");
  const [mandante, setMandante] = useState("Mandante");
  const [contratista, setContratista] = useState("Contratista");
  const [fecha, setFecha] = useState(new Date().toLocaleDateString("es-CL"));

  const [capitulos, setCapitulos] = useState<Capitulo[]>(() =>
    CAPITULOS_NCH1156.map(c => ({
      id: c.id,
      nombre: c.nombre,
      partidas: [],
    }))
  );

  const [cierre, setCierre] = useState<ConfiguracionCierre>({
    gastosGeneralesPct: 12,
    utilidadPct: 8,
    imprevistosPct: 3,
  });

  const [openCapitulos, setOpenCapitulos] = useState<Set<string>>(new Set(["1"]));
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  // ─── Cálculos ──────────────────────────────────────────────────────────────
  const resumen = useMemo(() => {
    const calcCapitulos = capitulos.map(cap => {
      const partidas = cap.partidas.map(p => ({
        ...p,
        totalNeto: p.cantidad * p.precioUnitario,
      }));
      const subtotal = partidas.reduce((s, p) => s + (p.totalNeto ?? 0), 0);
      return { ...cap, partidas, subtotal };
    });

    const costoDirecto = calcCapitulos.reduce((s, c) => s + c.subtotal, 0);
    const gg = costoDirecto * cierre.gastosGeneralesPct / 100;
    const util = costoDirecto * cierre.utilidadPct / 100;
    const impr = costoDirecto * cierre.imprevistosPct / 100;
    const subtotalNeto = costoDirecto + gg + util + impr;
    const iva = subtotalNeto * 0.19;
    const total = subtotalNeto + iva;
    return { calcCapitulos, costoDirecto, gg, util, impr, subtotalNeto, iva, total };
  }, [capitulos, cierre]);

  // ─── Handlers ──────────────────────────────────────────────────────────────
  const toggleCapitulo = (id: string) => {
    setOpenCapitulos(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const addPartida = (capId: string) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? { ...c, partidas: [...c.partidas, nuevaPartida(capId)] } : c
    )));
  };

  const removePartida = (capId: string, pid: string) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? { ...c, partidas: c.partidas.filter(p => p.id !== pid) } : c
    )));
  };

  const updatePartida = (capId: string, pid: string, patch: Partial<PartidaAPU>) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? {
        ...c,
        partidas: c.partidas.map(p => {
          if (p.id !== pid) return p;
          const merged = { ...p, ...patch };
          return { ...merged, totalNeto: merged.cantidad * merged.precioUnitario };
        }),
      } : c
    )));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });

    // Portada
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(245, 158, 11); doc.setFontSize(20); doc.setFont("helvetica", "bold");
    doc.text("PRESUPUESTO OFICIAL DE OBRA", 105, 50, { align: "center" });
    doc.setTextColor(255, 255, 255); doc.setFontSize(14);
    doc.text(nombreProyecto, 105, 65, { align: "center" });
    doc.setFontSize(9); doc.setTextColor(148, 163, 184);
    doc.text(`Mandante: ${mandante}  |  Contratista: ${contratista}`, 105, 78, { align: "center" });
    doc.text(`Fecha: ${fecha}  |  Normativa: NCh 1156`, 105, 86, { align: "center" });
    doc.setFontSize(12); doc.setTextColor(245, 158, 11);
    doc.text(`TOTAL PRESUPUESTO: ${fmt(resumen.total)}`, 105, 102, { align: "center" });

    // Tablas por capítulo
    doc.addPage();
    let y = 20;
    for (const cap of resumen.calcCapitulos) {
      if (cap.partidas.length === 0) continue;
      doc.setFontSize(10); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text(`CAPÍTULO ${cap.id}: ${cap.nombre.toUpperCase()}`, 14, y); y += 5;
      autoTable(doc, {
        startY: y,
        head: [["Código", "Descripción", "Unidad", "Cantidad", "P. Unitario ($)", "Total Neto ($)"]],
        body: cap.partidas.map(p => [
          p.codigo, p.descripcion, p.unidad,
          p.cantidad.toLocaleString("es-CL"),
          p.precioUnitario.toFixed(0),
          (p.totalNeto ?? 0).toFixed(0),
        ]),
        foot: [["", "", "", "", "SUBTOTAL CAPÍTULO:", cap.subtotal.toFixed(0)]],
        styles: { fontSize: 8, textColor: [30, 30, 40] },
        headStyles: { fillColor: [100, 80, 5], textColor: [255, 255, 255] },
        footStyles: { fillColor: [255, 240, 180], fontStyle: "bold", textColor: [40, 30, 5] },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;
      if (y > 240) { doc.addPage(); y = 20; }
    }

    // Cierre financiero
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(255, 255, 255);
    doc.text("CIERRE FINANCIERO", 14, y);
    autoTable(doc, {
      startY: y + 5,
      body: [
        ["COSTO DIRECTO (CD)", fmt(resumen.costoDirecto)],
        [`Gastos Generales (${cierre.gastosGeneralesPct}% CD)`, fmt(resumen.gg)],
        [`Utilidad (${cierre.utilidadPct}% CD)`, fmt(resumen.util)],
        [`Imprevistos (${cierre.imprevistosPct}% CD)`, fmt(resumen.impr)],
        ["SUBTOTAL NETO", fmt(resumen.subtotalNeto)],
        ["IVA 19%", fmt(resumen.iva)],
        ["TOTAL PRESUPUESTO", fmt(resumen.total)],
      ],
      styles: { fontSize: 9, textColor: [30, 30, 40] },
      columnStyles: { 0: { fontStyle: "bold" }, 1: { halign: "right" } },
      alternateRowStyles: { fillColor: [245, 248, 230] },
    });

    doc.save(`Presupuesto_${nombreProyecto.replace(/\s/g, "_")}.pdf`);
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen text-slate-100 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/herramientas" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"><ChevronLeft size={18} /></Link>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tighter text-slate-100 flex items-center gap-3">
              <span className="w-8 h-8 bg-amber-500/20 rounded-lg flex items-center justify-center"><BarChart3 size={18} className="text-amber-400" /></span>
              Presupuesto Maestro
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">NCh 1156 — CD + GG + Utilidad + Imprevistos + IVA 19%</p>
          </div>
        </div>
        <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors">
          <FileDown size={14} /> Exportar PDF
        </button>
      </div>

      {/* KPIs cierre */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[
          { label: "Costo Directo", value: fmt(resumen.costoDirecto), color: "text-slate-100" },
          { label: "GG + Utilidad + Impr.", value: fmt(resumen.gg + resumen.util + resumen.impr), color: "text-amber-300" },
          { label: "Subtotal Neto", value: fmt(resumen.subtotalNeto), color: "text-slate-100" },
          { label: "TOTAL c/IVA", value: fmt(resumen.total), color: "text-emerald-300" },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
            <p className={cn("text-lg font-black truncate", color)}>{value}</p>
          </div>
        ))}
      </div>

      {/* Datos del proyecto */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-4">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4">Datos del Proyecto</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Nombre del Proyecto", val: nombreProyecto, set: setNombreProyecto },
            { label: "Mandante / Propietario", val: mandante, set: setMandante },
            { label: "Contratista / Empresa", val: contratista, set: setContratista },
            { label: "Fecha", val: fecha, set: setFecha },
          ].map(({ label, val, set }) => (
            <div key={label} className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase">{label}</label>
              <input value={val} onChange={e => set(e.target.value)} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500/50" />
            </div>
          ))}
        </div>
      </div>

      {/* Cierre financiero */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-4">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4">Parámetros Cierre Financiero</h2>
        <div className="grid grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Gastos Generales (%)</label>
            <input type="number" step="0.5" value={cierre.gastosGeneralesPct} onChange={e => setCierre(c => ({ ...c, gastosGeneralesPct: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Utilidad (%)</label>
            <input type="number" step="0.5" value={cierre.utilidadPct} onChange={e => setCierre(c => ({ ...c, utilidadPct: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold text-slate-500 uppercase">Imprevistos (%)</label>
            <input type="number" step="0.5" value={cierre.imprevistosPct} onChange={e => setCierre(c => ({ ...c, imprevistosPct: Number(e.target.value) }))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none" />
          </div>
        </div>
        {/* Tabla cierre */}
        <div className="mt-4 bg-black/20 rounded-xl overflow-hidden">
          <table className="w-full text-[10px]">
            <tbody>
              {[
                { label: "Costo Directo (CD)", val: resumen.costoDirecto, bold: false, color: "text-slate-200" },
                { label: `+ Gastos Generales (${cierre.gastosGeneralesPct}%)`, val: resumen.gg, bold: false, color: "text-amber-300" },
                { label: `+ Utilidad (${cierre.utilidadPct}%)`, val: resumen.util, bold: false, color: "text-amber-300" },
                { label: `+ Imprevistos (${cierre.imprevistosPct}%)`, val: resumen.impr, bold: false, color: "text-amber-300" },
                { label: "= Subtotal Neto", val: resumen.subtotalNeto, bold: true, color: "text-slate-100" },
                { label: "+ IVA 19%", val: resumen.iva, bold: false, color: "text-red-300" },
                { label: "= TOTAL PRESUPUESTO", val: resumen.total, bold: true, color: "text-emerald-300" },
              ].map(({ label, val, bold, color }) => (
                <tr key={label} className="border-b border-white/5">
                  <td className={cn("px-4 py-2", bold ? "font-black text-slate-200" : "text-slate-400")}>{label}</td>
                  <td className={cn("px-4 py-2 text-right font-mono font-black", color)}>{fmt(val)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Capítulos con partidas */}
      {capitulos.map(cap => {
        const capCalc = resumen.calcCapitulos.find(c => c.id === cap.id);
        const isOpen = openCapitulos.has(cap.id);
        return (
          <div key={cap.id} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-3">
            <div className="flex items-center justify-between px-5 py-4 cursor-pointer" onClick={() => toggleCapitulo(cap.id)}>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 bg-amber-500/20 rounded-lg flex items-center justify-center text-amber-400 font-black text-sm">{cap.id}</span>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest text-slate-200">{cap.nombre}</p>
                  <p className="text-[9px] text-slate-500">{cap.partidas.length} partida{cap.partidas.length !== 1 ? "s" : ""}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <p className="text-base font-black text-amber-300">{fmt(capCalc?.subtotal ?? 0)}</p>
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </div>
            <AnimatePresence>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="border-t border-white/10">
                    {cap.partidas.length === 0 ? (
                      <p className="px-5 py-4 text-slate-600 text-xs text-center">Sin partidas. Agrega partidas a este capítulo.</p>
                    ) : (
                      <table className="w-full text-[10px]">
                        <thead>
                          <tr className="bg-black/20">
                            {["Código", "Descripción", "Unidad", "Cantidad", "P. Unitario ($)", "Total Neto ($)", ""].map(h => (
                              <th key={h} className="px-3 py-2 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {cap.partidas.map(p => {
                            const pCalc = capCalc?.partidas.find(x => x.id === p.id);
                            return (
                              <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                                <td className="px-3 py-2">
                                  <input value={p.codigo} onChange={e => updatePartida(cap.id, p.id, { codigo: e.target.value })} className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-[9px] text-slate-300 w-14 focus:outline-none" />
                                </td>
                                <td className="px-3 py-2">
                                  <input value={p.descripcion} onChange={e => updatePartida(cap.id, p.id, { descripcion: e.target.value })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-48 focus:outline-none" />
                                </td>
                                <td className="px-3 py-2">
                                  <select value={p.unidad} onChange={e => updatePartida(cap.id, p.id, { unidad: e.target.value })} className="bg-slate-900 border border-white/10 rounded px-1 py-0.5 text-[9px] text-slate-200 focus:outline-none">
                                    {UNIDADES_MEDIDA.map(u => <option key={u} value={u}>{u}</option>)}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <input type="number" value={p.cantidad} onChange={e => updatePartida(cap.id, p.id, { cantidad: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-20 focus:outline-none text-right" />
                                </td>
                                <td className="px-3 py-2">
                                  <input type="number" value={p.precioUnitario} onChange={e => updatePartida(cap.id, p.id, { precioUnitario: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-2 py-0.5 text-[9px] text-slate-200 w-28 focus:outline-none text-right" />
                                </td>
                                <td className="px-3 py-2 text-amber-300 font-mono font-black">{fmt(pCalc?.totalNeto ?? 0)}</td>
                                <td className="px-3 py-2"><button onClick={() => removePartida(cap.id, p.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={11} /></button></td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="bg-amber-900/20 font-black">
                            <td colSpan={5} className="px-3 py-2 text-slate-400 text-[9px] uppercase">Subtotal Capítulo {cap.id}</td>
                            <td className="px-3 py-2 text-amber-300 font-mono">{fmt(capCalc?.subtotal ?? 0)}</td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    )}
                    <div className="px-5 py-3 border-t border-white/5">
                      <button onClick={() => addPartida(cap.id)} className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-400 hover:text-amber-300 transition-colors">
                        <Plus size={10} /> Agregar partida en Cap. {cap.id}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}

      {/* Nota normativa */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mt-2">
        <p className="text-[9px] text-slate-600 uppercase tracking-widest leading-relaxed">
          Normativa: NCh 1156 (Estructuración y presentación de presupuestos) · NCh 353 (Leyes Sociales) · IVA 19% (D.L. 825). Para importar partidas desde módulo APU, usa los precios unitarios calculados en la planilla APU Detallado.
        </p>
      </div>
    </div>
  );
}
