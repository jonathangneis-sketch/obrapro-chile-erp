"use client";

/**
 * CUADRO DE CARGAS ELÉCTRICO — RIC N°4 SEC
 * Motor: src/lib/engines/electricUnified.ts
 *
 * UI: High-Density Engineering Terminal
 * — Flash-on-change en corriente/potencia al editar inputs
 * — Inputs tipo spreadsheet: underline al focus, JetBrains Mono en cols numéricas
 * — Thead oscuro #0F172A, filas ultra-compactas h-8
 * — RESUMEN DEMANDA bottom-line autoritario (dark gradient)
 * — Topbar sticky Blueprint Glass (sin yellow gradient blob)
 */

import React, { useState, useCallback, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Zap, Plus, Trash2, Download, Eye,
  AlertTriangle, CheckCircle2, Info,
  Activity, Shield, Cable, Lightbulb,
  Wind, Flame, PlugZap, FileText, BarChart2, Copy,
  Thermometer, Layers, GitBranch, ChevronLeft, TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { jsPDF } from "jspdf";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";
import {
  calcCircuito,
  calcDemandaRIC,
  verificarClaseEmpalme,
  CONDUCTORES,
  TEMP_FACTORS,
  AGRUP_FACTORS,
  CONDUIT_DN,
  DISYUNTORES,
  limiteOcupacion,
  calcComponentesTablero,
} from "@/lib/engines/electricUnified";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutoTableDoc = jsPDF & { autoTable: (opts: any) => void };

// ── Constantes normativas ────────────────────────────────────────────────────

const TIPOS_CIRCUITO = [
  { value: "alumbrado",     label: "Alumbrado",    icon: Lightbulb, bg: "bg-yellow-500/15", border: "border-yellow-500/30", text: "text-yellow-400", defaultW: 60,   defaultFP: 0.95 },
  { value: "enchufes",      label: "Enchufes",     icon: PlugZap,   bg: "bg-blue-500/15",   border: "border-blue-500/30",   text: "text-blue-400",   defaultW: 200,  defaultFP: 0.95 },
  { value: "fuerza",        label: "Fuerza",       icon: Zap,       bg: "bg-orange-500/15", border: "border-orange-500/30", text: "text-orange-400", defaultW: 1500, defaultFP: 0.85 },
  { value: "calefaccion",   label: "Calefacción",  icon: Flame,     bg: "bg-red-500/15",    border: "border-red-500/30",    text: "text-red-400",    defaultW: 2000, defaultFP: 1.00 },
  { value: "climatizacion", label: "Climatiz.",    icon: Wind,      bg: "bg-cyan-500/15",   border: "border-cyan-500/30",   text: "text-cyan-400",   defaultW: 3000, defaultFP: 0.85 },
] as const;

type TipoCircuito = "alumbrado" | "enchufes" | "fuerza" | "calefaccion" | "climatizacion";
type Conexion = "mono" | "tri";
type Fase = "L1" | "L2" | "L3" | "";

// ── Interfaces ───────────────────────────────────────────────────────────────

interface Circuito {
  id: string; nombre: string; tipo: TipoCircuito;
  conexion: Conexion; fase: Fase;
  potencia: number; cantidad: number; longitud: number; fp: number;
}

interface CircuitoCalc extends Circuito {
  V: number;
  potenciaTotal: number; potenciaDemanda: number;
  corriente: number;     corrienteDemanda: number;
  seccion: string;       seccionNum: number; r: number; dExt: number;
  ampacidadNom: number;  ampacidadCorr: number;
  kt: number; ka: number;
  disyuntor: number;
  diferencial: number;
  sensibilidad: number;
  caidaV: number;        caidaPct: number; caidaTotal: number;
  nConductores: number;
  fd: number;
  seccionPE: number;
  cumpleTerminal: boolean; cumpleTotal: boolean; cumpleAmpacidad: boolean;
  cumpleReglaOro: boolean;
}

// ── Estilos compartidos ───────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Input tipo celda-hoja-de-cálculo */
const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "var(--text-primary)",
  width: "100%",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
};

// ── Helpers ──────────────────────────────────────────────────────────────────

let nextId = 1;
function genId() { return `c${nextId++}`; }

const FASE_COLORS: Record<string, string> = {
  L1: "text-red-400 bg-red-500/10 border-red-500/20",
  L2: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  L3: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  "": "text-slate-400 bg-slate-500/10 border-slate-500/20",
};

