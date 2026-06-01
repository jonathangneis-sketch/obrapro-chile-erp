"use client";
import React, { useState, useCallback, useMemo } from "react";
import {
  Zap, Plus, Trash2, Download, Eye,
  AlertTriangle, CheckCircle2, Info,
  Activity, Shield, Cable, Lightbulb,
  Wind, Flame, PlugZap, FileText, BarChart2, Copy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { jsPDF } from "jspdf";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutoTableDoc = jsPDF & { autoTable: (opts: any) => void };

// ── Normativa RIC N°4 — Conductores Cu XLPE 70°C ─────────────────────────────
const CONDUCTORES = [
  { cal: "1.5mm²",  amp: 16,  secNum: 1.5  },
  { cal: "2.5mm²",  amp: 25,  secNum: 2.5  },
  { cal: "4mm²",    amp: 32,  secNum: 4.0  },
  { cal: "6mm²",    amp: 40,  secNum: 6.0  },
  { cal: "10mm²",   amp: 54,  secNum: 10.0 },
  { cal: "16mm²",   amp: 73,  secNum: 16.0 },
  { cal: "25mm²",   amp: 98,  secNum: 25.0 },
  { cal: "35mm²",   amp: 119, secNum: 35.0 },
  { cal: "50mm²",   amp: 145, secNum: 50.0 },
  { cal: "70mm²",   amp: 185, secNum: 70.0 },
];
const DISYUNTORES = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160];
const VOLTAJE    = 220;   // V — monofásico SEC Chile
const RHO_CU     = 0.0172; // Ω·mm²/m — resistividad Cu a 70°C

// Factor de demanda por tipo (RIC N°4 Tabla A) ────────────────────────────────
const FACTOR_DEMANDA: Record<string, number> = {
  alumbrado:     1.00,
  enchufes:      0.50,
  fuerza:        0.75,
  calefaccion:   1.00,
  climatizacion: 0.75,
};

// ── Tipos de circuito ─────────────────────────────────────────────────────────
const TIPOS_CIRCUITO = [
  { value: "alumbrado",     label: "Alumbrado",     icon: Lightbulb, bg: "bg-yellow-500/15",  border: "border-yellow-500/30",  text: "text-yellow-400",  defaultW: 60,   defaultFP: 0.95 },
  { value: "enchufes",      label: "Enchufes",       icon: PlugZap,   bg: "bg-blue-500/15",    border: "border-blue-500/30",    text: "text-blue-400",    defaultW: 200,  defaultFP: 0.95 },
  { value: "fuerza",        label: "Fuerza",         icon: Zap,       bg: "bg-orange-500/15",  border: "border-orange-500/30",  text: "text-orange-400",  defaultW: 1500, defaultFP: 0.85 },
  { value: "calefaccion",   label: "Calefacción",    icon: Flame,     bg: "bg-red-500/15",     border: "border-red-500/30",     text: "text-red-400",     defaultW: 2000, defaultFP: 1.00 },
  { value: "climatizacion", label: "Climatización",  icon: Wind,      bg: "bg-cyan-500/15",    border: "border-cyan-500/30",    text: "text-cyan-400",    defaultW: 3000, defaultFP: 0.85 },
] as const;

interface Circuito {
  id: string;
  nombre: string;
  tipo: "alumbrado" | "enchufes" | "fuerza" | "calefaccion" | "climatizacion";
  potencia: number;
  cantidad: number;
  longitud: number;
  fp: number;
}

interface CircuitoCalc extends Circuito {
  potenciaTotal:    number;
  potenciaDemanda:  number;
  corriente:        number;
  corrienteDemanda: number;
  seccion:          string;
  seccionNum:       number;
  disyuntor:        number;
  caidaPct:         number;
  caidaTotal:       number; // estimada incluyendo alimentador
  cumpleTerminal:   boolean; // ΔV ≤ 3%
  cumpleTotal:      boolean; // ΔV ≤ 5%
  fd:               number;
}

let nextId = 1;
function genId() { return `c${nextId++}`; }

