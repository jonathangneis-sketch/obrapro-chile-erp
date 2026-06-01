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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutoTableDoc = jsPDF & { autoTable: (opts: any) => void };

// ══════════════════════════════════════════════════════════════════════════════
//  CONSTANTES NORMATIVAS — RIC N°4 SEC
// ══════════════════════════════════════════════════════════════════════════════

/** Conductores Cu XLPE 70°C — IEC 60228 / RIC N°4
 *  amp: ampacidad base a 30°C en montaje B2 (conduit empotrado)
 *  r:   resistencia DC a 20°C en Ω/km (IEC 60228)
 *  dExt: diámetro exterior aproximado en mm (cable unipolar)
 */
const CONDUCTORES_CAT = [
  { cal: "1.5mm²",  amp: 16,  secNum: 1.5,  r: 12.10, dExt: 5.5  },
  { cal: "2.5mm²",  amp: 25,  secNum: 2.5,  r:  7.41, dExt: 6.3  },
  { cal: "4mm²",    amp: 32,  secNum: 4.0,  r:  4.61, dExt: 7.2  },
  { cal: "6mm²",    amp: 40,  secNum: 6.0,  r:  3.08, dExt: 8.3  },
  { cal: "10mm²",   amp: 54,  secNum: 10.0, r:  1.83, dExt: 10.5 },
  { cal: "16mm²",   amp: 73,  secNum: 16.0, r:  1.15, dExt: 13.0 },
  { cal: "25mm²",   amp: 98,  secNum: 25.0, r:  0.727,dExt: 15.8 },
  { cal: "35mm²",   amp: 119, secNum: 35.0, r:  0.524,dExt: 18.2 },
  { cal: "50mm²",   amp: 145, secNum: 50.0, r:  0.387,dExt: 21.0 },
  { cal: "70mm²",   amp: 185, secNum: 70.0, r:  0.268,dExt: 24.5 },
] as const;

/** Factor de corrección por temperatura ambiente — Cu XLPE 70°C (base 30°C) */
const FACTOR_TEMP: Record<number, number> = {
  25: 1.04, 30: 1.00, 35: 0.96, 40: 0.91,
  45: 0.87, 50: 0.82, 55: 0.76, 60: 0.71,
};

/** Factor de corrección por agrupamiento en ducto — RIC N°4 Tabla 4.3 */
const FACTOR_AGRUP: Record<number, number> = {
  1: 1.00, 2: 0.80, 3: 0.70, 4: 0.65,
  5: 0.60, 6: 0.57, 7: 0.54, 8: 0.52, 9: 0.50,
};

/** Diámetro interior neto de conduit PVC rígido (mm) */
const CONDUIT_DN: { dn: number; dInt: number }[] = [
  { dn: 16, dInt: 14.4 }, { dn: 20, dInt: 18.0 }, { dn: 25, dInt: 23.0 },
  { dn: 32, dInt: 29.0 }, { dn: 40, dInt: 37.0 }, { dn: 50, dInt: 47.0 },
  { dn: 63, dInt: 59.0 }, { dn: 75, dInt: 71.0 },
];

/** Límite de ocupación (%) según n° conductores — RIC N°4 Art. 7.3 */
function limiteOcupacion(nCond: number) { return nCond <= 3 ? 50 : 33; }

const DISYUNTORES = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200];

/** Factor de demanda por tipo de carga — RIC N°4 Tabla A */
const FACTOR_DEMANDA: Record<string, number> = {
  alumbrado: 1.00, enchufes: 0.50, fuerza: 0.75, calefaccion: 1.00, climatizacion: 0.75,
};

const VOLTAJE_MONO = 220;
const VOLTAJE_TRI  = 380;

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
  caidaV: number;        caidaPct: number; caidaTotal: number;
  nConductores: number;
  fd: number;
  cumpleTerminal: boolean; cumpleTotal: boolean; cumpleAmpacidad: boolean;
}

// ══════════════════════════════════════════════════════════════════════════════
//  MOTOR DE CÁLCULO
// ══════════════════════════════════════════════════════════════════════════════

