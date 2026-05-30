"use client";

/**
 * CUADRO DE CARGAS ELÉCTRICO — RIC Decreto 08 SEC Chile
 * Calculador completo: circuitos, conductores, protecciones, caída de tensión, ductos
 * Normativa: DS N°8/2019, Pliegos Técnicos RIC N°01–N°19
 */

import React, { useState, useMemo, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Zap, Plus, Trash2, ChevronLeft, AlertTriangle, CheckCircle2,
  FileDown, Activity, Gauge, Layers, Settings, Info,
  ShieldCheck, ToggleLeft, ToggleRight, ChevronDown, ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// ─── Tipos ──────────────────────────────────────────────────────────────────

type TipoCircuito = "ALUMBRADO" | "ENCHUFES" | "FUERZA" | "CLIMA" | "ESPECIAL";
type Fases = 1 | 3;

interface Circuito {
  id: string;
  nombre: string;
  tipo: TipoCircuito;
  potenciaW: number;
  cantidadCentros: number;
  longitudM: number;
  fases: Fases;
  // Calculados
  id_A: number;
  fp: number;
  seccionMm2: number;
  conductor: string;
  disyuntor: number;
  ducto: string;
  vdropPct: number;
  cumple: boolean;
  tierra_mm2: number;
}

interface ProyectoInfo {
  nombre: string;
  direccion: string;
  propietario: string;
  proyectista: string;
  fase: string;
  tension: number;
}

// ─── Constantes normativas ────────────────────────────────────────────────────

const RHO_COBRE = 0.021; // Ω·mm²/m — resistividad cobre a 20°C (RIC N°10)
const VD_MAX_PCT = 3.0;  // % caída tensión máx. circuito terminal (RIC N°10 Art. 5.3)
const VD_TOTAL_MAX = 5.0; // % caída tensión total (RIC N°10 Art. 5.3)

const SECCIONES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];
const AMPACIDAD: Record<number, number> = {
  1.5: 15, 2.5: 20, 4: 27, 6: 36, 10: 50, 16: 66, 25: 87, 35: 115, 50: 141,
};
const TIERRA: Record<number, number> = {
  1.5: 1.5, 2.5: 2.5, 4: 4, 6: 6, 10: 10, 16: 16, 25: 16, 35: 16, 50: 25,
};
const DISYUNTORES = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];
const DUCTOS: Record<string, number> = {
  "PVC 16mm": Math.PI * 6.5 ** 2,
  "PVC 20mm": Math.PI * 8.4 ** 2,
  "PVC 25mm": Math.PI * 10.8 ** 2,
  "PVC 32mm": Math.PI * 14.0 ** 2,
};
const FP: Record<TipoCircuito, number> = {
  ALUMBRADO: 0.93, ENCHUFES: 0.90, FUERZA: 0.85, CLIMA: 0.85, ESPECIAL: 0.90,
};
const MIN_SECCION: Record<TipoCircuito, number> = {
  ALUMBRADO: 1.5, ENCHUFES: 2.5, FUERZA: 2.5, CLIMA: 2.5, ESPECIAL: 2.5,
};

function uid(): string { return Math.random().toString(36).slice(2, 9); }

// ─── Motor de cálculo (RIC N°04, N°10) ───────────────────────────────────────