function calcCircuito(c: Circuito, longAlimentador = 0): CircuitoCalc {
  const potenciaTotal   = c.potencia * c.cantidad;
  const fd              = FACTOR_DEMANDA[c.tipo] ?? 1;
  const potenciaDemanda = potenciaTotal * fd;
  const corriente       = potenciaTotal   / (VOLTAJE * c.fp);
  const corrienteDemanda= potenciaDemanda / (VOLTAJE * c.fp);

  // Sección con margen 125% sobre corriente real (no demanda) — RIC N°4 Art. 3.1
  const cond = CONDUCTORES.find(co => co.amp >= corriente * 1.25) ?? CONDUCTORES[CONDUCTORES.length - 1];

  // Caída de tensión circuito terminal: ΔV = 2·ρ·L·I / S
  const caida     = (2 * RHO_CU * c.longitud * corriente) / cond.secNum;
  const caidaPct  = (caida / VOLTAJE) * 100;

  // Caída total estimada (terminal + alimentador): simplificado con longitud proporcional
  const caidaAlim   = longAlimentador > 0 ? (2 * RHO_CU * longAlimentador * corriente) / cond.secNum : 0;
  const caidaTotal  = caidaPct + (caidaAlim / VOLTAJE) * 100;

  const disyuntor = DISYUNTORES.find(d => d >= corriente * 1.25) ?? 160;

  return {
    ...c,
    potenciaTotal,
    potenciaDemanda,
    corriente,
    corrienteDemanda,
    seccion:    cond.cal,
    seccionNum: cond.secNum,
    disyuntor,
    caidaPct,
    caidaTotal,
    cumpleTerminal: caidaPct   <= 3,
    cumpleTotal:    caidaTotal <= 5,
    fd,
  };
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function ElectricoPage() {
  const [previewOpen,    setPreviewOpen]    = useState(false);
  const [nombre,         setNombre]         = useState("Tablero Principal");
  const [longAlim,       setLongAlim]       = useState(10); // longitud alimentador (m)
  const [mostrarResumen, setMostrarResumen] = useState(true);
  const [editId,         setEditId]         = useState<string | null>(null);
  const [circuitos, setCircuitos] = useState<Circuito[]>([
    { id: genId(), nombre: "Alumbrado Estar-Comedor", tipo: "alumbrado",    potencia: 60,   cantidad: 8, longitud: 18, fp: 0.95 },
    { id: genId(), nombre: "Enchufes Dormitorios",    tipo: "enchufes",     potencia: 200,  cantidad: 6, longitud: 22, fp: 0.95 },
    { id: genId(), nombre: "Cocina Eléctrica",        tipo: "fuerza",       potencia: 4000, cantidad: 1, longitud: 12, fp: 0.95 },
    { id: genId(), nombre: "Calefactor Baño",         tipo: "calefaccion",  potencia: 1500, cantidad: 1, longitud: 8,  fp: 1.00 },
  ]);

  // ── Cálculos derivados ────────────────────────────────────────────────────
  const calcs = useMemo(
    () => circuitos.map(c => calcCircuito(c, longAlim)),
    [circuitos, longAlim]
  );

  const totalW          = useMemo(() => calcs.reduce((s, c) => s + c.potenciaTotal,   0), [calcs]);
  const totalDemandaW   = useMemo(() => calcs.reduce((s, c) => s + c.potenciaDemanda, 0), [calcs]);
  const totalI          = useMemo(() => calcs.reduce((s, c) => s + c.corriente,        0), [calcs]);
  const totalIDemanda   = useMemo(() => calcs.reduce((s, c) => s + c.corrienteDemanda, 0), [calcs]);

  // Alimentador dimensionado sobre corriente demandada (más realista)
  const alimentador   = CONDUCTORES.find(co => co.amp >= totalIDemanda * 1.25) ?? CONDUCTORES[CONDUCTORES.length - 1];
  const disyuntorGen  = DISYUNTORES.find(d  => d  >= totalIDemanda * 1.25)     ?? 160;

  const erroresTerminal = calcs.filter(c => !c.cumpleTerminal).length;
  const erroresTotal    = calcs.filter(c => !c.cumpleTotal).length;
  const cumplimiento    = calcs.length > 0
    ? Math.round(((calcs.length - erroresTerminal) / calcs.length) * 100)
    : 100;

  // Resumen por tipo
  const resumenPorTipo = useMemo(() => {
    return TIPOS_CIRCUITO.map(t => {
      const grupo = calcs.filter(c => c.tipo === t.value);
      const w     = grupo.reduce((s, c) => s + c.potenciaTotal,   0);
      const wd    = grupo.reduce((s, c) => s + c.potenciaDemanda, 0);
      return { ...t, count: grupo.length, w, wd };
    }).filter(t => t.count > 0);
  }, [calcs]);

  // ── Acciones ──────────────────────────────────────────────────────────────
  const addCircuito = useCallback((tipo: Circuito["tipo"]) => {
    const t = TIPOS_CIRCUITO.find(t => t.value === tipo)!;
    setCircuitos(prev => [...prev, {
      id: genId(), nombre: `${t.label} ${prev.length + 1}`, tipo,
      potencia: t.defaultW, cantidad: 1, longitud: 20, fp: t.defaultFP,
    }]);
  }, []);

  const updateCircuito = useCallback((id: string, field: keyof Circuito, value: string | number) => {
    setCircuitos(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  }, []);

  const removeCircuito = useCallback((id: string) => {
    setCircuitos(prev => prev.filter(c => c.id !== id));
  }, []);

  const duplicarCircuito = useCallback((id: string) => {
    setCircuitos(prev => {
      const src = prev.find(c => c.id === id);
      if (!src) return prev;
      const idx = prev.indexOf(src);
      const clon = { ...src, id: genId(), nombre: `${src.nombre} (copia)` };
      const next = [...prev];
      next.splice(idx + 1, 0, clon);
      return next;
    });
  }, []);

  // ── Exportar PDF ──────────────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc  = new jsPDF({ orientation: "landscape", format: "letter" }) as AutoTableDoc;
    const fecha = new Date().toLocaleDateString("es-CL");

    doc.setFontSize(13); doc.setFont("helvetica", "bold");
    doc.text(`CUADRO DE CARGAS ELÉCTRICAS — ${nombre.toUpperCase()}`, 14, 16);
    doc.setFontSize(8); doc.setFont("helvetica", "normal");
    doc.text(`RIC N°4 SEC Chile | Monofásico 220V 50Hz | Fecha: ${fecha} | Alimentador: L=${longAlim}m`, 14, 22);

    doc.autoTable({
      startY: 27,
      head: [["#", "Circuito", "Tipo", "FD", "P.Unit(W)", "Cant.", "L(m)", "FP", "P.Inst(W)", "P.Dem(W)", "I(A)", "Sección", "Disyuntor", "ΔV%", "ΔVtot%", "✓"]],
      body: calcs.map((c, i) => [
        i + 1, c.nombre, c.tipo,
        c.fd.toFixed(2),
        c.potencia, c.cantidad, c.longitud, c.fp,
        c.potenciaTotal, c.potenciaDemanda.toFixed(0),
        c.corriente.toFixed(2), c.seccion,
        `${c.disyuntor}A`,
        c.caidaPct.toFixed(2) + "%",
        c.caidaTotal.toFixed(2) + "%",
        c.cumpleTerminal ? "✓" : "✗",
      ]),
      foot: [["", "TOTALES", "", "", "", "", "", "",
        totalW, totalDemandaW.toFixed(0),
        totalI.toFixed(2), alimentador.cal, `${disyuntorGen}A`, "", "", ""]],
      theme: "striped",
      headStyles: { fillColor: [27, 54, 93],  textColor: 255, fontStyle: "bold", fontSize: 7 },
      footStyles: { fillColor: [226, 6, 19],   textColor: 255, fontStyle: "bold", fontSize: 7 },
      bodyStyles: { fontSize: 6.5 },
    });

    const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 8;
    doc.setFontSize(7.5); doc.setFont("helvetica", "bold");
    doc.text(
      `P.Instalada: ${(totalW / 1000).toFixed(2)} kW  |  P.Demandada: ${(totalDemandaW / 1000).toFixed(2)} kW  |  I.Dem: ${totalIDemanda.toFixed(1)}A  |  Alimentador: ${alimentador.cal}  |  Disyuntor: ${disyuntorGen}A`,
      14, finalY
    );
    doc.save(`CuadroCargas_${nombre.replace(/\s+/g, "_")}_${fecha.replace(/\//g, "-")}.pdf`);
  }, [calcs, nombre, totalW, totalDemandaW, totalI, totalIDemanda, alimentador, disyuntorGen, longAlim]);

  // ── Exportar Word ─────────────────────────────────────────────────────────
  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX(
      {
        proyecto: {
          nombre,
          ubicacion: "Sin especificar",
          propietario: "Propietario",
          proyectista: "Profesional Responsable",
          fecha,
          revision: "0",
          destinoEdificacion: "Edificación",
        },
        especialidad: "electrico",
        normativaAplicable: ["RIC N°4 SEC", "NCh Elec. 4/2003"],
        descripcionProyecto:
          `Cuadro de cargas eléctricas — ${nombre}. ` +
          `Sistema monofásico 220V 50Hz. ` +
          `Potencia instalada: ${(totalW / 1000).toFixed(2)} kW. ` +
          `Potencia demandada: ${(totalDemandaW / 1000).toFixed(2)} kW. ` +
          `Circuitos: ${calcs.length}.`,
        parametrosDiseno: {
          "Voltaje": "220 V monofásico 50Hz",
          "Caída terminal máx.": "3% (RIC N°4 Art. 4.2.1)",
          "Caída total máx.":    "5% (RIC N°4 Art. 4.2.2)",
          "Factor seguridad":    "125% corriente de diseño (Art. 3.1)",
          "Long. alimentador":   `${longAlim} m`,
          "Alimentador":         alimentador.cal,
          "Disyuntor general":   `${disyuntorGen} A`,
        },
        resultadosCalculo: [
          {
            descripcion: "Potencia instalada total",
            valor: (totalW / 1000).toFixed(2),
            unidad: "kW",
            limiteNormativo: "—",
            normativa: "RIC N°4",
            cumple: true,
          },
          {
            descripcion: "Potencia demandada total",
            valor: (totalDemandaW / 1000).toFixed(2),
            unidad: "kW",
            limiteNormativo: "—",
            normativa: "RIC N°4 Tabla A",
            cumple: true,
          },
          {
            descripcion: "Corriente demandada total",
            valor: totalIDemanda.toFixed(2),
            unidad: "A",
            limiteNormativo: `${alimentador.amp}A (${alimentador.cal})`,
            normativa: "RIC N°4",
            cumple: totalIDemanda <= alimentador.amp,
          },
          {
            descripcion: `Cumplimiento ΔV terminal (≤3%)`,
            valor: `${calcs.length - erroresTerminal}/${calcs.length} circuitos`,
            unidad: "",
            limiteNormativo: "100%",
            normativa: "RIC N°4 Art. 4.2.1",
            cumple: erroresTerminal === 0,
          },
          ...calcs.map(c => ({
            descripcion: `${c.nombre} — ${c.seccion} / ${c.disyuntor}A`,
            valor: `ΔV=${c.caidaPct.toFixed(2)}%`,
            unidad: "",
            limiteNormativo: "≤ 3%",
            normativa: "RIC N°4",
            cumple: c.cumpleTerminal,
          })),
        ],
        conclusiones: erroresTerminal === 0
          ? `Todos los circuitos cumplen la caída de tensión terminal (≤3%). Potencia demandada: ${(totalDemandaW / 1000).toFixed(2)} kW. Alimentador recomendado: ${alimentador.cal} protegido con disyuntor ${disyuntorGen}A.`
          : `OBSERVACIÓN: ${erroresTerminal} circuito(s) superan el 3% de caída de tensión terminal. Se recomienda aumentar sección de conductor o reducir longitud de tramo. Potencia demandada: ${(totalDemandaW / 1000).toFixed(2)} kW.`,
      },
      `CuadroCargas_${nombre.replace(/\s+/g, "_")}_${fecha.replace(/\//g, "-")}`
    );
  }, [calcs, nombre, totalW, totalDemandaW, totalIDemanda, alimentador, disyuntorGen, longAlim, erroresTerminal]);

  // ── RENDER ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 pb-20">

      {/* ── HEADER ────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 via-transparent to-orange-500/5 p-6">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-yellow-500/20 border border-yellow-500/30 flex items-center justify-center shadow-lg shadow-yellow-500/10">
                <Zap size={18} className="text-yellow-400" />
              </div>
              <div>
                <span className="text-[9px] font-black text-yellow-500/70 uppercase tracking-[0.3em]">RIC N°4 SEC — Instalaciones Eléctricas BT</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                  <span className="text-[9px] text-yellow-400/60 font-semibold">Monofásico 220V · 50Hz · Factor Demanda RIC N°4 Tabla A</span>
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              Cuadro de Cargas Eléctrico
            </h1>
            <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Secciones · Disyuntores · ΔV terminal ≤3% · ΔV total ≤5% · Factor Demanda
            </p>
          </div>

          <div className="flex gap-2 shrink-0 flex-wrap justify-end">
            <button
              onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}
            >
              <Eye size={14} /> Preview
            </button>
            <button
              onClick={exportarWord}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-blue-700/20 bg-gradient-to-r from-blue-700 to-blue-600 text-white"
            >
              <FileText size={14} /> Word
            </button>
            <button
              onClick={exportarPDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-yellow-500/20 bg-gradient-to-r from-yellow-500 to-yellow-400 text-black"
            >
              <Download size={14} /> PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI CARDS (5 cards) ───────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          {
            label: "P. Instalada",
            value: `${(totalW / 1000).toFixed(2)} kW`,
            sub: `${totalW.toLocaleString("es-CL")} W`,
            icon: Activity,
            gradient: "from-yellow-500/20 to-yellow-500/5",
            border: "border-yellow-500/25",
            iconBg: "bg-yellow-500/15",
            iconColor: "text-yellow-400",
            ok: true,
          },
          {
            label: "P. Demandada",
            value: `${(totalDemandaW / 1000).toFixed(2)} kW`,
            sub: `FD ponderado = ${totalW > 0 ? (totalDemandaW / totalW).toFixed(2) : "—"}`,
            icon: BarChart2,
            gradient: "from-emerald-500/20 to-emerald-500/5",
            border: "border-emerald-500/25",
            iconBg: "bg-emerald-500/15",
            iconColor: "text-emerald-400",
            ok: true,
          },
          {
            label: "I. Demandada",
            value: `${totalIDemanda.toFixed(1)} A`,
            sub: `I.Inst: ${totalI.toFixed(1)} A`,
            icon: Zap,
            gradient: "from-orange-500/20 to-orange-500/5",
            border: "border-orange-500/25",
            iconBg: "bg-orange-500/15",
            iconColor: "text-orange-400",
            ok: true,
          },
          {
            label: "Alimentador",
            value: alimentador.cal,
            sub: `Disyuntor: ${disyuntorGen} A`,
            icon: Cable,
            gradient: "from-blue-500/20 to-blue-500/5",
            border: "border-blue-500/25",
            iconBg: "bg-blue-500/15",
            iconColor: "text-blue-400",
            ok: true,
          },
          {
            label: "Cumple ΔV ≤3%",
            value: `${cumplimiento}%`,
            sub: erroresTerminal > 0 ? `${erroresTerminal} exceden límite` : "Todos en norma",
            icon: Shield,
            gradient: erroresTerminal === 0 ? "from-emerald-500/20 to-emerald-500/5" : "from-red-500/20 to-red-500/5",
            border: erroresTerminal === 0 ? "border-emerald-500/25" : "border-red-500/25",
            iconBg: erroresTerminal === 0 ? "bg-emerald-500/15" : "bg-red-500/15",
            iconColor: erroresTerminal === 0 ? "text-emerald-400" : "text-red-400",
            ok: erroresTerminal === 0,
          },
        ].map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.28 }}
            className={cn("relative overflow-hidden rounded-2xl border p-4 transition-all hover:scale-[1.02]", k.border)}
            style={{ background: "var(--bg-surface)" }}
          >
            <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60 pointer-events-none", k.gradient)} />
            <div className="relative">
              <div className="flex items-start justify-between mb-3">
                <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center", k.iconBg)}>
                  <k.icon size={14} className={k.iconColor} />
                </div>
                <span className={cn("text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full",
                  k.ok ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                )}>
                  {k.ok ? "OK" : "REV"}
                </span>
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>{k.label}</p>
              <p className={cn("text-2xl font-black tracking-tight leading-none mb-0.5", k.iconColor)}>{k.value}</p>
              <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── CONFIGURACIÓN ─────────────────────────────────────────────── */}
      <div
        className="flex flex-wrap items-center gap-4 px-5 py-3.5 rounded-2xl border"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        {/* Nombre tablero */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>
            Tablero
          </label>
          <input
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm font-bold outline-none transition-all"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
            onFocus={e => e.target.style.borderColor = "#eab308"}
            onBlur={e => e.target.style.borderColor = "var(--border-default)"}
          />
        </div>

        {/* Longitud alimentador */}
        <div className="flex items-center gap-2">
          <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>
            Long. Alim.
          </label>
          <input
            type="number" value={longAlim} min={0} max={500}
            onChange={e => setLongAlim(+e.target.value)}
            className="w-16 rounded-xl px-2 py-2 text-sm font-bold text-right outline-none"
            style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
            onFocus={e => e.target.style.borderColor = "#eab308"}
            onBlur={e => e.target.style.borderColor = "var(--border-default)"}
          />
          <span className="text-[9px] font-bold" style={{ color: "var(--text-muted)" }}>m</span>
        </div>

        <div className="w-px h-6 shrink-0" style={{ background: "var(--border-subtle)" }} />

        {/* Botones agregar */}
        <div className="flex gap-1.5 flex-wrap">
          {TIPOS_CIRCUITO.map(t => (
            <button
              key={t.value}
              onClick={() => addCircuito(t.value as Circuito["tipo"])}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider border transition-all hover:scale-[1.04] active:scale-[0.97]",
                t.bg, t.border, t.text
              )}
            >
              <t.icon size={9} />
              <Plus size={8} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── TABLA DE CIRCUITOS ─────────────────────────────────────────── */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        {/* Header tabla */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-yellow-500/15 border border-yellow-500/25 flex items-center justify-center">
              <Zap size={13} className="text-yellow-400" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
                Circuitos — {nombre}
              </h2>
              <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>
                {calcs.length} circuito{calcs.length !== 1 ? "s" : ""} · {(totalW / 1000).toFixed(2)} kW inst. · {(totalDemandaW / 1000).toFixed(2)} kW dem.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {erroresTotal > 0 && (
              <div className="text-[9px] font-black px-2.5 py-1 rounded-full border bg-amber-500/10 border-amber-500/20 text-amber-400">
                ⚠ {erroresTotal} exceden ΔVtotal 5%
              </div>
            )}
            <div className={cn(
              "text-[9px] font-black px-2.5 py-1 rounded-full border",
              erroresTerminal === 0
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                : "bg-red-500/10 border-red-500/20 text-red-400"
            )}>
              {erroresTerminal === 0 ? `✓ ${calcs.length}/${calcs.length} ΔV≤3%` : `✗ ${erroresTerminal} exceden ΔV 3%`}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
                {["#", "Circuito", "Tipo", "FD", "P.Unit(W)", "Cant.", "L(m)", "FP", "P.Total", "P.Dem.", "I(A)", "Sección", "Disyuntor", "ΔV%", "ΔVtot%", ""].map(h => (
                  <th key={h} className="px-2.5 py-2.5 text-[8px] font-black uppercase tracking-widest whitespace-nowrap"
                    style={{ color: "var(--text-muted)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {calcs.map((c, i) => {
                  const tipo = TIPOS_CIRCUITO.find(t => t.value === c.tipo)!;
                  const rowBg = !c.cumpleTerminal ? "rgba(239,68,68,0.04)" : "transparent";
                  return (
                    <motion.tr
                      key={c.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ duration: 0.18 }}
                      className="group"
                      style={{ borderBottom: "1px solid var(--border-subtle)", background: rowBg }}
                      onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-elevated)")}
                      onMouseLeave={e => (e.currentTarget.style.background = rowBg)}
                    >
                      {/* # */}
                      <td className="px-2.5 py-2.5 text-xs font-black" style={{ color: "var(--text-muted)" }}>{i + 1}</td>

                      {/* Nombre — editable inline */}
                      <td className="px-2.5 py-2.5 min-w-[150px]">
                        {editId === c.id ? (
                          <input
                            value={c.nombre}
                            onChange={e => updateCircuito(c.id, "nombre", e.target.value)}
                            onBlur={() => setEditId(null)}
                            onKeyDown={e => e.key === "Enter" && setEditId(null)}
                            autoFocus
                            className="rounded-lg px-2 py-1 text-xs font-bold w-40 outline-none"
                            style={{ background: "var(--bg-elevated)", border: "1px solid #eab308", color: "var(--text-primary)" }}
                          />
                        ) : (
                          <span
                            className="text-xs font-bold cursor-pointer hover:text-yellow-400 transition-colors"
                            style={{ color: "var(--text-primary)" }}
                            onClick={() => setEditId(c.id)}
                            title="Clic para editar"
                          >
                            {c.nombre}
                          </span>
                        )}
                      </td>

                      {/* Tipo — dropdown editable */}
                      <td className="px-2.5 py-2.5">
                        <select
                          value={c.tipo}
                          onChange={e => updateCircuito(c.id, "tipo", e.target.value)}
                          className={cn(
                            "text-[8px] font-black uppercase px-2 py-1 rounded-full border outline-none cursor-pointer",
                            tipo.bg, tipo.border, tipo.text
                          )}
                          style={{ background: "transparent" }}
                        >
                          {TIPOS_CIRCUITO.map(t => (
                            <option key={t.value} value={t.value} style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* FD — readonly */}
      