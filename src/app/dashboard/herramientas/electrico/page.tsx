"use client";
import React, { useState, useCallback, useMemo } from "react";
import {
  Zap, Plus, Trash2, Download, Eye,
  AlertTriangle, CheckCircle2, Info,
  Activity, Shield, Cable, Lightbulb,
  Wind, Flame, PlugZap, FileText, BarChart2, Copy,
  Thermometer, Layers, GitBranch,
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutoTableDoc = jsPDF & { autoTable: (opts: any) => void };

// ══════════════════════════════════════════════════════════════════════════════
//  Constantes normativas importadas desde @/lib/engines/electricUnified
//  (CONDUCTORES, TEMP_FACTORS, AGRUP_FACTORS, CONDUIT_DN, DISYUNTORES,
//   limiteOcupacion, calcCircuito, calcDemandaRIC)
// ══════════════════════════════════════════════════════════════════════════════

const TIPOS_CIRCUITO = [
  { value: "alumbrado",     label: "Alumbrado",    icon: Lightbulb, bg: "bg-yellow-500/15", border: "border-yellow-500/30", text: "text-yellow-400", defaultW: 60,   defaultFP: 0.95 },
  { value: "enchufes",      label: "Enchufes",      icon: PlugZap,   bg: "bg-blue-500/15",   border: "border-blue-500/30",   text: "text-blue-400",   defaultW: 200,  defaultFP: 0.95 },
  { value: "fuerza",        label: "Fuerza",        icon: Zap,       bg: "bg-orange-500/15", border: "border-orange-500/30", text: "text-orange-400", defaultW: 1500, defaultFP: 0.85 },
  { value: "calefaccion",   label: "Calefacción",   icon: Flame,     bg: "bg-red-500/15",    border: "border-red-500/30",    text: "text-red-400",    defaultW: 2000, defaultFP: 1.00 },
  { value: "climatizacion", label: "Climatización", icon: Wind,      bg: "bg-cyan-500/15",   border: "border-cyan-500/30",   text: "text-cyan-400",   defaultW: 3000, defaultFP: 0.85 },
] as const;

type TipoCircuito = "alumbrado" | "enchufes" | "fuerza" | "calefaccion" | "climatizacion";
type Conexion = "mono" | "tri";
type Fase = "L1" | "L2" | "L3" | "";

// ══════════════════════════════════════════════════════════════════════════════
//  INTERFACES
// ══════════════════════════════════════════════════════════════════════════════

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

// ══════════════════════════════════════════════════════════════════════════════
//  Motor de cálculo: importado desde @/lib/engines/electricUnified
//  (calcCircuito, calcDemandaRIC — Regla de Oro Ib ≤ In ≤ Iz, ρ₇₀=0.02134)
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════════════════════════════════════

let nextId = 1;
function genId() { return `c${nextId++}`; }

const FASE_COLORS: Record<string, string> = {
  L1: "text-red-400 bg-red-500/10 border-red-500/20",
  L2: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  L3: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  "": "text-slate-400 bg-slate-500/10 border-slate-500/20",
};

// ══════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ══════════════════════════════════════════════════════════════════════════════

export default function ElectricoPage() {
  const [previewOpen,    setPreviewOpen]    = useState(false);
  const [nombre,         setNombre]         = useState("Tablero Principal");
  const [longAlim,       setLongAlim]       = useState(10);
  const [tempAmb,        setTempAmb]        = useState(30);
  const [agrupamiento,   setAgrupamiento]   = useState(3);
  const [dnDucto,        setDnDucto]        = useState(25);
  const [tabActiva,      setTabActiva]      = useState<"tabla" | "fases" | "ducto" | "resumen" | "dif">("tabla");
  const [editId,         setEditId]         = useState<string | null>(null);

  const [circuitos, setCircuitos] = useState<Circuito[]>([
    { id: genId(), nombre: "Alumbrado Estar-Comedor", tipo: "alumbrado",    conexion: "mono", fase: "L1", potencia: 60,   cantidad: 8, longitud: 18, fp: 0.95 },
    { id: genId(), nombre: "Enchufes Dormitorios",    tipo: "enchufes",     conexion: "mono", fase: "L2", potencia: 200,  cantidad: 6, longitud: 22, fp: 0.95 },
    { id: genId(), nombre: "Cocina Eléctrica",        tipo: "fuerza",       conexion: "mono", fase: "L3", potencia: 4000, cantidad: 1, longitud: 12, fp: 0.95 },
    { id: genId(), nombre: "Calefactor Baño",         tipo: "calefaccion",  conexion: "mono", fase: "L1", potencia: 1500, cantidad: 1, longitud: 8,  fp: 1.00 },
    { id: genId(), nombre: "Motor Bomba Agua",        tipo: "fuerza",       conexion: "tri",  fase: "",   potencia: 3700, cantidad: 1, longitud: 25, fp: 0.85 },
  ]);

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

  const totalW        = useMemo(() => calcs.reduce((s, c) => s + c.potenciaTotal,   0), [calcs]);
  const totalDemW     = useMemo(() => calcs.reduce((s, c) => s + c.potenciaDemanda, 0), [calcs]);
  const totalI        = useMemo(() => calcs.reduce((s, c) => s + c.corriente,        0), [calcs]);
  const totalIDem     = useMemo(() => calcs.reduce((s, c) => s + c.corrienteDemanda, 0), [calcs]);

  const alimentador   = CONDUCTORES.find(co => co.amp * kt * ka >= totalIDem * 1.25) ?? CONDUCTORES[CONDUCTORES.length - 1];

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
        f.L1 += c.potenciaDemanda / 3;
        f.L2 += c.potenciaDemanda / 3;
        f.L3 += c.potenciaDemanda / 3;
      } else if (c.fase === "L1") { f.L1 += c.potenciaDemanda; }
      else if (c.fase === "L2")   { f.L2 += c.potenciaDemanda; }
      else if (c.fase === "L3")   { f.L3 += c.potenciaDemanda; }
      else {
        f.L1 += c.potenciaDemanda / 3;
        f.L2 += c.potenciaDemanda / 3;
        f.L3 += c.potenciaDemanda / 3;
      }
    });
    return f;
  }, [calcs]);

  const faseWArr     = [faseW.L1, faseW.L2, faseW.L3];
  const faseMax      = Math.max(...faseWArr);
  const faseMin      = Math.min(...faseWArr);
  const faseAvg      = (faseW.L1 + faseW.L2 + faseW.L3) / 3;
  const desbalancePct= faseAvg > 0 ? ((faseMax - faseMin) / faseAvg) * 100 : 0;
  const faseOk       = desbalancePct <= 10; // ≤10% recomendado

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

  // ── Diferenciales agrupados (máx. 3 circuitos/RCD — RIC N°4 Art. 4.5) ────
  const gruposDiferencial = useMemo(() => {
    const DIF_SERIE = [25, 40, 63, 80, 100, 125];
    const grupos: { id: string; capacidad: number; sensibilidad: number; circuitos: CircuitoCalc[] }[] = [];
    let grupo: CircuitoCalc[] = [];
    calcs.forEach((c, idx) => {
      grupo.push(c);
      if (grupo.length === 3 || idx === calcs.length - 1) {
        const maxBreaker = Math.max(...grupo.map(x => x.disyuntor));
        const capacidad = DIF_SERIE.find(d => d >= maxBreaker) ?? 125;
        grupos.push({ id: `DIF-${grupos.length + 1}`, capacidad, sensibilidad: 30, circuitos: [...grupo] });
        grupo = [];
      }
    });
    return grupos;
  }, [calcs]);

  // ── Clase de empalme — SEC Chile ─────────────────────────────────────────
  const empalme = useMemo(() => {
    const tienesTri = calcs.some(c => c.conexion === "tri");
    return verificarClaseEmpalme(totalDemW, tienesTri ? "tri" : "mono");
  }, [calcs, totalDemW]);

  // ── Errores Regla de Oro (Ib ≤ In ≤ Iz_corr) ────────────────────────────
  const erroresReglaOro = calcs.filter(c => !c.cumpleReglaOro).length;

  // ── Resumen por tipo ──────────────────────────────────────────────────────
  const resumenTipo = useMemo(() => TIPOS_CIRCUITO.map(t => {
    const g = calcs.filter(c => c.tipo === t.value);
    return { ...t, count: g.length, w: g.reduce((s, c) => s + c.potenciaTotal, 0), wd: g.reduce((s, c) => s + c.potenciaDemanda, 0) };
  }).filter(t => t.count > 0), [calcs]);

  // ── Acciones ──────────────────────────────────────────────────────────────
  const addCircuito = useCallback((tipo: TipoCircuito) => {
    const t = TIPOS_CIRCUITO.find(t => t.value === tipo)!;
    setCircuitos(prev => [...prev, { id: genId(), nombre: `${t.label} ${prev.length + 1}`, tipo, conexion: "mono", fase: "", potencia: t.defaultW, cantidad: 1, longitud: 20, fp: t.defaultFP }]);
  }, []);

  const upd = useCallback((id: string, field: keyof Circuito, value: string | number) => {
    setCircuitos(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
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

  // ── Exportar PDF ──────────────────────────────────────────────────────────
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
        `${c.disyuntor}A`, `${c.diferencial}A/${c.sensibilidad}mA`, c.caidaPct.toFixed(2)+"%", c.caidaTotal.toFixed(2)+"%",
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

  // ── Exportar Word ─────────────────────────────────────────────────────────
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
        { descripcion: "Potencia instalada total", valor: (totalW/1000).toFixed(2), unidad: "kW", limiteNormativo: "—", normativa: "RIC N°4", cumple: true },
        { descripcion: "Potencia demandada total",  valor: (totalDemW/1000).toFixed(2), unidad: "kW", limiteNormativo: "—", normativa: "RIC N°4 Tabla A", cumple: true },
        { descripcion: "Corriente demandada total", valor: totalIDem.toFixed(2), unidad: "A", limiteNormativo: `${(alimentador.amp*kt*ka).toFixed(1)}A corr.`, normativa: "RIC N°4", cumple: totalIDem * 1.25 <= alimentador.amp * kt * ka },
        { descripcion: "Ocupación ducto", valor: ocupacionPct.toFixed(1), unidad: "%", limiteNormativo: `≤${limOcup}%`, normativa: "RIC N°4 Art. 7.3", cumple: ductoOk },
        { descripcion: "Desbalance de fases", valor: desbalancePct.toFixed(1), unidad: "%", limiteNormativo: "≤10%", normativa: "RIC N°4", cumple: faseOk },
        { descripcion: "Cumplimiento ΔV terminal", valor: `${calcs.length-erroresTerminal}/${calcs.length}`, unidad: "circ.", limiteNormativo: "100%", normativa: "RIC N°4 Art. 4.2.1", cumple: erroresTerminal===0 },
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
  const inputCls = "rounded-xl px-2.5 py-2 text-sm font-bold outline-none transition-all";
  const inputStyle = { background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" };

  return (
    <div className="space-y-4 pb-20">

      {/* ── HEADER ──────────────────────────────────────────────────── */}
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
                  <span className="text-[9px] text-yellow-400/60 font-semibold">
                    220V Mono · 380V Tri · kt={kt.toFixed(2)} · ka={ka.toFixed(2)} · DN{dnDucto}
                  </span>
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              Cuadro de Cargas Eléctrico
            </h1>
            <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
              Secciones · Disyuntores · ΔV · Ampacidad corregida · Ductos · Equilibrio de fases
            </p>
          </div>
          <div className="flex gap-2 shrink-0 flex-wrap justify-end">
            <button onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all hover:scale-[1.02]"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}>
              <Eye size={14} /> Preview
            </button>
            <button onClick={exportarWord}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-blue-700/20 bg-gradient-to-r from-blue-700 to-blue-600 text-white">
              <FileText size={14} /> Word
            </button>
            <button onClick={exportarPDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-yellow-500/20 bg-gradient-to-r from-yellow-500 to-yellow-400 text-black">
              <Download size={14} /> PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI CARDS ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: "P. Instalada",   value: `${(totalW/1000).toFixed(2)} kW`,      sub: `${totalW.toLocaleString("es-CL")} W`,           icon: Activity,     border: "border-yellow-500/25", iconBg: "bg-yellow-500/15",  iconColor: "text-yellow-400",  grad: "from-yellow-500/15",  ok: true },
          { label: "P. Demandada",   value: `${(totalDemW/1000).toFixed(2)} kW`,   sub: `FD=${totalW>0?(totalDemW/totalW).toFixed(2):"—"}`, icon: BarChart2,    border: "border-emerald-500/25",iconBg: "bg-emerald-500/15", iconColor: "text-emerald-400", grad: "from-emerald-500/15", ok: true },
          { label: "I. Demandada",   value: `${totalIDem.toFixed(1)} A`,            sub: `I.inst: ${totalI.toFixed(1)} A`,               icon: Zap,          border: "border-orange-500/25", iconBg: "bg-orange-500/15",  iconColor: "text-orange-400",  grad: "from-orange-500/15",  ok: true },
          { label: "Alimentador",    value: alimentador.cal,                         sub: `${tablero.disyuntorGeneralIn}A · Icorr:${(alimentador.amp*kt*ka).toFixed(0)}A`, icon: Cable, border: "border-blue-500/25", iconBg: "bg-blue-500/15", iconColor: "text-blue-400", grad: "from-blue-500/15", ok: true },
          { label: "Ducto DN"+dnDucto, value: `${ocupacionPct.toFixed(1)}%`,        sub: `Lím: ${limOcup}% · ${agrupamiento} cond.`,     icon: Layers,       border: ductoOk?"border-emerald-500/25":"border-red-500/25", iconBg: ductoOk?"bg-emerald-500/15":"bg-red-500/15", iconColor: ductoOk?"text-emerald-400":"text-red-400", grad: ductoOk?"from-emerald-500/15":"from-red-500/15", ok: ductoOk },
          { label: "Cumple ΔV ≤3%", value: `${cumplimiento}%`,                     sub: erroresTerminal>0?`${erroresTerminal} exceden`:"Todos en norma",  icon: Shield, border: erroresTerminal===0?"border-emerald-500/25":"border-red-500/25", iconBg: erroresTerminal===0?"bg-emerald-500/15":"bg-red-500/15", iconColor: erroresTerminal===0?"text-emerald-400":"text-red-400", grad: erroresTerminal===0?"from-emerald-500/15":"from-red-500/15", ok: erroresTerminal===0 },
        ].map((k, i) => (
          <motion.div key={k.label}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.25 }}
            className={cn("relative overflow-hidden rounded-2xl border p-4 transition-all hover:scale-[1.02]", k.border)}
            style={{ background: "var(--bg-surface)" }}>
            <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent opacity-60 pointer-events-none", k.grad)} />
            <div className="relative">
              <div className="flex items-start justify-between mb-2.5">
                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center", k.iconBg)}>
                  <k.icon size={13} className={k.iconColor} />
                </div>
                <span className={cn("text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full", k.ok ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400")}>
                  {k.ok ? "OK" : "REV"}
                </span>
              </div>
              <p className="text-[8px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>{k.label}</p>
              <p className={cn("text-xl font-black tracking-tight leading-none mb-0.5", k.iconColor)}>{k.value}</p>
              <p className="text-[8px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── EMPALME WARNING ─────────────────────────────────────────── */}
      {empalme.advertencia && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
          <AlertTriangle size={14} className="text-amber-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-[9px] font-black text-amber-400 uppercase tracking-wider mb-0.5">
              Clase Empalme {empalme.clase} — SEC Chile
            </p>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>{empalme.advertencia}</p>
          </div>
        </div>
      )}

      {/* ── TABLERO COMPONENTES WARNING ─────────────────────────────── */}
      <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-4 flex items-start gap-3">
        <Shield size={14} className="text-indigo-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-[9px] font-black text-indigo-700 uppercase tracking-wider mb-0.5">
            Componentes Obligatorios de Tablero (RIC N°2)
          </p>
          <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
            <ul className="list-disc list-inside space-y-0.5 text-slate-700">
              <li><span className="font-bold text-indigo-900">Disyuntor General:</span> {tablero.disyuntorGeneralIn}A Omnipolar ({tablero.polos})</li>
              <li><span className="font-bold text-indigo-900">Señalización (Luces Piloto):</span> {tablero.lucesPiloto} unidad(es) de presencia de tensión.</li>
              <li><span className="font-bold text-indigo-900">Protección Pilotos:</span> {tablero.proteccionPiloto}</li>
            </ul>
          </div>
        </div>
      </div>

      {/* ── PANEL CONFIGURACIÓN ──────────────────────────────────────── */}
      <div className="rounded-2xl border p-4" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div className="flex flex-wrap items-center gap-4">

          {/* Nombre */}
          <div className="flex items-center gap-2 flex-1 min-w-[160px]">
            <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>Tablero</label>
            <input value={nombre} onChange={e => setNombre(e.target.value)}
              className={cn(inputCls, "flex-1")} style={inputStyle}
              onFocus={e => e.target.style.borderColor = "#eab308"}
              onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
          </div>

          {/* Long. alimentador */}
          <div className="flex items-center gap-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>L.Alim</label>
            <input type="number" value={longAlim} min={0} max={500} onChange={e => setLongAlim(+e.target.value)}
              className={cn(inputCls, "w-16 text-right")} style={inputStyle}
              onFocus={e => e.target.style.borderColor = "#eab308"}
              onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
            <span className="text-[9px] font-bold" style={{ color: "var(--text-muted)" }}>m</span>
          </div>

          {/* Temperatura */}
          <div className="flex items-center gap-1.5">
            <Thermometer size={12} className="text-orange-400 shrink-0" />
            <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>T°amb</label>
            <select value={tempAmb} onChange={e => setTempAmb(+e.target.value)}
              className={cn(inputCls, "pr-1")} style={inputStyle}>
              {Object.keys(TEMP_FACTORS).map(t => (
                <option key={t} value={t} style={{ background: "var(--bg-elevated)" }}>{t}°C → kt={TEMP_FACTORS[+t]}</option>
              ))}
            </select>
          </div>

          {/* Agrupamiento */}
          <div className="flex items-center gap-1.5">
            <Layers size={12} className="text-purple-400 shrink-0" />
            <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>Agrup.</label>
            <select value={agrupamiento} onChange={e => setAgrupamiento(+e.target.value)}
              className={cn(inputCls, "pr-1")} style={inputStyle}>
              {Object.entries(AGRUP_FACTORS).map(([n, f]) => (
                <option key={n} value={n} style={{ background: "var(--bg-elevated)" }}>{n} cond → ka={f}</option>
              ))}
            </select>
          </div>

          {/* DN ducto */}
          <div className="flex items-center gap-1.5">
            <label className="text-[9px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>DN Ducto</label>
            <select value={dnDucto} onChange={e => setDnDucto(+e.target.value)}
              className={cn(inputCls, "pr-1")} style={inputStyle}>
              {CONDUIT_DN.map(d => (
                <option key={d.dn} value={d.dn} style={{ background: "var(--bg-elevated)" }}>DN{d.dn} (Ø{d.dInt}mm)</option>
              ))}
            </select>
          </div>

          <div className="w-px h-5 shrink-0" style={{ background: "var(--border-subtle)" }} />

          {/* Botones agregar */}
          <div className="flex gap-1.5 flex-wrap">
            {TIPOS_CIRCUITO.map(t => (
              <button key={t.value} onClick={() => addCircuito(t.value as TipoCircuito)}
                className={cn("flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-wider border transition-all hover:scale-[1.04]", t.bg, t.border, t.text)}>
                <t.icon size={9} /><Plus size={8} />{t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── TABS ─────────────────────────────────────────────────────── */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--bg-elevated)" }}>
        {([
          { id: "tabla",   label: "Circuitos",       icon: Zap,       count: calcs.length },
          { id: "fases",   label: "Equilibrio Fases", icon: GitBranch, count: null, alert: !faseOk },
          { id: "ducto",   label: "Ducto",            icon: Layers,    count: null, alert: !ductoOk },
          { id: "resumen", label: "Resumen Tipo",     icon: BarChart2, count: resumenTipo.length },
          { id: "dif",     label: "Diferenciales",    icon: Shield,    count: gruposDiferencial.length, alert: erroresReglaOro > 0 },
        ] as const).map(tab => (
          <button key={tab.id} onClick={() => setTabActiva(tab.id as typeof tabActiva)}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wide transition-all flex-1 justify-center",
              tabActiva === tab.id
                ? "bg-yellow-500 text-black shadow-lg shadow-yellow-500/20"
                : "hover:opacity-70"
            )}
            style={tabActiva !== tab.id ? { color: "var(--text-muted)" } : {}}>
            <tab.icon size={11} />
            {tab.label}
            {tab.count !== null && <span className={cn("text-[8px] px-1.5 py-0.5 rounded-full font-black", tabActiva === tab.id ? "bg-black/20" : "bg-yellow-500/15 text-yellow-400")}>{tab.count}</span>}
            {"alert" in tab && tab.alert && <span className="w-1.5 h-1.5 rounded-full bg-red-400" />}
          </button>
        ))}
      </div>

      {/* ── TAB: TABLA DE CIRCUITOS ──────────────────────────────────── */}
      <AnimatePresence mode="wait">
        {tabActiva === "tabla" && (
          <motion.div key="tabla" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
            className="rounded-2xl border overflow-hidden"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>

            {/* Header tabla */}
            <div className="flex items-center justify-between px-5 py-3 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
              <div>
                <p className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>Circuitos — {nombre}</p>
                <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{calcs.length} circ. · {(totalW/1000).toFixed(2)}kW inst. · {(totalDemW/1000).toFixed(2)}kW dem. · kt={kt.toFixed(2)} × ka={ka.toFixed(2)}</p>
              </div>
              <div className="flex gap-2">
                {erroresReglaOro > 0 && <span className="text-[8px] font-black px-2 py-1 rounded-full bg-red-600/10 border border-red-600/20 text-red-400">⚠ {erroresReglaOro} regla oro</span>}
                {erroresAmpacidad > 0 && <span className="text-[8px] font-black px-2 py-1 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400">⚠ {erroresAmpacidad} ampac.</span>}
                {erroresTotal > 0 && <span className="text-[8px] font-black px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400">⚠ {erroresTotal} ΔVtot&gt;5%</span>}
                <span className={cn("text-[8px] font-black px-2 py-1 rounded-full border", erroresTerminal===0 ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400")}>
                  {erroresTerminal===0 ? `✓ ${calcs.length}/${calcs.length} ΔV≤3%` : `✗ ${erroresTerminal} exceden ΔV 3%`}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
                    {["#","Circuito","Tipo","Conex.","Fase","FD","P.Unit","Cant","L(m)","FP","P.Total","P.Dem.","I(A)","Sección","Ampa.corr","Disyuntor","Dif.","ΔV%","ΔVtot%",""].map(h => (
                      <th key={h} className="px-2 py-2.5 text-[8px] font-black uppercase tracking-widest whitespace-nowrap" style={{ color: "var(--text-muted)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence>
                    {calcs.map((c, i) => {
                      const tipo  = TIPOS_CIRCUITO.find(t => t.value === c.tipo)!;
                      const ok    = c.cumpleTerminal && c.cumpleAmpacidad && c.cumpleReglaOro;
                      const rowBg = !ok ? "rgba(239,68,68,0.04)" : "transparent";
                      return (
                        <motion.tr key={c.id}
                          initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }}
                          transition={{ duration: 0.15 }} className="group"
                          style={{ borderBottom: "1px solid var(--border-subtle)", background: rowBg }}
                          onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-elevated)")}
                          onMouseLeave={e => (e.currentTarget.style.background = rowBg)}>

                          <td className="px-2 py-2 text-xs font-black" style={{ color: "var(--text-muted)" }}>{i+1}</td>

                          {/* Nombre */}
                          <td className="px-2 py-2 min-w-[140px]">
                            {editId === c.id ? (
                              <input value={c.nombre} onChange={e => upd(c.id,"nombre",e.target.value)}
                                onBlur={() => setEditId(null)} onKeyDown={e => e.key==="Enter"&&setEditId(null)} autoFocus
                                className="rounded-lg px-2 py-1 text-xs font-bold w-36 outline-none"
                                style={{ background: "var(--bg-elevated)", border: "1px solid #eab308", color: "var(--text-primary)" }} />
                            ) : (
                              <span className="text-xs font-bold cursor-pointer hover:text-yellow-400 transition-colors"
                                style={{ color: "var(--text-primary)" }} onClick={() => setEditId(c.id)} title="Clic para editar">{c.nombre}</span>
                            )}
                          </td>

                          {/* Tipo */}
                          <td className="px-2 py-2">
                            <select value={c.tipo} onChange={e => upd(c.id,"tipo",e.target.value)}
                              className={cn("text-[7px] font-black uppercase px-2 py-1 rounded-full border outline-none cursor-pointer", tipo.bg, tipo.border, tipo.text)}
                              style={{ background: "transparent" }}>
                              {TIPOS_CIRCUITO.map(t => <option key={t.value} value={t.value} style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>{t.label}</option>)}
                            </select>
                          </td>

                          {/* Conexión mono/tri */}
                          <td className="px-2 py-2">
                            <select value={c.conexion} onChange={e => upd(c.id,"conexion",e.target.value as Conexion)}
                              className="text-[8px] font-black px-2 py-1 rounded-lg border outline-none cursor-pointer"
                              style={{ background: c.conexion==="tri" ? "rgba(168,85,247,0.1)" : "rgba(234,179,8,0.1)", borderColor: c.conexion==="tri" ? "rgba(168,85,247,0.3)" : "rgba(234,179,8,0.3)", color: c.conexion==="tri" ? "#c084fc" : "#facc15" }}>
                              <option value="mono" style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>1Ø 220V</option>
                              <option value="tri"  style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>3Ø 380V</option>
                            </select>
                          </td>

                          {/* Fase */}
                          <td className="px-2 py-2">
                            {c.conexion === "mono" ? (
                              <select value={c.fase} onChange={e => upd(c.id,"fase",e.target.value as Fase)}
                                className={cn("text-[8px] font-black px-2 py-1 rounded-lg border outline-none cursor-pointer", FASE_COLORS[c.fase])}
                                style={{ background: "transparent" }}>
                                <option value=""   style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>—</option>
                                <option value="L1" style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>L1</option>
                                <option value="L2" style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>L2</option>
                                <option value="L3" style={{ background: "var(--bg-elevated)", color: "var(--text-primary)" }}>L3</option>
                              </select>
                            ) : (
                              <span className="text-[8px] font-black px-2 py-1 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20">3Ø</span>
                            )}
                          </td>

                          {/* FD */}
                          <td className="px-2 py-2 text-[9px] font-black text-center" style={{ color: "var(--text-muted)" }}>{c.fd.toFixed(2)}</td>

                          {/* P. Unit */}
                          <td className="px-2 py-2">
                            <input type="number" value={c.potencia} onChange={e => upd(c.id,"potencia",+e.target.value)}
                              className="w-18 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none"
                              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)", width: "72px" }}
                              onFocus={e => e.target.style.borderColor="#eab308"} onBlur={e => e.target.style.borderColor="var(--border-subtle)"} />
                          </td>

                          {/* Cantidad */}
                          <td className="px-2 py-2">
                            <input type="number" value={c.cantidad} min={1} onChange={e => upd(c.id,"cantidad",+e.target.value)}
                              className="w-12 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none"
                              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                              onFocus={e => e.target.style.borderColor="#eab308"} onBlur={e => e.target.style.borderColor="var(--border-subtle)"} />
                          </td>

                          {/* Longitud */}
                          <td className="px-2 py-2">
                            <input type="number" value={c.longitud} onChange={e => upd(c.id,"longitud",+e.target.value)}
                              className="w-14 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none"
                              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                              onFocus={e => e.target.style.borderColor="#eab308"} onBlur={e => e.target.style.borderColor="var(--border-subtle)"} />
                          </td>

                          {/* FP */}
                          <td className="px-2 py-2">
                            <input type="number" value={c.fp} step={0.01} min={0.5} max={1} onChange={e => upd(c.id,"fp",+e.target.value)}
                              className="w-16 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none"
                              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                              onFocus={e => e.target.style.borderColor="#eab308"} onBlur={e => e.target.style.borderColor="var(--border-subtle)"} />
                          </td>

                          {/* P. Total */}
                          <td className="px-2 py-2 text-xs font-black text-right" style={{ color: "var(--text-primary)" }}>
                            {c.potenciaTotal.toLocaleString("es-CL")} W
                          </td>

                          {/* P. Demanda */}
                          <td className="px-2 py-2 text-xs font-black text-right text-emerald-400">
                            {c.potenciaDemanda.toFixed(0)} W
                          </td>

                          {/* Corriente */}
                          <td className="px-2 py-2 text-xs font-black text-right text-yellow-400">
                            {c.corriente.toFixed(2)} A
                          </td>

                          {/* Sección + PE */}
                          <td className="px-2 py-2">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                {c.seccion}
                              </span>
                              <span className="text-[6px] font-bold text-slate-400/70 pl-0.5">PE: {c.seccionPE}mm²</span>
                            </div>
                          </td>

                          {/* Ampacidad corregida */}
                          <td className="px-2 py-2">
                            <span className={cn("text-[8px] font-black px-1.5 py-0.5 rounded-lg border",
                              c.cumpleAmpacidad ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20")}>
                              {c.ampacidadCorr.toFixed(1)} A
                            </span>
                          </td>

                          {/* Disyuntor + Regla de Oro */}
                          <td className="px-2 py-2">
                            <div className="flex flex-col gap-0.5">
                              <span className={cn("text-[8px] font-black px-1.5 py-0.5 rounded-lg border",
                                c.cumpleReglaOro
                                  ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                                  : "bg-red-500/10 text-red-400 border-red-500/20")}>
                                {c.disyuntor} A
                              </span>
                              {!c.cumpleReglaOro && (
                                <span className="text-[6px] font-black text-red-400/80 pl-0.5">⚠ Ib≤In≤Iz</span>
                              )}
                            </div>
                          </td>

                          {/* Diferencial */}
                          <td className="px-2 py-2">
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 whitespace-nowrap">
                              {c.diferencial}A / {c.sensibilidad}mA
                            </span>
                          </td>

                          {/* ΔV terminal */}
                          <td className="px-2 py-2">
                            <span className={cn("text-[8px] font-black px-1.5 py-0.5 rounded-lg border",
                              c.cumpleTerminal ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20")}>
                              {c.caidaPct.toFixed(2)}%
                            </span>
                          </td>

                          {/* ΔV total */}
                          <td className="px-2 py-2">
                            <span className={cn("text-[8px] font-black px-1.5 py-0.5 rounded-lg border",
                              c.cumpleTotal ? "bg-slate-500/10 text-slate-400 border-slate-500/20" : "bg-amber-500/10 text-amber-400 border-amber-500/20")}>
                              {c.caidaTotal.toFixed(2)}%
                            </span>
                          </td>

                          {/* Acciones */}
                          <td className="px-2 py-2">
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                              {ok ? <CheckCircle2 size={12} className="text-emerald-400" /> : <AlertTriangle size={12} className="text-red-400 animate-pulse" />}
                              <button onClick={() => duplicar(c.id)}
                                className="w-5 h-5 rounded flex items-center justify-center hover:bg-blue-500/10 hover:text-blue-400 transition-all"
                                style={{ color: "var(--text-muted)" }} title="Duplicar"><Copy size={9} /></button>
                              <button onClick={() => remove(c.id)}
                                className="w-5 h-5 rounded flex items-center justify-center hover:bg-red-500/10 hover:text-red-400 transition-all"
                                style={{ color: "var(--text-muted)" }} title="Eliminar"><Trash2 size={9} /></button>
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </AnimatePresence>

                  {/* Totales */}
                  {calcs.length > 0 && (
                    <tr style={{ background: "var(--bg-elevated)", borderTop: "2px solid #eab308" }}>
                      <td colSpan={10} className="px-2 py-2.5 text-[8px] font-black uppercase tracking-widest text-yellow-400">TOTALES</td>
                      <td className="px-2 py-2.5 text-sm font-black text-right text-yellow-400">{totalW.toLocaleString("es-CL")} W</td>
                      <td className="px-2 py-2.5 text-sm font-black text-right text-emerald-400">{totalDemW.toFixed(0)} W</td>
                      <td className="px-2 py-2.5 text-xs font-black text-right text-yellow-400">{totalIDem.toFixed(2)} A</td>
                      <td className="px-2 py-2.5"><span className="text-[8px] font-black px-1.5 py-0.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">{alimentador.cal}</span></td>
                      <td className="px-2 py-2.5"><span className="text-[8px] font-black px-1.5 py-0.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">{(alimentador.amp*kt*ka).toFixed(1)} A</span></td>
                      <td className="px-2 py-2.5"><span className="text-[8px] font-black px-1.5 py-0.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">{tablero.disyuntorGeneralIn} A</span></td>
                      <td colSpan={3} />
                    </tr>
                  )}
                  {calcs.length === 0 && (
                    <tr><td colSpan={19} className="px-6 py-14 text-center">
                      <Zap size={28} className="text-yellow-500/20 mx-auto mb-3" />
                      <p className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>Sin circuitos. Agrega uno arriba.</p>
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* ── TAB: EQUILIBRIO DE FASES ──────────────────────────────── */}
        {tabActiva === "fases" && (
          <motion.div key="fases" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
            className="rounded-2xl border p-6" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>

            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>Equilibrio de Fases</h2>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--text-muted)" }}>Distribución de potencia demandada por fase · recomendado ≤10% desbalance</p>
              </div>
              <span className={cn("text-xs font-black px-3 py-1.5 rounded-xl border", faseOk ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400")}>
                {faseOk ? "✓ Balanceado" : `⚠ Desbalance ${desbalancePct.toFixed(1)}%`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6">
              {([["L1", faseW.L1, "from-red-500/20", "bg-red-500/15", "border-red-500/25", "text-red-400", "bg-red-500"],
                 ["L2", faseW.L2, "from-yellow-500/20", "bg-yellow-500/15", "border-yellow-500/25", "text-yellow-400", "bg-yellow-500"],
                 ["L3", faseW.L3, "from-blue-500/20", "bg-blue-500/15", "border-blue-500/25", "text-blue-400", "bg-blue-500"],
              ] as const).map(([fase, w, grad, ibg, iborder, itxt, bar]) => (
                <div key={fase} className={cn("relative overflow-hidden rounded-2xl border p-5", iborder)} style={{ background: "var(--bg-elevated)" }}>
                  <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent opacity-40 pointer-events-none", grad)} />
                  <div className="relative">
                    <div className="flex items-center justify-between mb-3">
                      <span className={cn("text-2xl font-black", itxt)}>{fase}</span>
                      <span className={cn("text-[9px] font-black px-2 py-0.5 rounded-full", ibg, itxt)}>
                        {faseAvg > 0 ? ((w / faseAvg - 1) * 100).toFixed(1) : "0.0"}% vs prom.
                      </span>
                    </div>
                    <p className={cn("text-3xl font-black leading-none mb-1", itxt)}>{(w / 1000).toFixed(2)}<span className="text-base ml-1">kW</span></p>
                    <p className="text-[9px] mb-3" style={{ color: "var(--text-muted)" }}>{w.toFixed(0)} W dem. · {(w/(220*0.95)).toFixed(1)} A est.</p>
                    {/* Barra */}
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-surface)" }}>
                      <div className={cn("h-full rounded-full", bar)}
                        style={{ width: `${faseMax > 0 ? (w / faseMax) * 100 : 0}%`, transition: "width 0.4s ease" }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Detalle circuitos por fase */}
            <div className="grid grid-cols-1 gap-2">
              {(["L1","L2","L3"] as const).map(fase => {
                const circ = calcs.filter(c => c.conexion==="mono" && c.fase===fase);
                const triCirc = calcs.filter(c => c.conexion==="tri");
                if (circ.length === 0 && triCirc.length === 0) return null;
                return (
                  <div key={fase} className="rounded-xl border px-4 py-3" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={cn("text-[9px] font-black px-2 py-0.5 rounded-full border", FASE_COLORS[fase])}>{fase}</span>
                      <span className="text-[9px] font-bold" style={{ color: "var(--text-muted)" }}>
                        {circ.length} circuito{circ.length!==1?"s":""} mono{triCirc.length>0?` + ${triCirc.length} trifásico(s) ÷3`:""}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {circ.map(c => (
                        <span key={c.id} className="text-[8px] font-bold px-2 py-0.5 rounded-lg" style={{ background: "var(--bg-surface)", color: "var(--text-secondary)" }}>
                          {c.nombre} ({c.potenciaDemanda.toFixed(0)}W)
                        </span>
                      ))}
                      {triCirc.map(c => (
                        <span key={c.id} className="text-[8px] font-bold px-2 py-0.5 rounded-lg bg-purple-500/10 text-purple-400">
                          {c.nombre} (÷3 = {(c.potenciaDemanda/3).toFixed(0)}W)
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* ── TAB: DUCTO ───────────────────────────────────────────── */}
        {tabActiva === "ducto" && (
          <motion.div key="ducto" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
            className="rounded-2xl border p-6" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>

            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>Ocupación de Ducto</h2>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--text-muted)" }}>Cálculo geométrico: Σárea conductores / área interior conduit · RIC N°4 Art. 7.3</p>
              </div>
              <span className={cn("text-xs font-black px-3 py-1.5 rounded-xl border", ductoOk ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400")}>
                {ductoOk ? `✓ ${ocupacionPct.toFixed(1)}% ≤ ${limOcup}%` : `✗ ${ocupacionPct.toFixed(1)}% > ${limOcup}%`}
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[
                { label: "DN Conduit",      value: `DN ${dnDucto}`,                sub: `Ø int. ${conduit.dInt} mm` },
                { label: "Área interior",   value: `${(aDucto).toFixed(1)} mm²`,   sub: `π × (${(conduit.dInt/2).toFixed(1)})²` },
                { label: "N° Conductores",  value: `${agrupamiento}`,              sub: `Σ n° cond. activos` },
                { label: "Ocupación",       value: `${ocupacionPct.toFixed(1)}%`,  sub: `Límite: ${limOcup}%` },
              ].map(k => (
                <div key={k.label} className="rounded-xl border p-4" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
                  <p className="text-[8px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>{k.label}</p>
                  <p className="text-xl font-black text-yellow-400">{k.value}</p>
                  <p className="text-[8px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
                </div>
              ))}
            </div>

            {/* Barra de ocupación */}
            <div className="mb-6">
              <div className="flex justify-between text-[9px] font-black mb-1.5" style={{ color: "var(--text-muted)" }}>
                <span>0%</span>
                <span className="text-green-400">33%</span>
                <span className="text-amber-400">50%</span>
                <span className="text-red-400">100%</span>
              </div>
              <div className="relative h-6 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
                {/* zonas de color */}
                <div className="absolute inset-0 flex">
                  <div className="h-full bg-emerald-500/20" style={{ width: "33%" }} />
                  <div className="h-full bg-amber-500/20" style={{ width: "17%" }} />
                  <div className="h-full bg-red-500/20" style={{ width: "50%" }} />
                </div>
                {/* barra actual */}
                <div className={cn("absolute left-0 top-0 h-full rounded-full transition-all duration-500", ductoOk ? "bg-emerald-500/70" : "bg-red-500/70")}
                  style={{ width: `${Math.min(ocupacionPct, 100)}%` }} />
                {/* valor */}
                <div className="absolute inset-0 flex items-center justify-center text-[9px] font-black" style={{ color: "var(--text-primary)" }}>
                  {ocupacionPct.toFixed(1)}% ocupado · límite {limOcup}%
                </div>
              </div>
            </div>

            {/* Tabla conductores por circuito */}
            <div className="rounded-xl border overflow-hidden" style={{ borderColor: "var(--border-subtle)" }}>
              <table className="w-full text-left">
                <thead>
                  <tr style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border-subtle)" }}>
                    {["Circuito","Conex.","Sección","Ø ext.(mm)","N° cond.","Área/cond(mm²)","Área total(mm²)"].map(h => (
                      <th key={h} className="px-4 py-2.5 text-[8px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {calcs.map(c => {
                    const aCond = Math.PI * Math.pow(c.dExt / 2, 2);
                    return (
                      <tr key={c.id} className="border-b" style={{ borderColor: "var(--border-subtle)" }}>
                        <td className="px-4 py-2.5 text-xs font-bold" style={{ color: "var(--text-primary)" }}>{c.nombre}</td>
                        <td className="px-4 py-2.5 text-[9px] font-black" style={{ color: c.conexion==="tri"?"#c084fc":"#facc15" }}>{c.conexion==="tri"?"3Ø":"1Ø"}</td>
                        <td className="px-4 py-2.5"><span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400">{c.seccion}</span></td>
                        <td className="px-4 py-2.5 text-xs font-bold text-yellow-400">{c.dExt} mm</td>
                        <td className="px-4 py-2.5 text-xs font-bold" style={{ color: "var(--text-secondary)" }}>{c.nConductores}</td>
                        <td className="px-4 py-2.5 text-xs" style={{ color: "var(--text-muted)" }}>{aCond.toFixed(2)} mm²</td>
                        <td className="px-4 py-2.5 text-xs font-bold text-emerald-400">{(aCond * c.nConductores).toFixed(2)} mm²</td>
                      </tr>
                    );
                  })}
                  <tr style={{ background: "var(--bg-elevated)", borderTop: "2px solid #eab308" }}>
                    <td colSpan={4} className="px-4 py-2.5 text-[8px] font-black uppercase tracking-widest text-yellow-400">TOTAL EN DUCTO ({agrupamiento} cond. configurados)</td>
                    <td className="px-4 py-2.5 text-sm font-black text-yellow-400">{agrupamiento}</td>
                    <td className="px-4 py-2.5 text-xs font-black text-emerald-400">{(aOcupada/agrupamiento).toFixed(2)} mm² prom.</td>
                    <td className="px-4 py-2.5 text-sm font-black text-emerald-400">{aOcupada.toFixed(2)} mm²</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* ── TAB: RESUMEN POR TIPO ─────────────────────────────────── */}
        {tabActiva === "resumen" && (
          <motion.div key="resumen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
            className="rounded-2xl border overflow-hidden" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
            <div className="px-5 py-3.5 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
              <p className="text-sm font-black uppercase" style={{ color: "var(--text-primary)" }}>Distribución por Tipo de Carga</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px" style={{ background: "var(--border-subtle)" }}>
              {resumenTipo.map(t => (
                <div key={t.value} className="flex items-center gap-4 px-5 py-4" style={{ background: "var(--bg-surface)" }}>
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", t.bg, t.border, "border")}>
                    <t.icon size={16} className={t.text} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-[9px] font-black uppercase tracking-widest", t.text)}>{t.label} · FD={totalW > 0 ? (totalDemW / totalW).toFixed(2) : "1.00"}</p>
                    <p className="text-sm font-black" style={{ color: "var(--text-primary)" }}>{(t.w/1000).toFixed(2)} kW instalado</p>
                    <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{(t.wd/1000).toFixed(2)} kW demandado · {t.count} circuito{t.count!==1?"s":""}</p>
                    {/* mini barra */}
                    <div className="h-1 rounded-full mt-1.5" style={{ background: "var(--bg-elevated)" }}>
                      <div className={cn("h-full rounded-full", t.bg.replace("/15","/60"))} style={{ width: `${totalW>0?(t.w/totalW)*100:0}%` }} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-black text-emerald-400">{totalW>0?Math.round((t.w/totalW)*100):0}%</p>
                    <p className="text-[8px]" style={{ color: "var(--text-muted)" }}>del total</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
        {/* ── TAB: DIFERENCIALES ──────────────────────────────────── */}
        {tabActiva === "dif" && (
          <motion.div key="dif" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
            className="rounded-2xl border p-6" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>

            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
                  Protecciones Diferenciales (RCD)
                </h2>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                  Agrupamiento automático · máx. 3 circuitos/RCD · 30 mA residencial · RIC N°4 Art. 4.5
                </p>
              </div>
              <div className="flex items-center gap-2">
                {erroresReglaOro > 0 && (
                  <span className="text-[8px] font-black px-2.5 py-1.5 rounded-xl border bg-red-500/10 border-red-500/20 text-red-400">
                    ⚠ {erroresReglaOro} Regla de Oro
                  </span>
                )}
                <span className="text-xs font-black px-3 py-1.5 rounded-xl border bg-indigo-500/10 border-indigo-500/20 text-indigo-400">
                  {gruposDiferencial.length} RCD{gruposDiferencial.length !== 1 ? "s" : ""}
                </span>
              </div>
            </div>

            {gruposDiferencial.length === 0 ? (
              <div className="py-14 text-center">
                <Shield size={28} className="text-indigo-500/20 mx-auto mb-3" />
                <p className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>
                  Sin circuitos. Agrega circuitos para calcular diferenciales.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {gruposDiferencial.map(dif => (
                  <div key={dif.id} className="rounded-2xl border overflow-hidden"
                    style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}>

                    {/* Header RCD */}
                    <div className="px-4 py-3 border-b flex items-center justify-between"
                      style={{ borderColor: "var(--border-subtle)", background: "rgba(99,102,241,0.08)" }}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                          <Shield size={12} className="text-indigo-400" />
                        </div>
                        <div>
                          <p className="text-xs font-black text-indigo-400">{dif.id}</p>
                          <p className="text-[7px] font-bold" style={{ color: "var(--text-muted)" }}>
                            {dif.circuitos.some(c => c.conexion === "tri") ? "RCD 4P" : "RCD 2P"}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-indigo-300">{dif.capacidad} A</p>
                        <p className="text-[8px] font-black text-indigo-400/70">{dif.sensibilidad} mA</p>
                      </div>
                    </div>

                    {/* Circuitos del grupo */}
                    <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                      {dif.circuitos.map((c, idx) => {
                        const tipo = TIPOS_CIRCUITO.find(t => t.value === c.tipo)!;
                        const circOk = c.cumpleTerminal && c.cumpleAmpacidad && c.cumpleReglaOro;
                        return (
                          <div key={c.id} className="px-4 py-2.5 flex items-center gap-3">
                            <span className="text-[8px] font-black text-indigo-400/50 w-4 shrink-0">{idx + 1}</span>
                            <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", circOk ? "bg-emerald-400" : "bg-red-400 animate-pulse")} />
                            <div className="flex-1 min-w-0">
                              <p className="text-[9px] font-bold truncate" style={{ color: "var(--text-primary)" }}>{c.nombre}</p>
                              <p className="text-[8px]" style={{ color: "var(--text-muted)" }}>
                                {c.seccion} · {c.disyuntor}A · {c.conexion === "tri" ? "3Ø" : "1Ø"} {c.fase || ""}
                              </p>
                            </div>
                            <span className={cn("text-[7px] font-black px-1.5 py-0.5 rounded-full border shrink-0", tipo.bg, tipo.border, tipo.text)}>
                              {tipo.label.slice(0, 3).toUpperCase()}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Footer: indicador de llenado */}
                    <div className="px-4 py-2.5 border-t flex items-center justify-between"
                      style={{ borderColor: "var(--border-subtle)", background: "rgba(0,0,0,0.15)" }}>
                      <span className="text-[7px] font-black text-indigo-400/60 uppercase tracking-wider">
                        {dif.circuitos.length}/3 circ. · RIC N°4 Art. 4.5
                      </span>
                      <div className="flex items-center gap-1">
                        {[0, 1, 2].map(i => (
                          <div key={i} className={cn("w-1 h-3 rounded-full", i < dif.circuitos.length ? "bg-indigo-500" : "bg-indigo-500/20")} />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Resumen tabular */}
            {gruposDiferencial.length > 0 && (
              <div className="mt-5 rounded-xl border overflow-hidden" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="px-4 py-2.5 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
                  <p className="text-[8px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                    Resumen — Cuadro de Protecciones Diferenciales
                  </p>
                </div>
                <table className="w-full text-left">
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border-subtle)" }}>
                      {["ID", "Tipo", "In (A)", "IΔn (mA)", "Circuitos", "Circuito mayor"].map(h => (
                        <th key={h} className="px-4 py-2 text-[8px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {gruposDiferencial.map(dif => {
                      const mayorCircuito = dif.circuitos.reduce((a, b) => a.disyuntor >= b.disyuntor ? a : b);
                      const tipoRCD = dif.circuitos.some(c => c.conexion === "tri") ? "4P" : "2P";
                      return (
                        <tr key={dif.id} className="border-b" style={{ borderColor: "var(--border-subtle)" }}>
                          <td className="px-4 py-2.5 text-[8px] font-black text-indigo-400">{dif.id}</td>
                          <td className="px-4 py-2.5 text-[8px] font-bold" style={{ color: "var(--text-secondary)" }}>RCD {tipoRCD}</td>
                          <td className="px-4 py-2.5">
                            <span className="text-[8px] font-black px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400">{dif.capacidad} A</span>
                          </td>
                          <td className="px-4 py-2.5 text-[8px] font-black text-indigo-300">{dif.sensibilidad} mA</td>
                          <td className="px-4 py-2.5 text-[8px] font-bold" style={{ color: "var(--text-secondary)" }}>{dif.circuitos.length}</td>
                          <td className="px-4 py-2.5 text-[8px] font-bold" style={{ color: "var(--text-primary)" }}>
                            {mayorCircuito.nombre} · {mayorCircuito.disyuntor}A
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Normativa aplicada */}
            <div className="mt-4 rounded-xl border border-indigo-500/15 bg-indigo-500/5 p-3.5">
              <p className="text-[9px] font-black text-indigo-700 uppercase tracking-wider mb-1.5">Criterios normativos aplicados</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0.5">
                {[
                  "Máx. 3 circuitos por diferencial — RIC N°4 Art. 4.5",
                  "Sensibilidad 30mA estándar residencial/comercial — RIC N°4",
                  "In_RCD ≥ In_disyuntor mayor del grupo (serie IEC)",
                  "RCD 2P para circuitos monofásicos, 4P si hay trifásicos",
                  "Regla de Oro: Ib ≤ In_disyuntor ≤ Iz_corr — RIC N°4 Art. 4.2",
                  "PE automático: S_fase ≤ 16mm² → PE=fase; >35mm² → PE=fase/2",
                ].map(txt => (
                  <p key={txt} className="text-[9px] text-slate-600 flex items-start gap-1.5 font-medium">
                    <span className="text-indigo-600 shrink-0 mt-0.5">•</span>{txt}
                  </p>
                ))}
              </div>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {/* ── INFO NORMATIVA ─────────────────────────────────────────── */}
      <div className="rounded-2xl border border-blue-500/20 bg-blue-50 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-100 border border-blue-200 flex items-center justify-center shrink-0 mt-0.5">
            <Info size={14} className="text-blue-600" />
          </div>
          <div>
            <p className="text-[10px] font-black text-blue-800 mb-2 uppercase tracking-wider">RIC N°4 — Criterios normativos aplicados</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1">
              {[
                "ΔV máx. terminal: 3% (Art. 4.2.1) · ΔV máx. total: 5% (Art. 4.2.2)",
                "Factor seguridad conductor: 125% corriente de diseño (Art. 3.1)",
                "Ampacidad corregida: Inom × kt (temperatura) × ka (agrupamiento)",
                "R conductor: IEC 60228 (Ω/km) — mayor precisión que solo resistividad",
                "Ocupación ducto: ≤33% (>3 cond.) · ≤50% (≤3 cond.) — RIC N°4 Art. 7.3",
                "FD: alumbrado=1.0 · enchufes=0.5 · fuerza=0.75 · calef.=1.0 · clima=0.75",
                "Monofásico: 220V 50Hz · Trifásico: 380V 50Hz · ΔV=√3×L×I×R",
                "Desbalance de fases: ≤10% recomendado — distribuir cargas equilibradamente",
              ].map(txt => (
                <p key={txt} className="text-[10px] text-slate-600 flex items-start gap-1.5 font-medium">
                  <span className="text-blue-600 mt-0.5 shrink-0">•</span>{txt}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── MEMORIA PREVIEW ─────────────────────────────────────────── */}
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