function calcularCircuito(c: Omit<Circuito, 'id_A'|'fp'|'seccionMm2'|'conductor'|'disyuntor'|'ducto'|'vdropPct'|'cumple'|'tierra_mm2'>): Circuito {
  const fp = FP[c.tipo];
  const V = c.fases === 3 ? 380 : 220;
  const Ksqrt = c.fases === 3 ? Math.sqrt(3) : 1;
  const potTotal = c.potenciaW * c.cantidadCentros;
  const id_A = potTotal / (V * Ksqrt * fp);  // RIC N°10 Art. 4.1

  let seccion = MIN_SECCION[c.tipo];
  let disyuntor = DISYUNTORES[0];
  let vdropPct = 999;
  let ducto = "PVC 32mm";

  for (const s of SECCIONES) {
    if (s < MIN_SECCION[c.tipo]) continue;
    const Iz = AMPACIDAD[s];
    const In = DISYUNTORES.find(d => d >= id_A && d <= Iz);
    if (!In) continue;

    // Caída de tensión: ΔV = ρ·L·I·2/S (mono) o ρ·L·I·√3/S (tri)  [RIC N°10 Fórmula 5.1]
    const factor = c.fases === 1 ? 2 : Math.sqrt(3);
    const vdrop = (RHO_COBRE * c.longitudM * id_A * factor) / s;
    const vdropP = (vdrop / V) * 100;

    if (vdropP <= VD_MAX_PCT) {
      seccion = s;
      disyuntor = In;
      vdropPct = vdropP;

      // Selección ducto (40% ocupación máx — RIC N°04 Art. 6.3)
      const numCond = c.fases === 3 ? 4 : 3; // Fase(s) + N + T
      const odCond = Math.sqrt(s) * 2.5 + 2;
      const areaCond = numCond * Math.PI * (odCond / 2) ** 2;
      const minArea = areaCond / 0.40;
      ducto = Object.entries(DUCTOS).find(([, a]) => a >= minArea)?.[0] ?? "PVC 32mm";
      break;
    }
  }

  const tierra_mm2 = TIERRA[seccion] ?? seccion;
  const cumple = vdropPct <= VD_MAX_PCT;

  return { ...c, id_A, fp, seccionMm2: seccion, conductor: "H07Z1-K", disyuntor, ducto, vdropPct, cumple, tierra_mm2 };
}

function circuitoVacio(fases: Fases = 1): Circuito {
  const base = { id: uid(), nombre: "Nuevo Circuito", tipo: "ENCHUFES" as TipoCircuito, potenciaW: 1500, cantidadCentros: 1, longitudM: 20, fases };
  return calcularCircuito(base);
}

// ─── Componentes auxiliares ───────────────────────────────────────────────────

