"use client";

/**
 * PLANILLA DE CUBICACIONES — Medición de Obras
 * Motor: cubicacion.ts — NCh 353 / NCh 1156
 * Plantillas: Vivienda 1 piso, Edificio tipo, Bodega industrial
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown, Activity,
  ChevronDown, ChevronUp, Ruler,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  CubicacionEngine, type ParametrosCubicacion, type TipoElement,
} from "@/lib/engines/cubicacion";

// ─── Tipos UI ────────────────────────────────────────────────────────────────

interface FilaCubicacion {
  id: string;
  params: ParametrosCubicacion;
  capitulo: string;
  descripcionCustom?: string;
}

const TIPOS_OPTIONS: { value: TipoElement; label: string; unidad: string }[] = [
  { value: "losa_hormigon",              label: "Losa Maciza",              unidad: "m³" },
  { value: "viga_hormigon",              label: "Viga Hormigón",            unidad: "m³" },
  { value: "pilar_hormigon",             label: "Pilar Hormigón",           unidad: "m³" },
  { value: "fundacion_corrida",          label: "Fundación Corrida",        unidad: "m³" },
  { value: "zapata",                     label: "Zapata Aislada",           unidad: "m³" },
  { value: "albanileria_ladrillo",       label: "Albañilería Ladrillo",     unidad: "m²" },
  { value: "albanileria_bloque",         label: "Albañilería Bloque",       unidad: "m²" },
  { value: "revestimiento_ceramico",     label: "Revestimiento Cerámico",   unidad: "m²" },
  { value: "revestimiento_pintura",      label: "Pintura / Revestimiento",  unidad: "m²" },
  { value: "movimiento_tierra_excavacion", label: "Excavación",             unidad: "m³" },
  { value: "movimiento_tierra_relleno",  label: "Relleno Compactado",       unidad: "m³" },
  { value: "techumbre_inclinada",        label: "Cubierta Inclinada",       unidad: "m²" },
  { value: "moldaje",                    label: "Moldaje Madera",           unidad: "m²" },
];

const CAPITULOS = ["0. Obras Previas", "1. Obra Gruesa", "2. Terminaciones", "3. Instalaciones", "4. Complementarias"];

function uid() { return Math.random().toString(36).slice(2, 9); }

function filaVacia(): FilaCubicacion {
  return {
    id: uid(),
    params: { tipo: "losa_hormigon", largo: 5, ancho: 4, alto: 0.15, calcularArmadura: true, factorMerma: 0.05 },
    capitulo: "1. Obra Gruesa",
  };
}

function fromPlantilla(params: ParametrosCubicacion[], capituloDef: string): FilaCubicacion[] {
  return params.map(p => ({
    id: uid(),
    params: { ...p, factorMerma: 0.05 },
    capitulo: capituloDef,
  }));
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function CubicacionesPage() {
  const [nombre, setNombre] = useState("Proyecto Cubicación");
  const [filas, setFilas] = useState<FilaCubicacion[]>([filaVacia()]);
  const [memoriaVisible, setMemoriaVisible] = useState(false);
  const [supPlantilla, setSupPlantilla] = useState(80);

  const resultados = useMemo(() =>
    filas.map(f => ({ ...f, result: CubicacionEngine.calcular(f.params) })),
    [filas]
  );

  const addFila = () => startTransition(() => setFilas(prev => [...prev, filaVacia()]));
  const removeFila = (id: string) => startTransition(() => setFilas(prev => prev.filter(f => f.id !== id)));
  const updateFila = (id: string, patch: Partial<FilaCubicacion>) => {
    startTransition(() => setFilas(prev => prev.map(f => f.id === id ? { ...f, ...patch } : f)));
  };
  const updateParams = (id: string, patch: Partial<ParametrosCubicacion>) => {
    startTransition(() => setFilas(prev => prev.map(f =>
      f.id === id ? { ...f, params: { ...f.params, ...patch } } : f
    )));
  };

  const cargarPlantilla = (tipo: "vivienda" | "edificio" | "bodega") => {
    let filasnuevas: FilaCubicacion[] = [];
    if (tipo === "vivienda") {
      filasnuevas = fromPlantilla(CubicacionEngine.plantillaVivienda1Piso(supPlantilla), "1. Obra Gruesa");
    } else if (tipo === "edificio") {
      filasnuevas = fromPlantilla(CubicacionEngine.plantillaEdificioPisoTipo(supPlantilla), "1. Obra Gruesa");
    } else {
      const l = Math.sqrt(supPlantilla); const a = l;
      filasnuevas = fromPlantilla(CubicacionEngine.plantillaBodegaIndustrial(l * 2, a), "0. Obras Previas");
    }
    startTransition(() => setFilas(filasnuevas));
  };

  const exportarPDF = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 297, 210, "F");
    doc.setTextColor(139, 92, 246); doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("PLANILLA DE CUBICACIONES", 148.5, 28, { align: "center" });
    doc.setTextColor(255, 255, 255); doc.setFontSize(10);
    doc.text(`Proyecto: ${nombre}`, 148.5, 40, { align: "center" });
    doc.setFontSize(7); doc.setTextColor(148, 163, 184);
    doc.text("NCh 353 (Mermas) · NCh 1156 (Estructura presupuesto) · Manual INN", 148.5, 47, { align: "center" });

    autoTable(doc, {
      startY: 56,
      head: [["Capítulo", "Descripción", "Unidad", "Cantidad Neta", "Merma (%)", "Cantidad Total"]],
      body: resultados.map(r => [
        r.capitulo,
        r.result.descripcion,
        r.result.unidad,
        r.result.cantidadNeta.toFixed(3),
        `${(r.result.factorMerma * 100).toFixed(0)}%`,
        r.result.cantidadTotal.toFixed(3),
      ]),
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [70, 30, 120], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 240, 255] },
    });
    doc.save(`Cubicaciones_${nombre.replace(/\s/g, "_")}.pdf`);
  };

  return (
    <div className="min-h-screen text-slate-100 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/herramientas" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"><ChevronLeft size={18} /></Link>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tighter text-slate-100 flex items-center gap-3">
              <span className="w-8 h-8 bg-purple-500/20 rounded-lg flex items-center justify-center"><Ruler size={18} className="text-purple-400" /></span>
              Planilla de Cubicaciones
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">NCh 353 (Mermas) · NCh 1156 · Hormigón / Albañilería / Revestimientos / Techumbre</p>
          </div>
        </div>
        <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors">
          <FileDown size={14} /> Exportar PDF
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Ítems</p>
          <p className="text-2xl font-black text-slate-100">{filas.length}</p>
        </div>
        <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Subitems generados</p>
          <p className="text-2xl font-black text-purple-300">{resultados.reduce((s, r) => s + (r.result.subitems?.length ?? 0), 0)}</p>
          <p className="text-[9px] text-slate-600">Armadura, ladrillos, mortero...</p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold text-slate-500 uppercase">Nombre del Proyecto</label>
          <input value={nombre} onChange={e => setNombre(e.target.value)} className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-purple-500/50" />
        </div>
      </div>

      {/* Plantillas */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-4">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3">Plantillas Tipológicas — Carga Automática de Ítems</p>
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] text-slate-500 uppercase font-bold">Superficie (m²)</label>
            <input type="number" min={20} value={supPlantilla} onChange={e => setSupPlantilla(Number(e.target.value))} className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs w-24 focus:outline-none" />
          </div>
          {[
            { key: "vivienda", label: "Vivienda 1 Piso", color: "bg-cyan-600/20 border-cyan-500/20 text-cyan-300" },
            { key: "edificio", label: "Edificio Piso Tipo", color: "bg-blue-600/20 border-blue-500/20 text-blue-300" },
            { key: "bodega", label: "Bodega Industrial", color: "bg-orange-600/20 border-orange-500/20 text-orange-300" },
          ].map(p => (
            <button key={p.key} onClick={() => cargarPlantilla(p.key as "vivienda" | "edificio" | "bodega")} className={cn("flex items-center gap-2 px-4 py-2 border rounded-xl text-[10px] font-black uppercase tracking-wider hover:opacity-80 transition-opacity", p.color)}>
              <Plus size={12} /> {p.label}
            </button>
          ))}
        </div>
        <p className="text-[8px] text-slate-600 mt-2">Las plantillas sobrescriben los ítems actuales. Guarda tu trabajo primero.</p>
      </div>

      {/* Tabla de cubicación */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-4">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-300">Ítems de Cubicación</h2>
          <button onClick={addFila} className="flex items-center gap-2 px-3 py-2 bg-purple-600/20 border border-purple-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-purple-300 hover:bg-purple-600/30 transition-colors">
            <Plus size={12} /> Agregar Ítem
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[10px]">
            <thead>
              <tr className="bg-black/20">
                {["Capítulo", "Tipo Elemento", "Largo (m)", "Ancho (m)", "Alto (m)", "Vanos (m²)", "Pend. °/ Esp. cm", "Arm.", "Descripción", "Unid.", "Qty. Neta", "Merma", "Qty. Total", ""].map(h => (
                  <th key={h} className="px-2 py-3 text-left font-black text-[8px] text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultados.map(r => (
                <React.Fragment key={r.id}>
                  <tr className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-2 py-2">
                      <select value={r.capitulo} onChange={e => updateFila(r.id, { capitulo: e.target.value })} className="bg-slate-900 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 focus:outline-none w-32">
                        {CAPITULOS.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <select value={r.params.tipo} onChange={e => updateParams(r.id, { tipo: e.target.value as TipoElement })} className="bg-slate-900 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 focus:outline-none w-36">
                        {TIPOS_OPTIONS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input type="number" step="0.1" value={r.params.largo ?? ""} onChange={e => updateParams(r.id, { largo: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 w-14 focus:outline-none text-center" />
                    </td>
                    <td className="px-2 py-2">
                      <input type="number" step="0.1" value={r.params.ancho ?? ""} onChange={e => updateParams(r.id, { ancho: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 w-14 focus:outline-none text-center" />
                    </td>
                    <td className="px-2 py-2">
                      <input type="number" step="0.01" value={r.params.alto ?? ""} onChange={e => updateParams(r.id, { alto: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 w-14 focus:outline-none text-center" />
                    </td>
                    <td className="px-2 py-2">
                      <input type="number" step="0.1" value={r.params.areaVanos ?? 0} onChange={e => updateParams(r.id, { areaVanos: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 w-14 focus:outline-none text-center" />
                    </td>
                    <td className="px-2 py-2">
                      {r.params.tipo === "techumbre_inclinada"
                        ? <input type="number" value={r.params.anguloGrados ?? 20} onChange={e => updateParams(r.id, { anguloGrados: Number(e.target.value) })} className="bg-white/5 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 w-14 focus:outline-none text-center" placeholder="°" />
                        : r.params.tipo.includes("albanileria")
                          ? <select value={r.params.espesorCm ?? 12} onChange={e => updateParams(r.id, { espesorCm: Number(e.target.value) })} className="bg-slate-900 border border-white/10 rounded px-1 py-0.5 text-[8px] text-slate-200 focus:outline-none w-14">
                              {[12, 20, 25].map(v => <option key={v} value={v}>{v}cm</option>)}
                            </select>
                          : <span className="text-slate-700">—</span>
                      }
                    </td>
                    <td className="px-2 py-2 text-center">
                      {r.params.tipo.includes("hormigon") || r.params.tipo === "fundacion_corrida" || r.params.tipo === "zapata"
                        ? <input type="checkbox" checked={r.params.calcularArmadura ?? false} onChange={e => updateParams(r.id, { calcularArmadura: e.target.checked })} className="accent-purple-500" />
                        : <span className="text-slate-700">—</span>
                      }
                    </td>
                    <td className="px-2 py-2 text-slate-300 whitespace-nowrap">{r.result.descripcion}</td>
                    <td className="px-2 py-2 text-purple-300 font-mono">{r.result.unidad}</td>
                    <td className="px-2 py-2 text-slate-200 font-mono font-black">{r.result.cantidadNeta.toFixed(3)}</td>
                    <td className="px-2 py-2 text-amber-400 font-mono">{(r.result.factorMerma * 100).toFixed(0)}%</td>
                    <td className="px-2 py-2 text-purple-200 font-mono font-black">{r.result.cantidadTotal.toFixed(3)}</td>
                    <td className="px-2 py-2">
                      <button onClick={() => removeFila(r.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={11} /></button>
                    </td>
                  </tr>
                  {/* Subitems (armadura, ladrillos, etc.) */}
                  {(r.result.subitems ?? []).map((sub, si) => (
                    <tr key={`${r.id}-sub-${si}`} className="border-b border-white/3 bg-purple-950/20">
                      <td className="px-2 py-1.5 pl-6 text-slate-600 text-[8px]" colSpan={8}>↳ Subítem</td>
                      <td className="px-2 py-1.5 text-slate-400 text-[8px]">{sub.descripcion}</td>
                      <td className="px-2 py-1.5 text-purple-400 font-mono text-[8px]">{sub.unidad}</td>
                      <td className="px-2 py-1.5 text-slate-300 font-mono font-black text-[8px]">{sub.cantidad.toFixed(1)}</td>
                      <td colSpan={3} />
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Memoria */}
      <button onClick={() => setMemoriaVisible(v => !v)} className="w-full flex items-center justify-between px-5 py-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/8 transition-colors mb-4">
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400"><Activity size={14} className="text-purple-400" /> Memoria de Cálculo</span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      <AnimatePresence>
        {memoriaVisible && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="bg-black/30 border border-white/10 rounded-2xl p-5 space-y-3 font-mono text-[10px]">
              <p className="text-purple-400 font-black uppercase">Fórmulas aplicadas:</p>
              <p className="text-slate-300">Hormigón: V = L × A × H (m³) | Merma 5%</p>
              <p className="text-slate-300">Armadura: kg = V_hormi × factor_kg/m³ (losa=85, viga=120, pilar=150)</p>
              <p className="text-slate-300">Albañilería: Área = L × H − Vanos | Ladrillos = Área × un/m² (12cm=33, 20cm=25)</p>
              <p className="text-slate-300">Techumbre: A_inclin = A_planta / cos(ángulo) | Merma 5%</p>
              <p className="text-slate-300">Movimiento tierra: V_esponjado = V_neto × factor_esp (default 1.20)</p>
              <p className="text-slate-300">Moldaje: Sup_contacto × 1.10 (reutilización)</p>
              <p className="text-[8px] text-slate-600 mt-2">Normativa: NCh 353 (Mermas 5-10%) · NCh 1156 (Estructura) · Manual INN Medición</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