function calcCircuito(
  c: Circuito,
  kt: number, ka: number,
  longAlim: number,
): CircuitoCalc {
  const V            = c.conexion === "tri" ? VOLTAJE_TRI : VOLTAJE_MONO;
  const sqrtFactor   = c.conexion === "tri" ? Math.sqrt(3) : 2; // factor caída
  const potenciaTotal   = c.potencia * c.cantidad;
  const fd              = FACTOR_DEMANDA[c.tipo] ?? 1;
  const potenciaDemanda = potenciaTotal * fd;

  const corriente        = potenciaTotal   / (V * c.fp * (c.conexion === "tri" ? Math.sqrt(3) : 1));
  const corrienteDemanda = potenciaDemanda / (V * c.fp * (c.conexion === "tri" ? Math.sqrt(3) : 1));

  // Sección mínima según ampacidad corregida (125% corriente real)
  const cond = CONDUCTORES_CAT.find(co => co.amp * kt * ka >= corriente * 1.25)
    ?? CONDUCTORES_CAT[CONDUCTORES_CAT.length - 1];

  const ampacidadNom  = cond.amp;
  const ampacidadCorr = cond.amp * kt * ka;

  // ΔV usando R de catálogo (Ω/km → Ω/m) — más preciso que solo resistividad
  const R_m    = cond.r / 1000; // Ω/m
  const caidaV = sqrtFactor * c.longitud * corriente * R_m;
  const caidaPct = (caidaV / V) * 100;

  // Caída total = terminal + alimentador estimado
  const caidaAlimV = longAlim > 0 ? 2 * longAlim * corriente * R_m : 0;
  const caidaTotal = caidaPct + (caidaAlimV / V) * 100;

  const disyuntor = DISYUNTORES.find(d => d >= corriente * 1.25) ?? 200;

  // N° conductores activos del circuito (para ocupación de ducto)
  const nConductores = c.conexion === "tri" ? 4 : 2; // 3F+N o F+N

  return {
    ...c, V,
    potenciaTotal, potenciaDemanda,
    corriente, corrienteDemanda,
    seccion: cond.cal, seccionNum: cond.secNum, r: cond.r, dExt: cond.dExt,
    ampacidadNom, ampacidadCorr,
    kt, ka,
    disyuntor,
    caidaV, caidaPct, caidaTotal,
    nConductores, fd,
    cumpleTerminal:  caidaPct   <= 3,
    cumpleTotal:     caidaTotal <= 5,
    cumpleAmpacidad: corriente * 1.25 <= ampacidadCorr,
  };
}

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
  const [tabActiva,      setTabActiva]      = useState<"tabla" | "fases" | "ducto" | "resumen">("tabla");
  const [editId,         setEditId]         = useState<string | null>(null);

  const [circuitos, setCircuitos] = useState<Circuito[]>([
    { id: genId(), nombre: "Alumbrado Estar-Comedor", tipo: "alumbrado",    conexion: "mono", fase: "L1", potencia: 60,   cantidad: 8, longitud: 18, fp: 0.95 },
    { id: genId(), nombre: "Enchufes Dormitorios",    tipo: "enchufes",     conexion: "mono", fase: "L2", potencia: 200,  cantidad: 6, longitud: 22, fp: 0.95 },
    { id: genId(), nombre: "Cocina Eléctrica",        tipo: "fuerza",       conexion: "mono", fase: "L3", potencia: 4000, cantidad: 1, longitud: 12, fp: 0.95 },
    { id: genId(), nombre: "Calefactor Baño",         tipo: "calefaccion",  conexion: "mono", fase: "L1", potencia: 1500, cantidad: 1, longitud: 8,  fp: 1.00 },
    { id: genId(), nombre: "Motor Bomba Agua",        tipo: "fuerza",       conexion: "tri",  fase: "",   potencia: 3700, cantidad: 1, longitud: 25, fp: 0.85 },
  ]);

  // ── Factores de corrección globales ──────────────────────────────────────
  const kt = FACTOR_TEMP[tempAmb]  ?? 1.00;
  const ka = FACTOR_AGRUP[Math.min(agrupamiento, 9)] ?? 0.50;

  // ── Cálculos ──────────────────────────────────────────────────────────────
  const calcs = useMemo(
    () => circuitos.map(c => calcCircuito(c, kt, ka, longAlim)),
    [circuitos, kt, ka, longAlim]
  );

  const totalW        = useMemo(() => calcs.reduce((s, c) => s + c.potenciaTotal,   0), [calcs]);
  const totalDemW     = useMemo(() => calcs.reduce((s, c) => s + c.potenciaDemanda, 0), [calcs]);
  const totalI        = useMemo(() => calcs.reduce((s, c) => s + c.corriente,        0), [calcs]);
  const totalIDem     = useMemo(() => calcs.reduce((s, c) => s + c.corrienteDemanda, 0), [calcs]);

  const alimentador   = CONDUCTORES_CAT.find(co => co.amp * kt * ka >= totalIDem * 1.25) ?? CONDUCTORES_CAT[CONDUCTORES_CAT.length - 1];
  const disyuntorGen  = DISYUNTORES.find(d => d >= totalIDem * 1.25) ?? 200;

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
      head: [["#","Circuito","Tipo","Conex.","Fase","FD","P.Unit","Cant","L(m)","FP","P.Total","P.Dem","I(A)","Sección","Ampa.(A)","Disyun.","ΔV%","ΔVtot%","✓"]],
      body: calcs.map((c, i) => [
        i+1, c.nombre, c.tipo, c.conexion==="tri"?"3Ø":"1Ø", c.fase||"—", c.fd.toFixed(2),
        c.potencia, c.cantidad, c.longitud, c.fp,
        c.potenciaTotal, c.potenciaDemanda.toFixed(0),
        c.corriente.toFixed(2), c.seccion, c.ampacidadCorr.toFixed(1),
        `${c.disyuntor}A`, c.caidaPct.toFixed(2)+"%", c.caidaTotal.toFixed(2)+"%",
        c.cumpleTerminal && c.cumpleAmpacidad ? "✓" : "✗",
      ]),
      foot: [["","TOTALES","","","","","","","","",totalW,totalDemW.toFixed(0),totalIDem.toFixed(2),alimentador.cal,
        (alimentador.amp*kt*ka).toFixed(1),`${disyuntorGen}A`,"","",""]],
      theme: "striped",
      headStyles: { fillColor: [27,54,93], textColor: 255, fontStyle: "bold", fontSize: 6.5 },
      footStyles: { fillColor: [226,6,19], textColor: 255, fontStyle: "bold", fontSize: 6.5 },
      bodyStyles: { fontSize: 6 },
    });
    doc.save(`CuadroCargas_${nombre.replace(/\s+/g,"_")}_${fecha.replace(/\//g,"-")}.pdf`);
  }, [calcs, nombre, totalW, totalDemW, totalIDem, alimentador, disyuntorGen, kt, ka, dnDucto, ocupacionPct]);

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
        "Alimentador":          `${alimentador.cal} / ${disyuntorGen}A`,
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
        ? `Todos los circuitos cumplen los criterios normativos. P.demandada: ${(totalDemW/1000).toFixed(2)} kW. Alimentador: ${alimentador.cal} / ${disyuntorGen}A. Ocupación DN${dnDucto}: ${ocupacionPct.toFixed(1)}%. Desbalance: ${desbalancePct.toFixed(1)}%.`
        : `OBSERVACIONES: ${erroresTerminal>0?`${erroresTerminal} circuito(s) exceden ΔV 3%. `:""}${erroresAmpacidad>0?`${erroresAmpacidad} circuito(s) con ampacidad insuficiente. `:""}${!ductoOk?`Ocupación ducto ${ocupacionPct.toFixed(1)}% > ${limOcup}% (DN${dnDucto}).`:""}`,
    }, `CuadroCargas_${nombre.replace(/\s+/g,"_")}_${fecha.replace(/\//g,"-")}`);
  }, [calcs, nombre, totalW, totalDemW, totalIDem, alimentador, disyuntorGen, kt, ka, tempAmb, agrupamiento, dnDucto, ocupacionPct, limOcup, ductoOk, faseOk, desbalancePct, erroresTerminal, erroresAmpacidad]);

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
          { label: "Alimentador",    value: alimentador.cal,                         sub: `${disyuntorGen}A · Icorr:${(alimentador.amp*kt*ka).toFixed(0)}A`, icon: Cable, border: "border-blue-500/25", iconBg: "bg-blue-500/15", iconColor: "text-blue-400", grad: "from-blue-500/15", ok: true },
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
            <Thermome