/** Celda de valor calculado con flash verde → color base */
function CalcCell({
  value, flash, color = "#EAB308", suffix = "",
}: {
  value: string; flash: boolean; color?: string; suffix?: string;
}) {
  return (
    <span
      style={{
        fontFamily: MONO,
        fontSize: "11px",
        fontWeight: 700,
        color: flash ? "#16A34A" : color,
        transition: "color 350ms ease",
        display: "block",
        textAlign: "right",
        letterSpacing: "0.01em",
      }}
    >
      {value}{suffix}
    </span>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

export default function ElectricoPage() {
  const [previewOpen,  setPreviewOpen]  = useState(false);
  const [nombre,       setNombre]       = useState("Tablero Principal");
  const [longAlim,     setLongAlim]     = useState(10);
  const [tempAmb,      setTempAmb]      = useState(30);
  const [agrupamiento, setAgrupamiento] = useState(3);
  const [dnDucto,      setDnDucto]      = useState(25);
  const [tabActiva,    setTabActiva]    = useState<"tabla" | "fases" | "ducto" | "resumen" | "dif">("tabla");
  const [editId,       setEditId]       = useState<string | null>(null);

  // Flash: ids de circuitos cuyo cálculo acaba de actualizarse
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());

  const [circuitos, setCircuitos] = useState<Circuito[]>([
    { id: genId(), nombre: "Alumbrado Estar-Comedor", tipo: "alumbrado",    conexion: "mono", fase: "L1", potencia: 60,   cantidad: 8, longitud: 18, fp: 0.95 },
    { id: genId(), nombre: "Enchufes Dormitorios",    tipo: "enchufes",     conexion: "mono", fase: "L2", potencia: 200,  cantidad: 6, longitud: 22, fp: 0.95 },
    { id: genId(), nombre: "Cocina Eléctrica",        tipo: "fuerza",       conexion: "mono", fase: "L3", potencia: 4000, cantidad: 1, longitud: 12, fp: 0.95 },
    { id: genId(), nombre: "Calefactor Baño",         tipo: "calefaccion",  conexion: "mono", fase: "L1", potencia: 1500, cantidad: 1, longitud: 8,  fp: 1.00 },
    { id: genId(), nombre: "Motor Bomba Agua",        tipo: "fuerza",       conexion: "tri",  fase: "",   potencia: 3700, cantidad: 1, longitud: 25, fp: 0.85 },
  ]);

  // ── Persistencia por proyecto activo ─────────────────────────────────────
  const { proyectoId } = useProyectoActivo();

  useEffect(() => {
    if (!proyectoId) return;
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_electrico`);
      if (!raw) return;
      const s = JSON.parse(raw) as { circuitos?: Circuito[]; nombre?: string; longAlim?: number; tempAmb?: number; agrupamiento?: number; dnDucto?: number };
      if (Array.isArray(s.circuitos) && s.circuitos.length > 0) setCircuitos(s.circuitos);
      if (s.nombre)       setNombre(s.nombre);
      if (s.longAlim)     setLongAlim(s.longAlim);
      if (s.tempAmb)      setTempAmb(s.tempAmb);
      if (s.agrupamiento) setAgrupamiento(s.agrupamiento);
      if (s.dnDucto)      setDnDucto(s.dnDucto);
    } catch { /* ignore */ }
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(`proyecto_${proyectoId}_electrico`,
        JSON.stringify({ circuitos, nombre, longAlim, tempAmb, agrupamiento, dnDucto, savedAt: Date.now() }));
    } catch { /* quota */ }
  }, [circuitos, nombre, longAlim, tempAmb, agrupamiento, dnDucto, proyectoId]);

  // ── Factores de corrección globales ──────────────────────────────────────
  const kt = TEMP_FACTORS[tempAmb]  ?? 1.00;
  const ka = AGRUP_FACTORS[Math.min(agrupamiento, 9)] ?? 0.50;

  // ── Cálculos (motor unificado + demanda por tramos RIC N°4 Tabla A) ────
  const calcs = useMemo(() => {
    const totalInstalado = circuitos.reduce((s, c) => s + c.potencia * c.cantidad, 0);
    const { fdEfectivo } = calcDemandaRIC(totalInstalado);
    return circuitos.map(c => ({
      ...c,
      ...calcCircuito(c, { kt, ka, longAlim, fdGlobal: fdEfectivo }),
    })) as CircuitoCalc[];
  }, [circuitos, kt, ka, longAlim]);

  const totalW    = useMemo(() => calcs.reduce((s, c) => s + c.potenciaTotal,   0), [calcs]);
  const totalDemW = useMemo(() => calcs.reduce((s, c) => s + c.potenciaDemanda, 0), [calcs]);
  const totalI    = useMemo(() => calcs.reduce((s, c) => s + c.corriente,       0), [calcs]);
  const totalIDem = useMemo(() => calcs.reduce((s, c) => s + c.corrienteDemanda, 0), [calcs]);

  const alimentador = CONDUCTORES.find(co => co.amp * kt * ka >= totalIDem * 1.25) ?? CONDUCTORES[CONDUCTORES.length - 1];

  const tablero = useMemo(() => {
    const tieneTri = calcs.some(c => c.conexion === "tri");
    return calcComponentesTablero(totalIDem, tieneTri ? "tri" : "mono");
  }, [totalIDem, calcs]);

  const erroresTerminal  = calcs.filter(c => !c.cumpleTerminal).length;
  const erroresTotal     = calcs.filter(c => !c.cumpleTotal).length;
  const erroresAmpacidad = calcs.filter(c => !c.cumpleAmpacidad).length;
  const cumplimiento     = calcs.length > 0
    ? Math.round(((calcs.length - erroresTerminal) / calcs.length) * 100) : 100;

  // ── Equilibrio de fases ───────────────────────────────────────────────────
  const faseW = useMemo(() => {
    const f = { L1: 0, L2: 0, L3: 0 };
    calcs.forEach(c => {
      if (c.conexion === "tri") {
        f.L1 += c.potenciaDemanda / 3; f.L2 += c.potenciaDemanda / 3; f.L3 += c.potenciaDemanda / 3;
      } else if (c.fase === "L1") { f.L1 += c.potenciaDemanda; }
      else if (c.fase === "L2")   { f.L2 += c.potenciaDemanda; }
      else if (c.fase === "L3")   { f.L3 += c.potenciaDemanda; }
      else { f.L1 += c.potenciaDemanda / 3; f.L2 += c.potenciaDemanda / 3; f.L3 += c.potenciaDemanda / 3; }
    });
    return f;
  }, [calcs]);

  const faseWArr     = [faseW.L1, faseW.L2, faseW.L3];
  const faseMax      = Math.max(...faseWArr);
  const faseMin      = Math.min(...faseWArr);
  const faseAvg      = (faseW.L1 + faseW.L2 + faseW.L3) / 3;
  const desbalancePct = faseAvg > 0 ? ((faseMax - faseMin) / faseAvg) * 100 : 0;
  const faseOk       = desbalancePct <= 10;

  // ── Ocupación de ducto ────────────────────────────────────────────────────
  const conduit      = CONDUIT_DN.find(d => d.dn === dnDucto) ?? CONDUIT_DN[2];
  const aDucto       = Math.PI * Math.pow(conduit.dInt / 2, 2);
  const dExtPromedio = calcs.length > 0
    ? calcs.reduce((s, c) => s + c.dExt * c.nConductores, 0) /
      calcs.reduce((s, c) => s + c.nConductores, 0)
    : 8;
  const totalConductores = agrupamiento;
  const aOcupada     = totalConductores * Math.PI * Math.pow(dExtPromedio / 2, 2);
  const ocupacionPct = (aOcupada / aDucto) * 100;
  const limOcup      = limiteOcupacion(totalConductores);
  const ductoOk      = ocupacionPct <= limOcup;

  // ── Diferenciales agrupados ───────────────────────────────────────────────
  const gruposDiferencial = useMemo(() => {
    const DIF_SERIE = [25, 40, 63, 80, 100, 125];
    const grupos: { id: string; capacidad: number; sensibilidad: number; circuitos: CircuitoCalc[] }[] = [];
    let grupo: CircuitoCalc[] = [];
    calcs.forEach((c, idx) => {
      grupo.push(c);
      if (grupo.length === 3 || idx === calcs.length - 1) {
        const maxBreaker = Math.max(...grupo.map(x => x.disyuntor));
        const capacidad  = DIF_SERIE.find(d => d >= maxBreaker) ?? 125;
        grupos.push({ id: `DIF-${grupos.length + 1}`, capacidad, sensibilidad: 30, circuitos: [...grupo] });
        grupo = [];
      }
    });
    return grupos;
  }, [calcs]);

  // ── Clase de empalme ─────────────────────────────────────────────────────
  const empalme = useMemo(() => {
    const tienesTri = calcs.some(c => c.conexion === "tri");
    return verificarClaseEmpalme(totalDemW, tienesTri ? "tri" : "mono");
  }, [calcs, totalDemW]);

  const erroresReglaOro = calcs.filter(c => !c.cumpleReglaOro).length;

  const resumenTipo = useMemo(() => TIPOS_CIRCUITO.map(t => {
    const g = calcs.filter(c => c.tipo === t.value);
    return { ...t, count: g.length, w: g.reduce((s, c) => s + c.potenciaTotal, 0), wd: g.reduce((s, c) => s + c.potenciaDemanda, 0) };
  }).filter(t => t.count > 0), [calcs]);

  // ── Acciones ──────────────────────────────────────────────────────────────
  const addCircuito = useCallback((tipo: TipoCircuito) => {
    const t = TIPOS_CIRCUITO.find(t => t.value === tipo)!;
    setCircuitos(prev => [...prev, {
      id: genId(), nombre: `${t.label} ${prev.length + 1}`,
      tipo, conexion: "mono", fase: "", potencia: t.defaultW, cantidad: 1, longitud: 20, fp: t.defaultFP,
    }]);
  }, []);

  /** upd: actualiza campo + dispara flash si es campo de cálculo */
  const upd = useCallback((id: string, field: keyof Circuito, value: string | number) => {
    setCircuitos(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
    if (["potencia", "cantidad", "longitud", "fp"].includes(String(field))) {
      setFlashIds(prev => new Set(prev).add(id));
      setTimeout(() => setFlashIds(prev => { const n = new Set(prev); n.delete(id); return n; }), 420);
    }
  }, []);

  const remove = useCallback((id: string) => {
    setCircuitos(prev => prev.filter(c => c.id !== id));
  }, []);

  const duplicar = useCallback((id: string) => {
    setCircuitos(prev => {
      const src = prev.find(c => c.id === id); if (!src) return prev;
      const idx = prev.indexOf(src);
      const clon = { ...src, id: genId(), nombre: `${src.nombre} (copia)` };
      const next = [...prev]; next.splice(idx + 1, 0, clon); return next;
    });
  }, []);

  // ── Exportar PDF (INTACTO) ────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc   = new jsPDF({ orientation: "landscape", format: "letter" }) as AutoTableDoc;
    const fecha = new Date().toLocaleDateString("es-CL");
    doc.setFontSize(12); doc.setFont("helvetica", "bold");
    doc.text(`CUADRO DE CARGAS — ${nombre.toUpperCase()}`, 14, 15);
    doc.setFontSize(7.5); doc.setFont("helvetica", "normal");
    doc.text(`RIC N°4 SEC | 220V mono / 380V tri | kt=${kt.toFixed(2)} ka=${ka.toFixed(2)} | DN${dnDucto} (${ocupacionPct.toFixed(1)}%) | Fecha: ${fecha}`, 14, 21);
    doc.autoTable({
      startY: 25,
      head: [["#","Circuito","Tipo","Conex.","Fase","FD","P.Unit","Cant","L(m)","FP","P.Total","P.Dem","I(A)","Sección","PE","Ampa.(A)","Disyun.","Dif.","ΔV%","ΔVtot%","✓"]],
      body: calcs.map((c, i) => [
        i+1, c.nombre, c.tipo, c.conexion==="tri"?"3Ø":"1Ø", c.fase||"—", c.fd.toFixed(2),
        c.potencia, c.cantidad, c.longitud, c.fp,
        c.potenciaTotal, c.potenciaDemanda.toFixed(0),
        c.corriente.toFixed(2), c.seccion, `${c.seccionPE}mm²`, c.ampacidadCorr.toFixed(1),
        `${c.disyuntor}A`, `${c.diferencial}A/${c.sensibilidad}mA`,
        c.caidaPct.toFixed(2)+"%", c.caidaTotal.toFixed(2)+"%",
        c.cumpleTerminal && c.cumpleAmpacidad && c.cumpleReglaOro ? "✓" : "✗",
      ]),
      foot: [["","TOTALES","","","","","","","","",totalW,totalDemW.toFixed(0),totalIDem.toFixed(2),alimentador.cal,"",
        (alimentador.amp*kt*ka).toFixed(1),`${tablero.disyuntorGeneralIn}A`,"","","",""]],
      theme: "striped",
      headStyles: { fillColor: [27,54,93], textColor: 255, fontStyle: "bold", fontSize: 6.5 },
      footStyles: { fillColor: [226,6,19], textColor: 255, fontStyle: "bold", fontSize: 6.5 },
      bodyStyles: { fontSize: 6 },
    });
    doc.save(`CuadroCargas_${nombre.replace(/\s+/g,"_")}_${fecha.replace(/\//g,"-")}.pdf`);
  }, [calcs, nombre, totalW, totalDemW, totalIDem, alimentador, tablero, kt, ka, dnDucto, ocupacionPct]);

  // ── Exportar Word (INTACTO) ───────────────────────────────────────────────
  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX({
      proyecto: { nombre, ubicacion: "Sin especificar", propietario: "Propietario", proyectista: "Profesional Responsable", fecha, revision: "0", destinoEdificacion: "Edificación" },
      especialidad: "electrico",
      normativaAplicable: ["RIC N°4 SEC", "IEC 60228", "IEC 60364"],
      descripcionProyecto: `Cuadro de cargas — ${nombre}. P.Instalada: ${(totalW/1000).toFixed(2)} kW. P.Demandada: ${(totalDemW/1000).toFixed(2)} kW. ${calcs.length} circuitos (${calcs.filter(c=>c.conexion==="tri").length} trifásicos). kt=${kt.toFixed(2)} × ka=${ka.toFixed(2)}. Ocupación DN${dnDucto}: ${ocupacionPct.toFixed(1)}%.`,
      parametrosDiseno: {
        "Voltaje monofásico":    "220V 50Hz",
        "Voltaje trifásico":     "380V 50Hz",
        "ΔV terminal máx.":     "3% (RIC N°4 Art. 4.2.1)",
        "ΔV total máx.":        "5% (RIC N°4 Art. 4.2.2)",
        "Factor seguridad":     "125%",
        "Temperatura ambiente": `${tempAmb}°C → kt=${kt.toFixed(2)}`,
        "Agrupamiento":         `${agrupamiento} cond. → ka=${ka.toFixed(2)}`,
        "Ducto":                `DN${dnDucto} — Ocupación ${ocupacionPct.toFixed(1)}% (lím. ${limOcup}%)`,
        "Desbalance de fases":  `${desbalancePct.toFixed(1)}%`,
        "Alimentador":          `${alimentador.cal} / ${tablero.disyuntorGeneralIn}A`,
        "Corte General (RIC 02)":`${tablero.disyuntorGeneralIn}A Omnipolar (${tablero.polos})`,
        "Señalización (RIC 02)": `${tablero.lucesPiloto} Luz Piloto + ${tablero.proteccionPiloto}`,
      },
      resultadosCalculo: [
        { descripcion: "Potencia instalada total",  valor: (totalW/1000).toFixed(2),    unidad: "kW", limiteNormativo: "—",  normativa: "RIC N°4", cumple: true },
        { descripcion: "Potencia demandada total",  valor: (totalDemW/1000).toFixed(2), unidad: "kW", limiteNormativo: "—",  normativa: "RIC N°4 Tabla A", cumple: true },
        { descripcion: "Corriente demandada total", valor: totalIDem.toFixed(2),         unidad: "A",  limiteNormativo: `${(alimentador.amp*kt*ka).toFixed(1)}A corr.`, normativa: "RIC N°4", cumple: totalIDem * 1.25 <= alimentador.amp * kt * ka },
        { descripcion: "Ocupación ducto",           valor: ocupacionPct.toFixed(1),      unidad: "%",  limiteNormativo: `≤${limOcup}%`, normativa: "RIC N°4 Art. 7.3", cumple: ductoOk },
        { descripcion: "Desbalance de fases",       valor: desbalancePct.toFixed(1),     unidad: "%",  limiteNormativo: "≤10%", normativa: "RIC N°4", cumple: faseOk },
        { descripcion: "Cumplimiento ΔV terminal",  valor: `${calcs.length-erroresTerminal}/${calcs.length}`, unidad: "circ.", limiteNormativo: "100%", normativa: "RIC N°4 Art. 4.2.1", cumple: erroresTerminal===0 },
        ...calcs.map(c => ({
          descripcion: `${c.nombre} (${c.conexion==="tri"?"3Ø":"1Ø"} ${c.fase||""}) — ${c.seccion}/${c.disyuntor}A`,
          valor: `ΔV=${c.caidaPct.toFixed(2)}% I=${c.corriente.toFixed(2)}A`,
          unidad: "", limiteNormativo: "ΔV≤3% I≤"+c.ampacidadCorr.toFixed(1)+"A",
          normativa: "RIC N°4", cumple: c.cumpleTerminal && c.cumpleAmpacidad,
        })),
      ],
      conclusiones: (erroresTerminal===0 && ductoOk && erroresAmpacidad===0)
        ? `Todos los circuitos cumplen los criterios normativos. P.demandada: ${(totalDemW/1000).toFixed(2)} kW. Alimentador: ${alimentador.cal} / ${tablero.disyuntorGeneralIn}A. Ocupación DN${dnDucto}: ${ocupacionPct.toFixed(1)}%. Desbalance: ${desbalancePct.toFixed(1)}%.`
        : `OBSERVACIONES: ${erroresTerminal>0?`${erroresTerminal} circuito(s) exceden ΔV 3%. `:""}${erroresAmpacidad>0?`${erroresAmpacidad} circuito(s) con ampacidad insuficiente. `:""}${!ductoOk?`Ocupación ducto ${ocupacionPct.toFixed(1)}% > ${limOcup}% (DN${dnDucto}).`:""}`,
    }, `CuadroCargas_${nombre.replace(/\s+/g,"_")}_${fecha.replace(/\//g,"-")}`);
  }, [calcs, nombre, totalW, totalDemW, totalIDem, alimentador, tablero, kt, ka, tempAmb, agrupamiento, dnDucto, ocupacionPct, limOcup, ductoOk, faseOk, desbalancePct, erroresTerminal, erroresAmpacidad]);

  // ══════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════════════════════

  return (
    <div className="min-h-screen pb-32" style={{ background: "#F4F6F9", fontFamily: "'DM Sans', sans-serif" }}>

      {/* ══ TOPBAR — sticky Blueprint Glass ═══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4"
        style={{
          height: "52px",
          background: "rgba(255,255,255,0.97)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #E2E8F0",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/dashboard/herramientas"
            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-60 flex-shrink-0"
            style={{ color: "#94A3B8" }}>
            <ChevronLeft size={12} /> Herramientas
          </Link>
          <span style={{ color: "#CBD5E1" }}>/</span>
          <div className="flex items-center gap-2 min-w-0">
            <Zap size={12} style={{ color: "#EAB308", flexShrink: 0 }} />
            <span className="text-[11px] font-black truncate" style={{ color: "#1E3A5F" }}>
              Cuadro de Cargas
            </span>
            <span className="hidden sm:inline text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
              style={{ background: "rgba(234,179,8,0.12)", color: "#B45309" }}>
              RIC N°4
            </span>
          </div>
        </div>

        {/* Stats inline */}
        <div className="hidden md:flex items-center gap-4 text-[10px]" style={{ color: "#94A3B8" }}>
          <span><b style={{ color: "#1E3A5F", fontFamily: MONO }}>{calcs.length}</b> circuitos</span>
          <span><b style={{ color: "#1E3A5F", fontFamily: MONO }}>{(totalW/1000).toFixed(2)}</b> kW inst.</span>
          <span><b style={{ color: "#1E3A5F", fontFamily: MONO }}>{(totalDemW/1000).toFixed(2)}</b> kW dem.</span>
          <span style={{ color: "#E2E8F0" }}>|</span>
          <span className="font-black" style={{
            color: erroresTerminal === 0 ? "#16A34A" : "#DC2626",
            fontFamily: MONO,
          }}>
            {erroresTerminal === 0 ? `✓ ${calcs.length}/${calcs.length} OK` : `✗ ${erroresTerminal} revs.`}
          </span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button onClick={() => setPreviewOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-70"
            style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#64748B" }}>
            <Eye size={11} /> Preview
          </button>
          <button onClick={exportarWord}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#2D6BE4", color: "#fff" }}>
            <FileText size={11} /> Word
          </button>
          <button onClick={exportarPDF}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#1E3A5F", color: "#fff" }}>
            <Download size={11} /> PDF
          </button>
        </div>
      </div>

      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ══ KPI CARDS ════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-2">
          {[
            { label: "P. Instalada",   value: `${(totalW/1000).toFixed(2)} kW`,    sub: `${totalW.toLocaleString("es-CL")} W`,            icon: Activity, ok: true,                    accent: "#EAB308" },
            { label: "P. Demandada",   value: `${(totalDemW/1000).toFixed(2)} kW`, sub: `FD=${totalW>0?(totalDemW/totalW).toFixed(2):"—"}`, icon: BarChart2, ok: true,                   accent: "#16A34A" },
            { label: "I. Demandada",   value: `${totalIDem.toFixed(1)} A`,          sub: `I.inst: ${totalI.toFixed(1)} A`,                 icon: Zap,       ok: true,                    accent: "#F97316" },
            { label: "Alimentador",    value: alimentador.cal,                      sub: `${tablero.disyuntorGeneralIn}A · ${(alimentador.amp*kt*ka).toFixed(0)}A corr.`, icon: Cable, ok: true, accent: "#2D6BE4" },
            { label: `Ducto DN${dnDucto}`, value: `${ocupacionPct.toFixed(1)}%`,   sub: `Lím: ${limOcup}% · ${agrupamiento} cond.`,       icon: Layers,    ok: ductoOk,                 accent: ductoOk ? "#16A34A" : "#DC2626" },
            { label: "Cumple ΔV ≤3%", value: `${cumplimiento}%`,                   sub: erroresTerminal>0?`${erroresTerminal} exceden`:"Todos en norma", icon: Shield, ok: erroresTerminal===0, accent: erroresTerminal===0?"#16A34A":"#DC2626" },
          ].map((k, i) => (
            <motion.div key={k.label}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{ background: "#fff", borderColor: "#E2E8F0", borderTop: `2px solid ${k.accent}` }}>
              <div className="flex items-center justify-between mb-1.5">
                <k.icon size={12} style={{ color: k.accent }} />
                <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full"
                  style={{ background: k.ok ? "rgba(22,163,74,0.1)" : "rgba(220,38,38,0.1)", color: k.ok ? "#16A34A" : "#DC2626" }}>
                  {k.ok ? "OK" : "REV"}
                </span>
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#94A3B8" }}>{k.label}</p>
              <p className="text-[15px] font-black leading-none mb-0.5" style={{ color: k.accent, fontFamily: MONO }}>{k.value}</p>
              <p className="text-[8px]" style={{ color: "#94A3B8" }}>{k.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* ══ WARNINGS ════════════════════════════════════════════════════════ */}
        {empalme.advertencia && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
            <AlertTriangle size={13} className="text-amber-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[9px] font-black text-amber-700 uppercase tracking-wider mb-0.5">
                Clase Empalme {empalme.clase} — SEC Chile
              </p>
              <p className="text-[10px] text-amber-600">{empalme.advertencia}</p>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 flex items-start gap-3">
          <Shield size={13} className="text-indigo-500 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-[9px] font-black text-indigo-700 uppercase tracking-wider mb-1">
              Componentes Obligatorios Tablero (RIC N°2)
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-0.5">
              <p className="text-[10px] text-indigo-600">
                <b>Disyuntor General:</b> {tablero.disyuntorGeneralIn}A Omnipolar ({tablero.polos})
              </p>
              <p className="text-[10px] text-indigo-600">
                <b>Señalización:</b> {tablero.lucesPiloto} Luz Piloto · {tablero.proteccionPiloto}
              </p>
            </div>
          </div>
        </div>

        {/* ══ PANEL CONFIG (compacto, inline) ════════════════════════════════ */}
        <div className="rounded-xl border px-4 py-3" style={{ background: "#fff", borderColor: "#E2E8F0" }}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p className="text-[8px] font-black uppercase tracking-widest flex-shrink-0" style={{ color: "#94A3B8" }}>
              Configuración
            </p>

            {/* Nombre tablero */}
            <div className="flex items-center gap-2">
              <label className="text-[9px] font-bold uppercase" style={{ color: "#64748B" }}>Tablero</label>
              <input value={nombre} onChange={e => setNombre(e.target.value)}
                className="text-[11px] font-semibold focus:outline-none"
                style={{ background: "transparent", border: "none", borderBottom: "1px solid #E2E8F0", color: "#1E3A5F", padding: "1px 0", minWidth: "120px", transition: "border-color 150ms" }}
                onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                onBlur={e  => (e.target.style.borderBottomColor = "#E2E8F0")} />
            </div>

            {/* Long. alimentador */}
            <div className="flex items-center gap-1.5">
              <label className="text-[9px] font-bold uppercase" style={{ color: "#64748B" }}>L.Alim</label>
              <input type="number" value={longAlim} min={0} max={500} onChange={e => setLongAlim(+e.target.value)}
                className="text-right focus:outline-none"
                style={{ width: "52px", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "6px", padding: "3px 6px", fontFamily: MONO, fontSize: "11px", color: "#1E3A5F" }}
                onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
                onBlur={e  => (e.target.style.borderColor = "#E2E8F0")} />
              <span className="text-[9px] font-bold" style={{ color: "#94A3B8" }}>m</span>
            </div>

            {/* Temperatura */}
            <div className="flex items-center gap-1.5">
              <Thermometer size={11} style={{ color: "#F97316" }} />
              <label className="text-[9px] font-bold uppercase" style={{ color: "#64748B" }}>T°amb</label>
              <select value={tempAmb} onChange={e => setTempAmb(+e.target.value)}
                className="focus:outline-none"
                style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "6px", padding: "3px 6px", fontSize: "10px", color: "#1E3A5F" }}>
                {Object.keys(TEMP_FACTORS).map(t => (
                  <option key={t} value={t}>{t}°C → kt={TEMP_FACTORS[+t]}</option>
                ))}
              </select>
            </div>

            {/* Agrupamiento */}
            <div className="flex items-center gap-1.5">
              <Layers size={11} style={{ color: "#7C3AED" }} />
              <label className="text-[9px] font-bold uppercase" style={{ color: "#64748B" }}>Agrup.</label>
              <select value={agrupamiento} onChange={e => setAgrupamiento(+e.target.value)}
                className="focus:outline-none"
                style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "6px", padding: "3px 6px", fontSize: "10px", color: "#1E3A5F" }}>
                {Object.entries(AGRUP_FACTORS).map(([n, f]) => (
                  <option key={n} value={n}>{n} cond → ka={f}</option>
                ))}
              </select>
            </div>

            {/* DN ducto */}
            <div className="flex items-center gap-1.5">
              <label className="text-[9px] font-bold uppercase" style={{ color: "#64748B" }}>DN Ducto</label>
              <select value={dnDucto} onChange={e => setDnDucto(+e.target.value)}
                className="focus:outline-none"
                style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "6px", padding: "3px 6px", fontSize: "10px", color: "#1E3A5F" }}>
                {CONDUIT_DN.map(d => (
                  <option key={d.dn} value={d.dn}>DN{d.dn} (Ø{d.dInt}mm)</option>
                ))}
              </select>
            </div>

            <div className="w-px h-4 flex-shrink-0" style={{ background: "#E2E8F0" }} />

            {/* Botones agregar circuitos */}
            <div className="flex gap-1.5 flex-wrap">
              {TIPOS_CIRCUITO.map(t => (
                <button key={t.value} onClick={() => addCircuito(t.value as TipoCircuito)}
                  className={cn("flex items-center gap-1 px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider border transition-all hover:scale-105", t.bg, t.border, t.text)}>
                  <t.icon size={8} /><Plus size={7} />{t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ══ TABS ════════════════════════════════════════════════════════════ */}
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: "#E8EDF5" }}>
          {([
            { id: "tabla",   label: "Circuitos",        icon: Zap,        count: calcs.length,           alert: false },
            { id: "fases",   label: "Equilibrio Fases", icon: GitBranch,  count: null,                   alert: !faseOk },
            { id: "ducto",   label: "Ducto",             icon: Layers,     count: null,                   alert: !ductoOk },
            { id: "resumen", label: "Por Tipo",          icon: BarChart2,  count: resumenTipo.length,     alert: false },
            { id: "dif",     label: "Diferenciales",     icon: Shield,     count: gruposDiferencial.length, alert: erroresReglaOro > 0 },
          ] as const).map(tab => {
            const active = tabActiva === tab.id;
            return (
              <button key={tab.id} onClick={() => setTabActiva(tab.id as typeof tabActiva)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wide transition-all flex-1 justify-center"
                style={{
                  background: active ? "#2D6BE4" : "transparent",
                  color: active ? "#fff" : "#64748B",
                  boxShadow: active ? "0 2px 8px rgba(45,107,228,0.25)" : "none",
                }}>
                <tab.icon size={11} />
                {tab.label}
                {tab.count !== null && (
                  <span className="text-[8px] px-1.5 py-0.5 rounded-full font-black"
                    style={{ background: active ? "rgba(255,255,255,0.2)" : "rgba(45,107,228,0.12)", color: active ? "#fff" : "#2D6BE4" }}>
                    {tab.count}
                  </span>
                )}
                {tab.alert && <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* ══ TAB CONTENT ═════════════════════════════════════════════════════ */}
        <AnimatePresence mode="wait">

          {/* ── TAB: CIRCUITOS (tabla ultra-densa) ─────────────────────────── */}
          {tabActiva === "tabla" && (
            <motion.div key="tabla"
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl overflow-hidden border"
              style={{ background: "#fff", borderColor: "#E2E8F0" }}>

              {/* Header de tabla */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b" style={{ background: "#FAFBFC", borderColor: "#E2E8F0" }}>
                <div>
                  <p className="text-[11px] font-black" style={{ color: "#1E3A5F" }}>{nombre}</p>
                  <p className="text-[9px]" style={{ color: "#94A3B8" }}>
                    {calcs.length} circ. · {(totalW/1000).toFixed(2)} kW inst. · {(totalDemW/1000).toFixed(2)} kW dem. · kt={kt.toFixed(2)} × ka={ka.toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {erroresReglaOro > 0 && (
                    <span className="text-[8px] font-black px-2 py-1 rounded-full" style={{ background: "#FEE2E2", color: "#DC2626" }}>
                      ⚠ {erroresReglaOro} regla oro
                    </span>
                  )}
                  {erroresAmpacidad > 0 && (
                    <span className="text-[8px] font-black px-2 py-1 rounded-full" style={{ background: "#FEF3C7", color: "#D97706" }}>
                      ⚠ {erroresAmpacidad} ampac.
                    </span>
                  )}
                  <span className="text-[8px] font-black px-2 py-1 rounded-full"
                    style={{ background: erroresTerminal===0 ? "#DCFCE7" : "#FEE2E2", color: erroresTerminal===0 ? "#16A34A" : "#DC2626" }}>
                    {erroresTerminal===0 ? `✓ ${calcs.length}/${calcs.length} ΔV≤3%` : `✗ ${erroresTerminal} exceden ΔV 3%`}
                  </span>
                </div>
              </div>

              {/* Tabla */}
              <div style={{ overflowX: "auto" }}>
                <table className="w-full border-collapse" style={{ minWidth: "900px" }}>

                  {/* Thead oscuro */}
                  <thead>
                    <tr style={{ background: "#0F172A" }}>
                      {[
                        { h: "#",       w: "28px",  a: "center" },
                        { h: "Circuito", w: "auto", a: "left"   },
                        { h: "Tipo",    w: "80px",  a: "left"   },
                        { h: "Con.",    w: "56px",  a: "center" },
                        { h: "Fase",   w: "44px",  a: "center" },
                        { h: "FD",     w: "36px",  a: "center" },
                        { h: "P.Unit(W)", w: "76px", a: "right" },
                        { h: "Cant",   w: "44px",  a: "right"  },
                        { h: "L(m)",   w: "48px",  a: "right"  },
                        { h: "FP",     w: "52px",  a: "right"  },
                        { h: "P.Total(W)", w: "80px", a: "right" },
                        { h: "I(A)",   w: "60px",  a: "right"  },
                        { h: "Sección", w: "72px", a: "center" },
                        { h: "Ampa(A)", w: "60px", a: "right"  },
                        { h: "Disyun.", w: "60px", a: "center" },
                        { h: "ΔV%",    w: "52px",  a: "right"  },
                        { h: "ΔVtot%", w: "56px",  a: "right"  },
                        { h: "",       w: "52px",  a: "center" },
                      ].map(({ h, w, a }) => (
                        <th key={h} style={{
                          width: w === "auto" ? undefined : w,
                          minWidth: w === "auto" ? "140px" : w,
                          padding: "5px 7px",
                          textAlign: a as React.CSSProperties["textAlign"],
                          fontSize: "7.5px",
                          fontWeight: 900,
                          letterSpacing: "0.1em",
                          textTransform: "uppercase",
                          color: "#64748B",
                          fontFamily: "'DM Sans', sans-serif",
                          whiteSpace: "nowrap",
                          borderRight: "1px solid rgba(255,255,255,0.04)",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>

                  {/* Tbody */}
                  <tbody>
                    <AnimatePresence>
                      {calcs.map((c, i) => {
                        const tipo    = TIPOS_CIRCUITO.find(t => t.value === c.tipo)!;
                        const ok      = c.cumpleTerminal && c.cumpleAmpacidad && c.cumpleReglaOro;
                        const isFlash = flashIds.has(c.id);
                        const isEven  = i % 2 === 0;
                        const rowBase = !ok ? "#FFF8F8" : isEven ? "#FAFBFC" : "#FFFFFF";

                        return (
                          <motion.tr key={c.id}
                            initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
                            transition={{ duration: 0.12 }}
                            style={{ borderBottom: "1px solid #F1F5F9", background: rowBase }}
                            onMouseEnter={e => (e.currentTarget.style.background = "#EEF4FF")}
                            onMouseLeave={e => (e.currentTarget.style.background = rowBase)}>

                            {/* # */}
                            <td style={{ padding: "3px 7px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                              <span style={{ fontSize: "9px", color: "#CBD5E1", fontFamily: MONO }}>
                                {String(i + 1).padStart(2, "0")}
                              </span>
                            </td>

                            {/* Nombre */}
                            <td style={{ padding: "3px 6px", borderRight: "1px solid #F1F5F9", minWidth: "140px" }}>
                              {editId === c.id ? (
                                <input value={c.nombre}
                                  onChange={e => upd(c.id, "nombre", e.target.value)}
                                  onBlur={() => setEditId(null)}
                                  onKeyDown={e => e.key === "Enter" && setEditId(null)}
                                  autoFocus
                                  style={{ ...cellInput, textAlign: "left", fontSize: "11px", color: "#1E3A5F", borderBottom: "1px solid #2D6BE4" }} />
                              ) : (
                                <span className="cursor-pointer hover:text-blue-600 transition-colors"
                                  style={{ fontSize: "11px", fontWeight: 600, color: "#1E3A5F" }}
                                  onClick={() => setEditId(c.id)} title="Clic para editar">
                                  {c.nombre}
                                </span>
                              )}
                            </td>

                            {/* Tipo */}
                            <td style={{ padding: "3px 5px", borderRight: "1px solid #F1F5F9" }}>
                              <select value={c.tipo} onChange={e => upd(c.id, "tipo", e.target.value)}
                                className={cn("text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full border outline-none cursor-pointer", tipo.bg, tipo.border, tipo.text)}
                                style={{ background: "transparent" }}>
                                {TIPOS_CIRCUITO.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                              </select>
                            </td>

                            {/* Conexión */}
                            <td style={{ padding: "3px 5px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                              <select value={c.conexion} onChange={e => upd(c.id, "conexion", e.target.value as Conexion)}
                                className="text-[8px] font-black px-1.5 py-0.5 rounded-lg border outline-none cursor-pointer"
                                style={{
                                  background: c.conexion === "tri" ? "rgba(168,85,247,0.1)" : "rgba(234,179,8,0.1)",
                                  borderColor: c.conexion === "tri" ? "rgba(168,85,247,0.3)" : "rgba(234,179,8,0.3)",
                                  color: c.conexion === "tri" ? "#c084fc" : "#EAB308",
                                }}>
                                <option value="mono">1Ø 220V</option>
                                <option value="tri">3Ø 380V</option>
                              </select>
                            </td>

                            {/* Fase */}
                            <td style={{ padding: "3px 5px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                              {c.conexion === "mono" ? (
                                <select value={c.fase} onChange={e => upd(c.id, "fase", e.target.value as Fase)}
                                  className={cn("text-[8px] font-black px-1.5 py-0.5 rounded-lg border outline-none cursor-pointer", FASE_COLORS[c.fase])}
                                  style={{ background: "transparent" }}>
                                  <option value="">—</option>
                                  <option value="L1">L1</option>
                                  <option value="L2">L2</option>
                                  <option value="L3">L3</option>
                                </select>
                              ) : (
                                <span className="text-[8px] font-black px-1.5 py-0.5 rounded-lg bg-purple-100 text-purple-600">3Ø</span>
                              )}
                            </td>

                            {/* FD (calculado) */}
                            <td style={{ padding: "3px 7px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                              <span style={{ fontSize: "9px", color: "#94A3B8", fontFamily: MONO }}>
                                {c.fd.toFixed(2)}
                              </span>
                            </td>

                            {/* P. Unit — SPREADSHEET INPUT */}
                            <td style={{ padding: "3px 5px", borderRight: "1px solid #F1F5F9" }}>
                              <input type="number" value={c.potencia}
                                onChange={e => upd(c.id, "potencia", +e.target.value)}
                                style={cellInput}
                                onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>

                            {/* Cantidad */}
                            <td style={{ padding: "3px 5px", borderRight: "1px solid #F1F5F9" }}>
                              <input type="number" value={c.cantidad} min={1}
                                onChange={e => upd(c.id, "cantidad", +e.target.value)}
                                style={{ ...cellInput, width: "36px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>

                            {/* Longitud */}
                            <td style={{ padding: "3px 5px", borderRight: "1px solid #F1F5F9" }}>
                              <input type="number" value={c.longitud}
                                onChange={e => upd(c.id, "longitud", +e.target.value)}
                                style={{ ...cellInput, width: "44px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>

                            {/* FP */}
                            <td style={{ padding: "3px 5px", borderRight: "1px solid #F1F5F9" }}>
                              <input type="number" value={c.fp} step={0.01} min={0.5} max={1}
                                onChange={e => upd(c.id, "fp", +e.target.value)}
                                style={{ ...cellInput, width: "44px" }}
                                onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                            </td>

                            {/* P. Total — FLASH */}
                            <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                              <CalcCell value={c.potenciaTotal.toLocaleString("es-CL")} flash={isFlash} color="#1E3A5F" suffix=" W" />
                            </td>

                            {/* Corriente — FLASH */}
                            <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                              <CalcCell value={c.corriente.toFixed(2)} flash={isFlash} color="#EAB308" suffix=" A" />
                            </td>

                            {/* Sección */}
                            <td style={{ padding: "3px 5px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: "#EEF4FF", color: "#2D6BE4" }}>
                                  {c.seccion}
                                </span>
                                <span className="text-[7px]" style={{ color: "#CBD5E1" }}>PE {c.seccionPE}mm²</span>
                              </div>
                            </td>

                            {/* Ampacidad — FLASH */}
                            <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded"
                                style={{
                                  background: c.cumpleAmpacidad ? "#DCFCE7" : "#FEE2E2",
                                  color: c.cumpleAmpacidad ? "#16A34A" : "#DC2626",
                                  fontFamily: MONO,
                                  display: "block",
                                  textAlign: "right",
                                }}>
                                {c.ampacidadCorr.toFixed(1)} A
                              </span>
                            </td>

                            {/* Disyuntor */}
                            <td style={{ padding: "3px 5px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                              <div className="flex flex-col items-center gap-0.5">
                                <span className="text-[8px] font-black px-1.5 py-0.5 rounded"
                                  style={{
                                    background: c.cumpleReglaOro ? "#F3E8FF" : "#FEE2E2",
                                    color: c.cumpleReglaOro ? "#7C3AED" : "#DC2626",
                                    fontFamily: MONO,
                                  }}>
                                  {c.disyuntor} A
                                </span>
                                {!c.cumpleReglaOro && (
                                  <span className="text-[6px] font-black" style={{ color: "#DC2626" }}>⚠ Ib≤In≤Iz</span>
                                )}
                              </div>
                            </td>

                            {/* ΔV terminal — FLASH */}
                            <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                              <span style={{
                                fontFamily: MONO,
                                fontSize: "10px",
                                fontWeight: 700,
                                color: isFlash ? "#16A34A" : c.cumpleTerminal ? "#64748B" : "#DC2626",
                                transition: "color 350ms ease",
                                display: "block",
                                textAlign: "right",
                              }}>
                                {c.caidaPct.toFixed(2)}%
                              </span>
                            </td>

                            {/* ΔV total */}
                            <td style={{ padding: "3px 8px", borderRight: "1px solid #F1F5F9" }}>
                              <span style={{
                                fontFamily: MONO,
                                fontSize: "10px",
                                fontWeight: 700,
                                color: c.cumpleTotal ? "#94A3B8" : "#D97706",
                                display: "block",
                                textAlign: "right",
                              }}>
                                {c.caidaTotal.toFixed(2)}%
                              </span>
                            </td>

                            {/* Acciones */}
                            <td style={{ padding: "3px 6px", textAlign: "center" }}>
                              <div className="flex items-center gap-1 justify-center">
                                {ok
                                  ? <CheckCircle2 size={10} style={{ color: "#16A34A" }} />
                                  : <AlertTriangle size={10} style={{ color: "#DC2626" }} className="animate-pulse" />
                                }
                                <button onClick={() => duplicar(c.id)} title="Duplicar"
                                  className="transition-colors hover:text-blue-500"
                                  style={{ color: "#CBD5E1" }}>
                                  <Copy size={9} />
                                </button>
                                <button onClick={() => remove(c.id)} title="Eliminar"
                                  className="transition-colors hover:text-red-500"
                                  style={{ color: "#CBD5E1" }}>
                                  <Trash2 size={9} />
                                </button>
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>

                    {/* Fila totales */}
                    {calcs.length > 0 && (
                      <tr style={{ background: "#0F172A", borderTop: "2px solid #EAB308" }}>
                        <td colSpan={10} style={{ padding: "5px 8px", fontSize: "8px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "#EAB308" }}>
                          TOTALES — {calcs.length} circuitos
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#EAB308" }}>
                            {totalW.toLocaleString("es-CL")} W
                          </span>
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#EAB308" }}>
                            {totalIDem.toFixed(2)} A
                          </span>
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "center" }}>
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: "rgba(234,179,8,0.15)", color: "#EAB308", fontFamily: MONO }}>
                            {alimentador.cal}
                          </span>
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "10px", color: "#94A3B8" }}>
                            {(alimentador.amp * kt * ka).toFixed(1)} A
                          </span>
                        </td>
                        <td style={{ padding: "5px 8px", textAlign: "center" }}>
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: "rgba(234,179,8,0.15)", color: "#EAB308", fontFamily: MONO }}>
                            {tablero.disyuntorGeneralIn} A
                          </span>
                        </td>
                        <td colSpan={3} />
                      </tr>
                    )}

                    {calcs.length === 0 && (
                      <tr>
                        <td colSpan={18} className="py-12 text-center">
                          <Zap size={24} style={{ color: "#E2E8F0", margin: "0 auto 8px" }} />
                          <p className="text-[11px] font-bold" style={{ color: "#94A3B8" }}>
                            Sin circuitos. Agrega uno usando los botones de arriba.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* ── TAB: EQUILIBRIO DE FASES ─────────────────────────────────────── */}
          {tabActiva === "fases" && (
            <motion.div key="fases"
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl border p-5"
              style={{ background: "#fff", borderColor: "#E2E8F0" }}>

              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[13px] font-black" style={{ color: "#1E3A5F" }}>Equilibrio de Fases</h2>
                  <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>
                    Distribución de potencia demandada por fase · recomendado ≤10% desbalance
                  </p>
                </div>
                <span className="text-[10px] font-black px-3 py-1.5 rounded-xl border"
                  style={{
                    background: faseOk ? "#DCFCE7" : "#FEE2E2",
                    borderColor: faseOk ? "#86EFAC" : "#FCA5A5",
                    color: faseOk ? "#16A34A" : "#DC2626",
                  }}>
                  {faseOk ? "✓ Balanceado" : `⚠ Desbalance ${desbalancePct.toFixed(1)}%`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-5">
                {([
                  ["L1", faseW.L1, "#DC2626", "#FEE2E2"],
                  ["L2", faseW.L2, "#EAB308", "#FEF9C3"],
                  ["L3", faseW.L3, "#2D6BE4", "#EEF4FF"],
                ] as const).map(([fase, w, color, bg]) => (
                  <div key={fase} className="rounded-xl border p-4" style={{ background: bg, borderColor: `${color}40` }}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl font-black" style={{ color }}>{fase}</span>
                      <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `${color}20`, color }}>
                        {faseAvg > 0 ? ((w / faseAvg - 1) * 100).toFixed(1) : "0.0"}% vs prom.
                      </span>
                    </div>
                    <p className="text-3xl font-black leading-none mb-1" style={{ color, fontFamily: MONO }}>
                      {(w / 1000).toFixed(2)}<span className="text-base ml-1">kW</span>
                    </p>
                    <p className="text-[9px] mb-3" style={{ color: "#64748B" }}>
                      {w.toFixed(0)} W dem. · {(w / (220 * 0.95)).toFixed(1)} A est.
                    </p>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#E2E8F0" }}>
                      <div className="h-full rounded-full" style={{ width: `${faseMax > 0 ? (w / faseMax) * 100 : 0}%`, background: color, transition: "width 0.4s ease" }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {(["L1", "L2", "L3"] as const).map(fase => {
                  const circ = calcs.filter(c => c.conexion === "mono" && c.fase === fase);
                  const triCirc = calcs.filter(c => c.conexion === "tri");
                  if (circ.length === 0 && triCirc.length === 0) return null;
                  return (
                    <div key={fase} className="rounded-xl border px-4 py-3" style={{ background: "#FAFBFC", borderColor: "#E2E8F0" }}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={cn("text-[9px] font-black px-2 py-0.5 rounded-full border", FASE_COLORS[fase])}>{fase}</span>
                        <span className="text-[9px] font-bold" style={{ color: "#94A3B8" }}>
                          {circ.length} circuito{circ.length !== 1 ? "s" : ""} mono
                          {triCirc.length > 0 ? ` + ${triCirc.length} trifásico(s) ÷3` : ""}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {circ.map(c => (
                          <span key={c.id} className="text-[8px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "#E2E8F0", color: "#475569" }}>
                            {c.nombre} ({c.potenciaDemanda.toFixed(0)} W)
                          </span>
                        ))}
                        {triCirc.map(c => (
                          <span key={c.id} className="text-[8px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "#F3E8FF", color: "#7C3AED" }}>
                            {c.nombre} (÷3 = {(c.potenciaDemanda / 3).toFixed(0)} W)
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* ── TAB: DUCTO ───────────────────────────────────────────────────── */}
          {tabActiva === "ducto" && (
            <motion.div key="ducto"
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl border p-5"
              style={{ background: "#fff", borderColor: "#E2E8F0" }}>

              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[13px] font-black" style={{ color: "#1E3A5F" }}>Ocupación de Ducto</h2>
                  <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>
                    Cálculo geométrico: Σárea conductores / área interior conduit · RIC N°4 Art. 7.3
                  </p>
                </div>
                <span className="text-[10px] font-black px-3 py-1.5 rounded-xl border"
                  style={{
                    background: ductoOk ? "#DCFCE7" : "#FEE2E2",
                    borderColor: ductoOk ? "#86EFAC" : "#FCA5A5",
                    color: ductoOk ? "#16A34A" : "#DC2626",
                  }}>
                  {ductoOk ? `✓ ${ocupacionPct.toFixed(1)}% ≤ ${limOcup}%` : `✗ ${ocupacionPct.toFixed(1)}% > ${limOcup}%`}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                {[
                  { label: "DN Conduit",      value: `DN ${dnDucto}`,               sub: `Ø int. ${conduit.dInt} mm` },
                  { label: "Área interior",   value: `${(aDucto).toFixed(1)} mm²`,  sub: `π × (${(conduit.dInt/2).toFixed(1)})²` },
                  { label: "N° Conductores",  value: `${agrupamiento}`,             sub: "Σ n° cond. activos" },
                  { label: "Ocupación",       value: `${ocupacionPct.toFixed(1)}%`, sub: `Límite: ${limOcup}%` },
                ].map(k => (
                  <div key={k.label} className="rounded-xl border p-3" style={{ background: "#FAFBFC", borderColor: "#E2E8F0" }}>
                    <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "#94A3B8" }}>{k.label}</p>
                    <p className="text-xl font-black" style={{ color: "#EAB308", fontFamily: MONO }}>{k.value}</p>
                    <p className="text-[8px]" style={{ color: "#94A3B8" }}>{k.sub}</p>
                  </div>
                ))}
              </div>

              {/* Barra de ocupación */}
              <div className="mb-5">
                <div className="relative h-5 rounded-full overflow-hidden" style={{ background: "#F1F5F9" }}>
                  <div className="absolute inset-0 flex">
                    <div className="h-full" style={{ width: "33%", background: "rgba(22,163,74,0.15)" }} />
                    <div className="h-full" style={{ width: "17%", background: "rgba(217,119,6,0.15)" }} />
                    <div className="h-full" style={{ width: "50%", background: "rgba(220,38,38,0.10)" }} />
                  </div>
                  <div className="absolute left-0 top-0 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(ocupacionPct, 100)}%`, background: ductoOk ? "#16A34A" : "#DC2626", opacity: 0.7 }} />
                  <div className="absolute inset-0 flex items-center justify-center text-[8px] font-black" style={{ color: "#1E3A5F" }}>
                    {ocupacionPct.toFixed(1)}% · límite {limOcup}%
                  </div>
                </div>
              </div>

              {/* Tabla conductores */}
              <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                <table className="w-full">
                  <thead>
                    <tr style={{ background: "#0F172A" }}>
                      {["Circuito","Conex.","Sección","Ø ext.(mm)","N° cond.","Área/cond(mm²)","Área total(mm²)"].map(h => (
                        <th key={h} style={{ padding: "5px 10px", textAlign: "left", fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "#64748B" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {calcs.map((c, i) => {
                      const aCond = Math.PI * Math.pow(c.dExt / 2, 2);
                      return (
                        <tr key={c.id} className="border-b" style={{ borderColor: "#F1F5F9", background: i % 2 === 0 ? "#FAFBFC" : "#fff" }}>
                          <td className="px-3 py-2 text-[11px] font-bold" style={{ color: "#374151" }}>{c.nombre}</td>
                          <td className="px-3 py-2 text-[9px] font-black" style={{ color: c.conexion==="tri"?"#7C3AED":"#EAB308" }}>{c.conexion==="tri"?"3Ø":"1Ø"}</td>
                          <td className="px-3 py-2">
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: "#EEF4FF", color: "#2D6BE4" }}>{c.seccion}</span>
                          </td>
                          <td className="px-3 py-2 text-[10px] font-bold" style={{ color: "#EAB308", fontFamily: MONO }}>{c.dExt} mm</td>
                          <td className="px-3 py-2 text-[10px] font-bold" style={{ color: "#64748B", fontFamily: MONO }}>{c.nConductores}</td>
                          <td className="px-3 py-2 text-[10px]" style={{ color: "#94A3B8", fontFamily: MONO }}>{aCond.toFixed(2)} mm²</td>
                          <td className="px-3 py-2 text-[10px] font-bold" style={{ color: "#16A34A", fontFamily: MONO }}>{(aCond * c.nConductores).toFixed(2)} mm²</td>
                        </tr>
                      );
                    })}
                    <tr style={{ background: "#0F172A", borderTop: "2px solid #EAB308" }}>
                      <td colSpan={4} style={{ padding: "5px 10px", fontSize: "8px", fontWeight: 900, textTransform: "uppercase", color: "#EAB308", letterSpacing: "0.1em" }}>
                        TOTAL EN DUCTO ({agrupamiento} cond. configurados)
                      </td>
                      <td style={{ padding: "5px 10px" }}>
                        <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#EAB308" }}>{agrupamiento}</span>
                      </td>
                      <td style={{ padding: "5px 10px" }}>
                        <span style={{ fontFamily: MONO, fontSize: "10px", color: "#16A34A" }}>{(aOcupada/agrupamiento).toFixed(2)} mm² prom.</span>
                      </td>
                      <td style={{ padding: "5px 10px" }}>
                        <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: "#16A34A" }}>{aOcupada.toFixed(2)} mm²</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* ── TAB: RESUMEN POR TIPO ─────────────────────────────────────────── */}
          {tabActiva === "resumen" && (
            <motion.div key="resumen"
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl overflow-hidden border"
              style={{ background: "#fff", borderColor: "#E2E8F0" }}>
              <div className="px-4 py-3 border-b" style={{ background: "#FAFBFC", borderColor: "#E2E8F0" }}>
                <p className="text-[11px] font-black" style={{ color: "#1E3A5F" }}>Distribución por Tipo de Carga</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x" style={{ borderColor: "#E2E8F0" }}>
                {resumenTipo.map(t => (
                  <div key={t.value} className="flex items-center gap-4 px-5 py-4">
                    <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border", t.bg, t.border)}>
                      <t.icon size={15} className={t.text} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-[9px] font-black uppercase tracking-widest mb-0.5", t.text)}>{t.label}</p>
                      <p className="text-[13px] font-black" style={{ color: "#1E3A5F", fontFamily: MONO }}>{(t.w/1000).toFixed(2)} kW</p>
                      <p className="text-[9px]" style={{ color: "#94A3B8" }}>{(t.wd/1000).toFixed(2)} kW dem. · {t.count} circ.</p>
                      <div className="h-1 rounded-full mt-1.5" style={{ background: "#F1F5F9" }}>
                        <div className={cn("h-full rounded-full", t.bg.replace("/15", "/60"))} style={{ width: `${totalW > 0 ? (t.w / totalW) * 100 : 0}%` }} />
                      </div>
                    </div>
                    <p className="text-lg font-black flex-shrink-0" style={{ color: "#16A34A", fontFamily: MONO }}>
                      {totalW > 0 ? Math.round((t.w / totalW) * 100) : 0}%
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* ── TAB: DIFERENCIALES ───────────────────────────────────────────── */}
          {tabActiva === "dif" && (
            <motion.div key="dif"
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="rounded-xl border p-5"
              style={{ background: "#fff", borderColor: "#E2E8F0" }}>

              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-[13px] font-black" style={{ color: "#1E3A5F" }}>Protecciones Diferenciales (RCD)</h2>
                  <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>
                    Agrupamiento automático · máx. 3 circuitos/RCD · 30 mA residencial · RIC N°4 Art. 4.5
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {erroresReglaOro > 0 && (
                    <span className="text-[8px] font-black px-2.5 py-1.5 rounded-xl" style={{ background: "#FEE2E2", color: "#DC2626" }}>
                      ⚠ {erroresReglaOro} Regla de Oro
                    </span>
                  )}
                  <span className="text-[10px] font-black px-3 py-1.5 rounded-xl" style={{ background: "#EEF4FF", color: "#2D6BE4" }}>
                    {gruposDiferencial.length} RCD{gruposDiferencial.length !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>

              {gruposDiferencial.length === 0 ? (
                <div className="py-12 text-center">
                  <Shield size={24} style={{ color: "#E2E8F0", margin: "0 auto 8px" }} />
                  <p className="text-[11px] font-bold" style={{ color: "#94A3B8" }}>
                    Sin circuitos. Agrega circuitos para calcular diferenciales.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {gruposDiferencial.map(dif => (
                    <div key={dif.id} className="rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                      <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: "#E2E8F0", background: "#EEF4FF" }}>
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: "#DBEAFE" }}>
                            <Shield size={11} style={{ color: "#2D6BE4" }} />
                          </div>
                          <div>
                            <p className="text-[10px] font-black" style={{ color: "#2D6BE4" }}>{dif.id}</p>
                            <p className="text-[7px] font-bold" style={{ color: "#94A3B8" }}>
                              {dif.circuitos.some(c => c.conexion === "tri") ? "RCD 4P" : "RCD 2P"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[13px] font-black" style={{ color: "#1E3A5F", fontFamily: MONO }}>{dif.capacidad} A</p>
                          <p className="text-[8px] font-black" style={{ color: "#2D6BE4" }}>{dif.sensibilidad} mA</p>
                        </div>
                      </div>
                      <div className="divide-y" style={{ borderColor: "#F1F5F9" }}>
                        {dif.circuitos.map((c, idx) => {
                          const tipo = TIPOS_CIRCUITO.find(t => t.value === c.tipo)!;
                          const circOk = c.cumpleTerminal && c.cumpleAmpacidad && c.cumpleReglaOro;
                          return (
                            <div key={c.id} className="px-4 py-2 flex items-center gap-2.5">
                              <span className="text-[8px] font-black w-4 flex-shrink-0" style={{ color: "#CBD5E1" }}>{idx + 1}</span>
                              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                                style={{ background: circOk ? "#16A34A" : "#DC2626" }} />
                              <div className="flex-1 min-w-0">
                                <p className="text-[9px] font-bold truncate" style={{ color: "#1E3A5F" }}>{c.nombre}</p>
                                <p className="text-[8px]" style={{ color: "#94A3B8" }}>
                                  {c.seccion} · {c.disyuntor}A · {c.conexion === "tri" ? "3Ø" : "1Ø"} {c.fase || ""}
                                </p>
                              </div>
                              <span className={cn("text-[7px] font-black px-1.5 py-0.5 rounded-full border flex-shrink-0", tipo.bg, tipo.border, tipo.text)}>
                                {tipo.label.slice(0, 3).toUpperCase()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="px-4 py-2 border-t flex items-center justify-between" style={{ borderColor: "#F1F5F9", background: "#FAFBFC" }}>
                        <span className="text-[7px] font-black uppercase tracking-wider" style={{ color: "#CBD5E1" }}>
                          {dif.circuitos.length}/3 circ. · RIC N°4 Art. 4.5
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[0, 1, 2].map(i => (
                            <div key={i} className="w-1 h-3 rounded-full"
                              style={{ background: i < dif.circuitos.length ? "#2D6BE4" : "#E2E8F0" }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tabla resumen diferenciales */}
              {gruposDiferencial.length > 0 && (
                <div className="mt-4 rounded-xl overflow-hidden border" style={{ borderColor: "#E2E8F0" }}>
                  <table className="w-full">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {["ID","Tipo","In (A)","IΔn (mA)","Circuitos","Circuito mayor"].map(h => (
                          <th key={h} style={{ padding: "5px 10px", textAlign: "left", fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "#64748B" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {gruposDiferencial.map((dif, i) => {
                        const mayorCircuito = dif.circuitos.reduce((a, b) => a.disyuntor >= b.disyuntor ? a : b);
                        const tipoRCD = dif.circuitos.some(c => c.conexion === "tri") ? "4P" : "2P";
                        return (
                          <tr key={dif.id} className="border-b" style={{ borderColor: "#F1F5F9", background: i % 2 === 0 ? "#FAFBFC" : "#fff" }}>
                            <td className="px-3 py-2 text-[9px] font-black" style={{ color: "#2D6BE4" }}>{dif.id}</td>
                            <td className="px-3 py-2 text-[9px] font-bold" style={{ color: "#64748B" }}>RCD {tipoRCD}</td>
                            <td className="px-3 py-2">
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: "#EEF4FF", color: "#2D6BE4", fontFamily: MONO }}>{dif.capacidad} A</span>
                            </td>
                            <td className="px-3 py-2 text-[9px] font-black" style={{ color: "#1E3A5F", fontFamily: MONO }}>{dif.sensibilidad} mA</td>
                            <td className="px-3 py-2 text-[9px] font-bold" style={{ color: "#64748B" }}>{dif.circuitos.length}</td>
                            <td className="px-3 py-2 text-[9px] font-bold" style={{ color: "#374151" }}>
                              {mayorCircuito.nombre} · {mayorCircuito.disyuntor}A
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 rounded-xl border px-4 py-3" style={{ background: "#EEF4FF", borderColor: "#BFDBFE" }}>
                <p className="text-[9px] font-black uppercase tracking-wider mb-1.5" style={{ color: "#1D4ED8" }}>
                  Criterios normativos aplicados
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5">
                  {[
                    "Máx. 3 circuitos por diferencial — RIC N°4 Art. 4.5",
                    "Sensibilidad 30mA estándar residencial/comercial — RIC N°4",
                    "In_RCD ≥ In_disyuntor mayor del grupo (serie IEC)",
                    "RCD 2P para monofásicos · 4P si hay trifásicos",
                    "Regla de Oro: Ib ≤ In_disyuntor ≤ Iz_corr — RIC N°4 Art. 4.2",
                    "PE automático: S≤16mm² → PE=fase; >35mm² → PE=fase/2",
                  ].map(txt => (
                    <p key={txt} className="text-[9px] font-medium flex items-start gap-1.5" style={{ color: "#1D4ED8" }}>
                      <span className="flex-shrink-0 mt-0.5">•</span>{txt}
                    </p>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══ RESUMEN DE DEMANDA — bottom-line autoritario ════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "#1E3A5F" }}>
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3" style={{ background: "#0F172A" }}>
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: "#EAB308" }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#64748B" }}>
                Resumen de Demanda · RIC N°4
              </span>
            </div>
            <span className="text-[9px] font-bold" style={{ color: "#475569" }}>
              220V mono · 380V tri · kt={kt.toFixed(2)} · ka={ka.toFixed(2)}
            </span>
          </div>

          {/* Tabla oscura */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {[
                { label: "Potencia Instalada Total",             val: `${(totalW/1000).toFixed(2)} kW`,    sub: `${totalW.toLocaleString("es-CL")} W`,           color: "#E2E8F0", sep: false },
                { label: "Potencia Demandada (con FD RIC N°4)",  val: `${(totalDemW/1000).toFixed(2)} kW`, sub: `FD efectivo: ${totalW>0?(totalDemW/totalW).toFixed(2):"—"}`, color: "#94A3B8", sep: false },
                { label: "Corriente de Diseño Total",             val: `${totalIDem.toFixed(2)} A`,          sub: `I instalada: ${totalI.toFixed(1)} A`,           color: "#EAB308", sep: true  },
                { label: "Alimentador Seleccionado",             val: alimentador.cal,                       sub: `Ampa. corr: ${(alimentador.amp*kt*ka).toFixed(1)} A`, color: "#E2E8F0", sep: false },
                { label: "Disyuntor General (RIC N°2)",          val: `${tablero.disyuntorGeneralIn} A`,    sub: `Omnipolar (${tablero.polos})`,                  color: "#94A3B8", sep: false },
                { label: "Desbalance de Fases",                  val: `${desbalancePct.toFixed(1)}%`,       sub: "límite ≤10% recomendado",                       color: faseOk ? "#94A3B8" : "#FCA5A5", sep: false },
                { label: `Ocupación Ducto DN${dnDucto}`,         val: `${ocupacionPct.toFixed(1)}%`,        sub: `límite ${limOcup}%`,                            color: ductoOk ? "#94A3B8" : "#FCA5A5", sep: false },
                { label: "Cumplimiento ΔV ≤3% terminal",         val: `${cumplimiento}%`,                   sub: erroresTerminal > 0 ? `${erroresTerminal} circuito(s) exceden` : "Todos en norma", color: erroresTerminal===0?"#94A3B8":"#FCA5A5", sep: false },
              ].map(({ label, val, sub, color, sep }) => (
                <tr key={label} style={{ borderBottom: sep ? "2px solid #2D3A5A" : "1px solid #1E2D4A" }}>
                  <td style={{ padding: "6px 20px", fontSize: "10px", color: "#94A3B8", fontWeight: 400 }}>{label}</td>
                  <td style={{ padding: "6px 20px", textAlign: "right", fontFamily: MONO, fontSize: "11px", fontWeight: 700, color }}>{val}</td>
                  <td style={{ padding: "6px 16px", fontSize: "9px", color: "#475569" }}>{sub}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom-line: Corriente de Diseño prominente */}
          <div className="flex items-center justify-between px-5 py-4"
            style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                CORRIENTE DE DISEÑO TOTAL
              </p>
              <p className="text-[9px] font-semibold" style={{ color: "#374151" }}>
                Alimentador {alimentador.cal} · {tablero.disyuntorGeneralIn}A general · RIC N°4
              </p>
            </div>
            <div className="text-right">
              <p className="font-black leading-none"
                style={{
                  fontFamily: MONO,
                  fontSize: "clamp(20px, 2.5vw, 28px)",
                  color: erroresTerminal === 0 ? "#EAB308" : "#FCA5A5",
                  letterSpacing: "-0.01em",
                  textShadow: `0 0 20px ${erroresTerminal === 0 ? "rgba(234,179,8,0.3)" : "rgba(220,38,38,0.3)"}`,
                }}>
                {totalIDem.toFixed(2)} A
              </p>
              <p className="text-[9px] mt-1" style={{ color: "#475569", fontFamily: MONO }}>
                P.dem: {(totalDemW/1000).toFixed(2)} kW
              </p>
            </div>
          </div>
        </div>

        {/* ══ INFO NORMATIVA ══════════════════════════════════════════════════ */}
        <div className="rounded-xl border px-5 py-4" style={{ background: "#EEF4FF", borderColor: "#BFDBFE" }}>
          <div className="flex items-start gap-3">
            <Info size={13} style={{ color: "#2D6BE4", flexShrink: 0, marginTop: 1 }} />
            <div>
              <p className="text-[9px] font-black uppercase tracking-wider mb-2" style={{ color: "#1D4ED8" }}>
                RIC N°4 — Criterios normativos aplicados
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                {[
                  "ΔV máx. terminal: 3% (Art. 4.2.1) · ΔV máx. total: 5% (Art. 4.2.2)",
                  "Factor seguridad conductor: 125% corriente de diseño (Art. 3.1)",
                  "Ampacidad corregida: Inom × kt (temperatura) × ka (agrupamiento)",
                  "R conductor: IEC 60228 (Ω/km) — mayor precisión que solo resistividad",
                  "Ocupación ducto: ≤33% (>3 cond.) · ≤50% (≤3 cond.) — Art. 7.3",
                  "FD: alumbrado=1.0 · enchufes=0.5 · fuerza=0.75 · calef.=1.0 · clima=0.75",
                  "Monofásico: 220V 50Hz · Trifásico: 380V 50Hz · ΔV=√3×L×I×R (tri)",
                  "Desbalance de fases: ≤10% recomendado — distribuir cargas equilibradamente",
                ].map(txt => (
                  <p key={txt} className="text-[9px] font-medium flex items-start gap-1.5" style={{ color: "#1D4ED8" }}>
                    <span className="flex-shrink-0 mt-0.5">•</span>{txt}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* ══ MEMORIA PREVIEW ════════════════════════════════════════════════════ */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Eléctrica"
        normativa="RIC N°4 SEC Chile"
        proyecto={{ nombre, mandante: "Propietario", direccion: "Sin especificar", region: "Metropolitana", tipo: "Edificación", superficie: 0 }}
        secciones={[
          { titulo: "Objetivo y Alcance", contenido: `Cuadro de cargas — ${nombre}. Sistema mono/trifásico 220/380V 50Hz. kt=${kt.toFixed(2)}, ka=${ka.toFixed(2)}. ${calcs.length} circuitos.` },
          { titulo: "Normativa Aplicada", contenido: "RIC N°4 SEC. ΔV terminal ≤3% (Art. 4.2.1). ΔV total ≤5% (Art. 4.2.2). Factor seguridad 125% (Art. 3.1). Ocupación ducto: RIC N°4 Art. 7.3." },
          { titulo: "Correcciones Aplicadas", contenido: `Temperatura ambiente: ${tempAmb}°C → kt=${kt.toFixed(2)}. Agrupamiento: ${agrupamiento} conductores → ka=${ka.toFixed(2)}. Ampacidad corregida = Inom × ${(kt*ka).toFixed(3)}.` },
          { titulo: "Resumen de Cargas", contenido: `P.Instalada: ${(totalW/1000).toFixed(2)} kW | P.Demandada: ${(totalDemW/1000).toFixed(2)} kW | I.Dem: ${totalIDem.toFixed(2)} A | Alimentador: ${alimentador.cal}/${tablero.disyuntorGeneralIn}A | Desbalance: ${desbalancePct.toFixed(1)}% | Ducto DN${dnDucto}: ${ocupacionPct.toFixed(1)}%` },
          { titulo: "Tabla de Circuitos", contenido: calcs.map(c => `${c.nombre} | ${c.conexion==="tri"?"3Ø":"1Ø"} ${c.fase} | ${c.seccion} | ${c.disyuntor}A | ΔV=${c.caidaPct.toFixed(2)}% | Ampa=${c.ampacidadCorr.toFixed(1)}A | ${c.cumpleTerminal&&c.cumpleAmpacidad?"CUMPLE":"REVISAR"}`).join("\n") },
          { titulo: "Observaciones", contenido: (erroresTerminal===0&&ductoOk&&erroresAmpacidad===0&&faseOk) ? "Todos los parámetros cumplen los criterios normativos del RIC N°4." : [erroresTerminal>0?`${erroresTerminal} circuito(s) exceden ΔV 3%.`:"", erroresAmpacidad>0?`${erroresAmpacidad} circuito(s) con ampacidad insuficiente.`:"", !ductoOk?`Ocupación DN${dnDucto} excede límite ${limOcup}%.`:"", !faseOk?`Desbalance de fases ${desbalancePct.toFixed(1)}% > 10%.`:""].filter(Boolean).join(" ") },
        ]}
      />
    </div>
  );
}