const Tag = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={cn("inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded-full", ok ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300")}>
    {ok ? <CheckCircle2 size={9} /> : <AlertTriangle size={9} />}
    {children}
  </span>
);

const Field = ({ label, value, unit, sub }: { label: string; value: string | number; unit?: string; sub?: string }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{label}</span>
    <span className="text-sm font-black text-slate-100">{value}{unit && <span className="text-[10px] text-slate-400 ml-1">{unit}</span>}</span>
    {sub && <span className="text-[9px] text-slate-600">{sub}</span>}
  </div>
);

// ─── Página principal ─────────────────────────────────────────────────────────

export default function CuadroDeCargas() {
  const [proyecto, setProyecto] = useState<ProyectoInfo>({
    nombre: "Instalación Domiciliaria",
    direccion: "Dirección del Proyecto",
    propietario: "Propietario",
    proyectista: "Proyectista SEC",
    fase: "Monofásico 220V",
    tension: 220,
  });
  const [circuitos, setCircuitos] = useState<Circuito[]>([
    calcularCircuito({ id: uid(), nombre: "Alumbrado General", tipo: "ALUMBRADO", potenciaW: 100, cantidadCentros: 8, longitudM: 20, fases: 1 }),
    calcularCircuito({ id: uid(), nombre: "Enchufes Cocina", tipo: "ENCHUFES", potenciaW: 2000, cantidadCentros: 4, longitudM: 15, fases: 1 }),
    calcularCircuito({ id: uid(), nombre: "Ducha Eléctrica", tipo: "ESPECIAL", potenciaW: 3500, cantidadCentros: 1, longitudM: 18, fases: 1 }),
  ]);
  const [sistemaFases, setSistemaFases] = useState<Fases>(1);
  const [memoriaVisible, setMemoriaVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // ─── Totales ─────────────────────────────────────────────────────────────────
  const totales = useMemo(() => {
    const potenciaInst = circuitos.reduce((s, c) => s + c.potenciaW * c.cantidadCentros, 0);
    // Factor de demanda RIC N°04 Art. 4.4.1
    const demandada = potenciaInst <= 1000 ? potenciaInst : 1000 + (potenciaInst - 1000) * 0.50;
    const V = sistemaFases === 3 ? 380 : 220;
    const K = sistemaFases === 3 ? Math.sqrt(3) : 1;
    const Itotal = demandada / (V * K * 0.93);
    const BREAKERS_GEN = [25, 32, 40, 50, 63, 80, 100, 125, 160];
    const Iempalme = BREAKERS_GEN.find(b => b >= Itotal) ?? 160;
    const cumpleTotal = circuitos.every(c => c.cumple);
    return { potenciaInst, demandada, Itotal, Iempalme, cumpleTotal };
  }, [circuitos, sistemaFases]);

  // ─── Handlers ────────────────────────────────────────────────────────────────
  const addCircuito = () => {
    startTransition(() => setCircuitos(prev => [...prev, circuitoVacio(sistemaFases)]));
  };

  const removeCircuito = (id: string) => {
    startTransition(() => setCircuitos(prev => prev.filter(c => c.id !== id)));
  };

  const updateCircuito = (id: string, patch: Partial<Circuito>) => {
    startTransition(() => setCircuitos(prev => prev.map(c => {
      if (c.id !== id) return c;
      const merged = { ...c, ...patch };
      return calcularCircuito(merged);
    })));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const fecha = new Date().toLocaleDateString("es-CL");

    // Portada
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, 297, 210, "F");
    doc.setTextColor(226, 6, 19);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("CUADRO DE CARGAS ELÉCTRICO", 148.5, 50, { align: "center" });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text(`${proyecto.nombre}`, 148.5, 65, { align: "center" });
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(`Normativa: DS N°8/2019 — Pliegos Técnicos RIC N°01 al N°19 — SEC Chile`, 148.5, 80, { align: "center" });
    doc.text(`Proyectista: ${proyecto.proyectista}  |  Fecha: ${fecha}`, 148.5, 90, { align: "center" });
    doc.text(`Sistema: ${proyecto.fase}  |  Dirección: ${proyecto.direccion}`, 148.5, 98, { align: "center" });

    // Tabla de circuitos
    doc.addPage();
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.text("TABLA DE CIRCUITOS", 14, 18);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("Ref: RIC N°04 (Conductores), RIC N°05 (Protecciones), RIC N°10 (Caída de Tensión)", 14, 24);

    autoTable(doc, {
      startY: 28,
      head: [["N°", "Circuito", "Tipo", "P(W)", "Cant.", "L(m)", "Fases", "Id(A)", "Sección", "Conductor", "Disyuntor", "Diferencial", "Ducto", "ΔV%", "Estado"]],
      body: circuitos.map((c, i) => [
        i + 1,
        c.nombre,
        c.tipo,
        (c.potenciaW * c.cantidadCentros).toFixed(0),
        c.cantidadCentros,
        c.longitudM,
        c.fases === 1 ? "1Ø" : "3Ø",
        c.id_A.toFixed(2),
        `${c.seccionMm2} mm²`,
        c.conductor,
        `${c.disyuntor} A`,
        "30 mA",
        c.ducto,
        c.vdropPct.toFixed(2) + "%",
        c.cumple ? "✓ CUMPLE" : "✗ INFRACCIÓN",
      ]),
      styles: { fontSize: 7, cellPadding: 2, textColor: [30, 30, 40] },
      headStyles: { fillColor: [27, 54, 93], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 248, 255] },
      columnStyles: { 14: { fontStyle: "bold" } },
    });

    // Resumen
    const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 10;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(27, 54, 93);
    doc.text("RESUMEN GENERAL", 14, finalY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    doc.text(`Potencia Instalada Total: ${(totales.potenciaInst / 1000).toFixed(2)} kW`, 14, finalY + 8);
    doc.text(`Potencia Demandada (50% excedente): ${(totales.demandada / 1000).toFixed(2)} kW  |  Ref: RIC N°04 Art. 4.4.1`, 14, finalY + 14);
    doc.text(`Corriente de Empalme: ${totales.Itotal.toFixed(2)} A  →  Disyuntor General: ${totales.Iempalme} A`, 14, finalY + 20);
    doc.text(`Verificación Normativa: ${totales.cumpleTotal ? "TODOS LOS CIRCUITOS CUMPLEN" : "EXISTEN INFRACCIONES — REVISAR TABLA"}`, 14, finalY + 26);

    doc.save(`CuadroCargas_${proyecto.nombre.replace(/\s/g, "_")}.pdf`);
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen text-slate-100 pb-16">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/herramientas" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors">
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tighter text-slate-100 flex items-center gap-3">
              <span className="w-8 h-8 bg-yellow-500/20 rounded-lg flex items-center justify-center"><Zap size={18} className="text-yellow-400" /></span>
              Cuadro de Cargas Eléctrico
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">DS N°8/2019 — Pliegos Técnicos RIC N°01 al N°19 — SEC Chile</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSistemaFases(f => f === 1 ? 3 : 1)}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors"
          >
            {sistemaFases === 1 ? <ToggleLeft size={16} className="text-blue-400" /> : <ToggleRight size={16} className="text-emerald-400" />}
            {sistemaFases === 1 ? "Monofásico 220V" : "Trifásico 380V"}
          </button>
          <button
            onClick={exportarPDF}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors"
          >
            <FileDown size={14} />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Tarjetas de resumen */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Potencia Instalada", value: `${(totales.potenciaInst / 1000).toFixed(2)} kW`, sub: "Total nominal" },
          { label: "Potencia Demandada", value: `${(totales.demandada / 1000).toFixed(2)} kW`, sub: "Factor 50% excedente · RIC N°04" },
          { label: "Empalme Requerido", value: `${totales.Iempalme} A`, sub: sistemaFases === 1 ? "Monofásico 220V" : "Trifásico 380V" },
          { label: "Estado", value: totales.cumpleTotal ? "✓ CUMPLE" : "✗ REVISAR", sub: totales.cumpleTotal ? "Todos los circuitos OK" : "Hay infracciones RIC" },
        ].map(({ label, value, sub }) => (
          <div key={label} className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">{label}</p>
            <p className={cn("text-xl font-black", value.includes("✓") ? "text-emerald-400" : value.includes("✗") ? "text-red-400" : "text-slate-100")}>{value}</p>
            <p className="text-[9px] text-slate-600 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Datos del Proyecto */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-6">
        <h2 className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
          <Settings size={12} /> Datos del Proyecto
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {(Object.keys(proyecto) as (keyof ProyectoInfo)[]).filter(k => k !== 'tension' && k !== 'fase').map(key => (
            <div key={key} className="flex flex-col gap-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest capitalize">{key}</label>
              <input
                value={proyecto[key] as string}
                onChange={e => setProyecto(p => ({ ...p, [key]: e.target.value }))}
                className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Tabla de Circuitos */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
              <Layers size={13} className="text-yellow-400" /> Circuitos del Tablero
            </h2>
            <p className="text-[9px] text-slate-600 mt-0.5">Ref: RIC N°04 (Conductores), RIC N°05 (Protecciones), RIC N°10 (Caída de Tensión)</p>
          </div>
          <button
            onClick={addCircuito}
            className="flex items-center gap-2 px-3 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/20 rounded-xl text-[10px] font-black uppercase tracking-wider text-blue-300 transition-colors"
          >
            <Plus size={12} /> Agregar Circuito
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[10px]">
            <thead>
              <tr className="bg-black/20">
                {["#", "Nombre", "Tipo", "P.Unit (W)", "Cant.", "L (m)", "Fases", "Id (A)", "Sección", "Conductor", "Disyuntor", "Dif.", "Ducto", "ΔV%", "Estado", ""].map(h => (
                  <th key={h} className="px-3 py-3 text-left font-black text-[9px] text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {circuitos.map((c, i) => (
                <React.Fragment key={c.id}>
                  <tr
                    className={cn("border-b border-white/5 cursor-pointer hover:bg-white/5 transition-colors", !c.cumple && "bg-red-500/5")}
                    onClick={() => setEditingId(id => id === c.id ? null : c.id)}
                  >
                    <td className="px-3 py-3 text-slate-500 font-black">{i + 1}</td>
                    <td className="px-3 py-3 font-black text-slate-200 whitespace-nowrap">{c.nombre}</td>
                    <td className="px-3 py-3">
                      <span className="bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full text-[8px] font-black uppercase">{c.tipo}</span>
                    </td>
                    <td className="px-3 py-3 text-slate-300 font-mono">{c.potenciaW}</td>
                    <td className="px-3 py-3 text-slate-300 font-mono">{c.cantidadCentros}</td>
                    <td className="px-3 py-3 text-slate-300 font-mono">{c.longitudM}</td>
                    <td className="px-3 py-3 text-slate-300 font-mono">{c.fases === 1 ? "1Ø" : "3Ø"}</td>
                    <td className="px-3 py-3 text-amber-300 font-mono font-black">{c.id_A.toFixed(2)}</td>
                    <td className="px-3 py-3 text-cyan-300 font-mono font-black">{c.seccionMm2} mm²</td>
                    <td className="px-3 py-3 text-slate-400 font-mono">{c.conductor}</td>
                    <td className="px-3 py-3 text-orange-300 font-mono font-black">{c.disyuntor} A</td>
                    <td className="px-3 py-3 text-purple-300 font-mono">30 mA</td>
                    <td className="px-3 py-3 text-slate-400 whitespace-nowrap">{c.ducto}</td>
                    <td className={cn("px-3 py-3 font-mono font-black", c.vdropPct > VD_MAX_PCT ? "text-red-400" : "text-emerald-400")}>
                      {c.vdropPct.toFixed(2)}%
                    </td>
                    <td className="px-3 py-3"><Tag ok={c.cumple}>{c.cumple ? "OK" : "ERROR"}</Tag></td>
                    <td className="px-3 py-3">
                      <button onClick={e => { e.stopPropagation(); removeCircuito(c.id); }} className="text-slate-600 hover:text-red-400 transition-colors">
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                  {/* Panel de edición inline */}
                  <AnimatePresence>
                    {editingId === c.id && (
                      <tr>
                        <td colSpan={16} className="p-0">
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="p-4 bg-blue-950/30 border-y border-blue-500/20 grid grid-cols-2 md:grid-cols-5 gap-4">
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Nombre</label>
                                <input
                                  value={c.nombre}
                                  onChange={e => updateCircuito(c.id, { nombre: e.target.value })}
                                  className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Tipo</label>
                                <select
                                  value={c.tipo}
                                  onChange={e => updateCircuito(c.id, { tipo: e.target.value as TipoCircuito })}
                                  className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none"
                                >
                                  {(["ALUMBRADO", "ENCHUFES", "FUERZA", "CLIMA", "ESPECIAL"] as TipoCircuito[]).map(t => (
                                    <option key={t} value={t}>{t}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Potencia Unitaria (W)</label>
                                <input
                                  type="number"
                                  value={c.potenciaW}
                                  onChange={e => updateCircuito(c.id, { potenciaW: Number(e.target.value) })}
                                  className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Cantidad Centros</label>
                                <input
                                  type="number"
                                  value={c.cantidadCentros}
                                  onChange={e => updateCircuito(c.id, { cantidadCentros: Number(e.target.value) })}
                                  className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-bold text-slate-500 uppercase">Longitud (m)</label>
                                <input
                                  type="number"
                                  value={c.longitudM}
                                  onChange={e => updateCircuito(c.id, { longitudM: Number(e.target.value) })}
                                  className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500/50"
                                />
                              </div>
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Botón Memoria de Cálculo */}
      <button
        onClick={() => setMemoriaVisible(v => !v)}
        className="w-full flex items-center justify-between px-5 py-4 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/8 transition-colors mb-4"
      >
        <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400">
          <Activity size={14} className="text-blue-400" />
          Memoria de Cálculo — Paso a Paso
        </span>
        {memoriaVisible ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      <AnimatePresence>
        {memoriaVisible && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 space-y-6 font-mono text-[11px]">
              <div>
                <h3 className="text-yellow-400 font-black uppercase tracking-wider mb-3 text-xs">══ PASO 1 — Corriente de Diseño (Id) ══</h3>
                <p className="text-slate-400 mb-2">Ref: RIC N°10 Art. 4.1 / Decreto 08 SEC Chile</p>
                <p className="text-slate-300 mb-1">Fórmula monofásica:  Id = P / (V · fp)</p>
                <p className="text-slate-300 mb-4">Fórmula trifásica:   Id = P / (V · √3 · fp)</p>
                {circuitos.map((c, i) => (
                  <p key={c.id} className="text-slate-400 text-[10px]">
                    C{i+1} — {c.nombre}: Id = {(c.potenciaW * c.cantidadCentros).toFixed(0)} / ({c.fases === 1 ? "220" : "380"} × {c.fases === 1 ? "1" : "√3"} × {c.fp}) = <span className="text-amber-300 font-black">{c.id_A.toFixed(2)} A</span>
                  </p>
                ))}
              </div>

              <div>
                <h3 className="text-cyan-400 font-black uppercase tracking-wider mb-3 text-xs">══ PASO 2 — Selección de Conductor ══</h3>
                <p className="text-slate-400 mb-2">Ref: RIC N°04 Tabla 4.1 (Ampacidad) / H07Z1-K libre de halógenos</p>
                <p className="text-slate-300 mb-1">Condición: Iz_corregida ≥ In ≥ Id</p>
                <p className="text-slate-300 mb-4">Sección mínima: Alumbrado 1.5 mm² | Resto 2.5 mm²</p>
                {circuitos.map((c, i) => (
                  <p key={c.id} className="text-slate-400 text-[10px]">
                    C{i+1} — {c.nombre}: Sección <span className="text-cyan-300 font-black">{c.seccionMm2} mm²</span> | Iz={AMPACIDAD[c.seccionMm2]}A | In={c.disyuntor}A | Tierra={c.tierra_mm2} mm²
                  </p>
                ))}
              </div>

              <div>
                <h3 className="text-emerald-400 font-black uppercase tracking-wider mb-3 text-xs">══ PASO 3 — Verificación Caída de Tensión ══</h3>
                <p className="text-slate-400 mb-2">Ref: RIC N°10 Art. 5.3 — ΔV máx. 3% circuito terminal, 5% total</p>
                <p className="text-slate-300 mb-4">Fórmula: ΔV = ρ · L · Id · 2 / S (1Ø) | ΔV = ρ · L · Id · √3 / S (3Ø)</p>
                {circuitos.map((c, i) => (
                  <p key={c.id} className={cn("text-[10px]", c.cumple ? "text-slate-400" : "text-red-400")}>
                    C{i+1} — {c.nombre}: ΔV = {RHO_COBRE} × {c.longitudM} × {c.id_A.toFixed(2)} × {c.fases === 1 ? "2" : "√3"} / {c.seccionMm2} = <span className="font-black">{c.vdropPct.toFixed(2)}% {c.cumple ? "✓" : `✗ (máx ${VD_MAX_PCT}%)`}</span>
                  </p>
                ))}
              </div>

              <div>
                <h3 className="text-purple-400 font-black uppercase tracking-wider mb-3 text-xs">══ PASO 4 — Empalme y Disyuntor General ══</h3>
                <p className="text-slate-400 mb-2">Ref: RIC N°04 Art. 4.4.1 (Factor de Demanda)</p>
                <p className="text-slate-300">Potencia Instalada Total: {totales.potenciaInst.toFixed(0)} W</p>
                <p className="text-slate-300">Potencia Demandada: 1.000 + ({totales.potenciaInst.toFixed(0)} − 1.000) × 0.50 = {totales.demandada.toFixed(0)} W</p>
                <p className="text-slate-300">Corriente Total: {totales.Itotal.toFixed(2)} A</p>
                <p className="text-slate-300">Disyuntor General: <span className="text-purple-300 font-black">{totales.Iempalme} A</span></p>
              </div>

              <div className="border-t border-white/10 pt-4">
                <p className="text-[9px] text-slate-600 uppercase tracking-widest">
                  Normativa aplicada: DS N°8/2019 · RIC N°01 (Empalmes) · RIC N°02 (Tableros) · RIC N°03 (Alimentadores) · RIC N°04 (Conductores) · RIC N°05 (Protecciones) · RIC N°06 (Puesta a Tierra) · RIC N°10 (Caída de Tensión) · RIC N°18 (Presentación Proyectos)
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
