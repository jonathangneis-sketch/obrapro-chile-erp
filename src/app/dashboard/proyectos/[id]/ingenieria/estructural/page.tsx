"use client";

/**
 * ANÁLISIS ESTRUCTURAL — Unified Master Page
 * Tab 1: Cálculo NCh 433 / NCh 430 — Sísmica + Viga HA
 * Tab 2: Memoria Estructural — Editor + PDF (jsPDF)
 */

import React, { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import {
  BarChart3, ChevronLeft, FileDown, Activity, MapPin,
  Navigation, BookOpen, Calculator, Plus, Trash2, CheckCircle2, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { jsPDF } from "jspdf";
import autoTable, { HookData } from "jspdf-autotable";
import { motion, AnimatePresence } from "framer-motion";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";

// ── NCh 433 Constants ─────────────────────────────────────────────────────────
const ZONAS_SISMICAS = [
  { zona: 1, ao: 0.20, descripcion: "Zona de menor sismicidad (extremo norte)" },
  { zona: 2, ao: 0.30, descripcion: "Zona de sismicidad moderada" },
  { zona: 3, ao: 0.40, descripcion: "Zona de mayor sismicidad (centro-sur)" },
];
const TIPOS_SUELO = [
  { tipo: "A", descripcion: "Roca o suelo cementado", S: 0.9, To: 0.15, Tp: 0.30 },
  { tipo: "B", descripcion: "Roca blanda / suelo muy denso", S: 1.0, To: 0.20, Tp: 0.50 },
  { tipo: "C", descripcion: "Suelo denso / medianamente denso", S: 1.05, To: 0.25, Tp: 0.80 },
  { tipo: "D", descripcion: "Suelo blando o medianamente rígido", S: 1.20, To: 0.30, Tp: 1.20 },
  { tipo: "E", descripcion: "Suelo muy blando", S: 1.30, To: 0.40, Tp: 2.00 },
];
const USOS = [
  { categoria: "I",   I: 0.6, descripcion: "Instalaciones menores" },
  { categoria: "II",  I: 1.0, descripcion: "Edificios de uso normal (viviendas)" },
  { categoria: "III", I: 1.2, descripcion: "Servicios esenciales" },
  { categoria: "IV",  I: 1.4, descripcion: "Infraestructura crítica" },
];
const R_SISTEMAS = [
  { sistema: "Muros HA", R: 7, descripcion: "Muros de Hormigón Armado" },
  { sistema: "Marcos HA", R: 5, descripcion: "Marcos de Hormigón Armado" },
  { sistema: "Muros Alb.", R: 5, descripcion: "Muros de Albañilería Confinada" },
  { sistema: "Marcos Acero", R: 6, descripcion: "Marcos de Acero" },
];

// ── Structural Calc State ──────────────────────────────────────────────────────
interface EstructuralCalcState {
  zona: number; tipoSuelo: string; uso: string; sistema: string;
  T: string; peso: string;
  fck: string; fy: string; b: string; d: string; Mu: string;
}
const ESTRUC_CALC_DEFAULT: EstructuralCalcState = {
  zona: 3, tipoSuelo: "C", uso: "II", sistema: "Muros HA",
  T: "0.3", peso: "5000",
  fck: "25", fy: "420", b: "30", d: "50", Mu: "150",
};

// ── Memoria Types ─────────────────────────────────────────────────────────────
interface EstructMetadatos {
  codigoDocumento: string; revision: string; fechaEmision: string;
  calculista: string; rutCalculista: string; registroSEREMI: string; receptorITO: string;
}
interface EstructProyecto {
  nombre: string; mandante: string; direccionCalle: string;
  comuna: string; region: string; latitud: string; longitud: string;
}
interface EstructCapitulo { id: string; orden: number; titulo: string; contenido: string; }
interface EstructComputo { id: string; item: string; descripcion: string; unidad: string; cantidad: number; precioUnitarioCLP: number; }
interface MemoriaEstructuralState {
  metadatos: EstructMetadatos; proyecto: EstructProyecto;
  capitulos: EstructCapitulo[]; computos: EstructComputo[];
}
const ESTRUC_DOC_DEFAULT: MemoriaEstructuralState = {
  metadatos: {
    codigoDocumento: "2140-C-EST-INF-001", revision: "Rev. A",
    fechaEmision: new Date().toISOString().split("T")[0],
    calculista: "Nombre Ingeniero Civil Estructural",
    rutCalculista: "12.345.678-9", registroSEREMI: "N° 12345 MOP/SEREMI",
    receptorITO: "Nombre Inspector (ITO)",
  },
  proyecto: {
    nombre: "PROYECTO ESTRUCTURAL", mandante: "MANDANTE S.A.",
    direccionCalle: "Av. Principal 1234", comuna: "Santiago", region: "Metropolitana",
    latitud: "-33.4569", longitud: "-70.6483",
  },
  capitulos: [
    { id: "ec1", orden: 1, titulo: "OBJETIVOS Y ALCANCES",
      contenido: "La presente Memoria de Cálculo Estructural tiene por objetivo el dimensionamiento y verificación de los elementos resistentes de la estructura, asegurando el cumplimiento de la normativa vigente en resistencia sísmica, resistencia de materiales y estado límite último y de servicio." },
    { id: "ec2", orden: 2, titulo: "NORMATIVA APLICABLE",
      contenido: "NCh 433:1996 mod. 2009 — Diseño Sísmico de Edificios. NCh 430:2008 — Hormigón Armado (equivalente a ACI 318-14). DS N°61/2011 MINVU. NCh 1537:2009 — Diseño Estructural de Edificios. NCh 432:1971 — Cargas de nieve. Norma Chilena de Acero NCh 427." },
    { id: "ec3", orden: 3, titulo: "MATERIALES Y PROPIEDADES",
      contenido: "Hormigón: f'c = 25 MPa (H25), módulo de elasticidad Ec = 4700√f'c. Acero de refuerzo: fy = 420 MPa (A630-420H), fsu ≥ 630 MPa. Albañilería: fm = 6 MPa, módulo Em = 750·fm. Acero estructural ASTM A36/A572." },
    { id: "ec4", orden: 4, titulo: "ANÁLISIS SÍSMICO NCh 433",
      contenido: "Análisis espectral modal con espectro de diseño según NCh 433. Zona sísmica y tipo de suelo determinan los parámetros S, To, Tp. El cortante basal Q = Cd × W debe ser ≥ Qmín = 0.05W. Sistema de resistencia sísmica según clasificación de muros o marcos." },
  ],
  computos: [
    { id: "ecm1", item: "1.1", descripcion: "Hormigón H25 en Fundaciones", unidad: "m³", cantidad: 45, precioUnitarioCLP: 185000 },
    { id: "ecm2", item: "1.2", descripcion: "Hormigón H30 en Pilares y Vigas", unidad: "m³", cantidad: 80, precioUnitarioCLP: 210000 },
    { id: "ecm3", item: "2.1", descripcion: "Acero A630-420H en Losas (KG)", unidad: "kg", cantidad: 4200, precioUnitarioCLP: 1350 },
    { id: "ecm4", item: "2.2", descripcion: "Moldaje para Estructura (m²)", unidad: "m²", cantidad: 320, precioUnitarioCLP: 35000 },
  ],
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function EstructuralPage() {
  const params = useParams();
  const projectIdParam = (params?.id as string) ?? "global";
  const { requirePro } = useProGate();

  const [estrucTab, setEstrucTab] = useState<"calculo" | "memoria">("calculo");
  const [isExporting, setIsExporting] = useState(false);

  // ── Calculation state ────────────────────────────────────────────────────────
  const { estado: calc, setEstado: setCalc } =
    useEstadoHerramienta<EstructuralCalcState>(projectIdParam, "estructural", ESTRUC_CALC_DEFAULT);

  const sismo = useMemo(() => {
    const zonaInfo = ZONAS_SISMICAS.find(z => z.zona === calc.zona) ?? ZONAS_SISMICAS[2];
    const sueloInfo = TIPOS_SUELO.find(s => s.tipo === calc.tipoSuelo) ?? TIPOS_SUELO[2];
    const usoInfo = USOS.find(u => u.categoria === calc.uso) ?? USOS[1];
    const sistemaInfo = R_SISTEMAS.find(s => s.sistema === calc.sistema) ?? R_SISTEMAS[0];
    const Tn = parseFloat(calc.T) || 0.3;
    const W = parseFloat(calc.peso) || 1000;
    const { ao } = zonaInfo; const { S, To, Tp } = sueloInfo;
    const I = usoInfo.I; const R = sistemaInfo.R;
    let Sa: number;
    if (Tn <= To) Sa = ao * S * (1 + (2.5 - 1) * Tn / To);
    else if (Tn <= Tp) Sa = ao * S * 2.5;
    else Sa = ao * S * 2.5 * (Tp / Tn);
    const Cd = Sa * I / R;
    const Qmin = 0.05 * W;
    const Q = Math.max(Cd * W, Qmin);
    return { Sa: Sa.toFixed(3), Cd: Cd.toFixed(3), Q: Q.toFixed(0), Qmin: Qmin.toFixed(0) };
  }, [calc]);

  const viga = useMemo(() => {
    const fckN = parseFloat(calc.fck) || 25;
    const fyN = parseFloat(calc.fy) || 420;
    const bN = parseFloat(calc.b) / 100 || 0.3;
    const dN = parseFloat(calc.d) / 100 || 0.5;
    const MuN = parseFloat(calc.Mu) * 1000 || 150000;
    const phi = 0.9;
    const disc = dN * dN - (2 * MuN) / (phi * 0.85 * fckN * 1000 * bN);
    if (disc < 0) return { As: "—", rho: "—", rhoMin: "—", rhoMax: "—", ok: false, msg: "Sección insuficiente" };
    const a = dN - Math.sqrt(disc);
    const As = MuN / (phi * fyN * 1000 * (dN - a / 2));
    const AsCm2 = As * 10000;
    const rho = As / (bN * dN) * 100;
    const rhoMin = 0.8 * Math.sqrt(fckN) / fyN * 100;
    const rhoMax = 0.5 * 0.85 * 0.85 * fckN / fyN * 100;
    const ok = rho >= rhoMin && rho <= rhoMax;
    return {
      As: AsCm2.toFixed(2), rho: rho.toFixed(3),
      rhoMin: rhoMin.toFixed(3), rhoMax: rhoMax.toFixed(3),
      ok, msg: ok ? "Diseño válido NCh 430" : `Cuantía fuera de rango [${rhoMin.toFixed(3)}% — ${rhoMax.toFixed(3)}%]`,
    };
  }, [calc]);

  const setCalcField = (field: keyof EstructuralCalcState, val: string | number) =>
    setCalc(s => ({ ...s, [field]: val }));

  // ── Memoria state ────────────────────────────────────────────────────────────
  const { estado: estrucDoc, setEstado: setEstrucDoc } =
    useEstadoHerramienta<MemoriaEstructuralState>(projectIdParam, "memoria-estructural", ESTRUC_DOC_DEFAULT);

  const estrucIndexado = [...estrucDoc.capitulos].sort((a, b) => a.orden - b.orden);
  const estrucCalcFin = estrucDoc.computos.reduce(
    (acc, c) => { const sub = acc.subtotal + c.cantidad * c.precioUnitarioCLP; return { subtotal: sub, iva: sub * 0.19, total: sub * 1.19 }; },
    { subtotal: 0, iva: 0, total: 0 },
  );

  const updateEstrucMeta = (field: keyof EstructMetadatos, val: string) =>
    setEstrucDoc(s => ({ ...s, metadatos: { ...s.metadatos, [field]: val } }));
  const updateEstrucProy = (field: keyof EstructProyecto, val: string) =>
    setEstrucDoc(s => ({ ...s, proyecto: { ...s.proyecto, [field]: val } }));
  const updateEstrucCap = (id: string, field: keyof EstructCapitulo, val: string | number) =>
    setEstrucDoc(s => ({ ...s, capitulos: s.capitulos.map(c => c.id === id ? { ...c, [field]: val } : c) }));
  const addEstrucCap = () => {
    const max = estrucDoc.capitulos.reduce((m, c) => Math.max(m, c.orden), 0);
    setEstrucDoc(s => ({ ...s, capitulos: [...s.capitulos, { id: `ec_${Date.now()}`, orden: max + 1, titulo: "NUEVO CAPÍTULO", contenido: "" }] }));
  };
  const delEstrucCap = (id: string) => setEstrucDoc(s => ({ ...s, capitulos: s.capitulos.filter(c => c.id !== id) }));
  const updateEstrucComp = (id: string, field: keyof EstructComputo, val: string | number) =>
    setEstrucDoc(s => ({ ...s, computos: s.computos.map(c => c.id === id ? { ...c, [field]: val } : c) }));
  const addEstrucComp = () =>
    setEstrucDoc(s => ({ ...s, computos: [...s.computos, { id: `ec_${Date.now()}`, item: `${s.computos.length + 1}.1`, descripcion: "Nueva partida", unidad: "Gl", cantidad: 1, precioUnitarioCLP: 0 }] }));
  const delEstrucComp = (id: string) => setEstrucDoc(s => ({ ...s, computos: s.computos.filter(c => c.id !== id) }));

  const generatePDF = async () => {
    setIsExporting(true);
    try {
      const doc = new jsPDF({ format: "letter" });
      let pn = 1; let y = 40;
      const rh = (n: number) => {
        doc.setFillColor(241, 245, 249); doc.rect(0, 0, 216, 25, "F");
        doc.setFont("Helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(71, 85, 105);
        doc.text(`CÓDIGO: ${estrucDoc.metadatos.codigoDocumento}`, 14, 12);
        doc.text(`REV: ${estrucDoc.metadatos.revision}`, 14, 18);
        doc.setFontSize(10); doc.setTextColor(51, 65, 85);
        doc.text("MEMORIA DE CÁLCULO ESTRUCTURAL — NCh 433 / NCh 430", 108, 15, { align: "center" });
        doc.setFontSize(8); doc.setTextColor(71, 85, 105);
        doc.text(`FECHA: ${estrucDoc.metadatos.fechaEmision}`, 202, 12, { align: "right" });
        doc.text(`PÁGINA: ${n}`, 202, 18, { align: "right" });
        doc.setDrawColor(51, 65, 85); doc.setLineWidth(0.5); doc.line(14, 25, 202, 25);
      };
      const cb = (sp: number) => { if (y + sp > 260) { doc.addPage(); pn++; rh(pn); y = 35; } };
      rh(pn);
      doc.setFont("Helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(15, 23, 42);
      doc.text("A. ANTECEDENTES DEL PROYECTO", 14, y); y += 8;
      doc.setFont("Helvetica", "normal"); doc.setFontSize(10);
      doc.text(`Obra: ${estrucDoc.proyecto.nombre}`, 14, y); y += 6;
      doc.text(`Mandante: ${estrucDoc.proyecto.mandante}`, 14, y); y += 6;
      doc.text(`Dirección: ${estrucDoc.proyecto.direccionCalle}, ${estrucDoc.proyecto.comuna}, ${estrucDoc.proyecto.region}`, 14, y); y += 12;
      estrucIndexado.forEach(cap => {
        cb(20); doc.setFont("Helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(15, 23, 42);
        doc.text(`${cap.orden}. ${cap.titulo}`, 14, y); y += 6;
        doc.setFont("Helvetica", "normal"); doc.setFontSize(10);
        doc.splitTextToSize(cap.contenido, 188).forEach((l: string) => { cb(8); doc.text(l, 14, y); y += 5; });
        y += 8;
      });
      cb(40); doc.setFont("Helvetica", "bold"); doc.setFontSize(14);
      doc.text("D. CÓMPUTOS MÉTRICOS", 14, y); y += 6;
      autoTable(doc, {
        startY: y,
        head: [["Ítem", "Descripción", "Unidad", "Cant.", "P. Unitario ($)", "Total ($)"]],
        body: estrucDoc.computos.map(c => [c.item, c.descripcion, c.unidad, c.cantidad.toString(), c.precioUnitarioCLP.toLocaleString("es-CL"), (c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")]),
        theme: "grid",
        headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: "bold", fontSize: 8 },
        bodyStyles: { fontSize: 8 }, margin: { left: 14, right: 14 },
        didDrawPage: (d: HookData) => { if (d.cursor) y = d.cursor.y + 10; },
      });
      doc.save(`Memoria_Estructural_NCh433_${estrucDoc.metadatos.codigoDocumento}.pdf`);
    } catch (e) { console.error(e); } finally { setIsExporting(false); }
  };

  const inpCls = "w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none transition-colors";
  const inpSty = { background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" };
  const selectSty = { background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)", padding: "0.5rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.8rem", width: "100%", outline: "none" };

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-base)" }}>

      {/* ══ TOPBAR ════════════════════════════════════════════════════════════ */}
      <div className="sticky top-0 z-20 flex items-center justify-between px-5 gap-4"
        style={{ height: "52px", background: "var(--bg-surface)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--border-default)" }}>
        <div className="flex items-center gap-3 min-w-0">
          <a href={`/dashboard/proyectos/${projectIdParam}/ingenieria`}
            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-60 flex-shrink-0"
            style={{ color: "var(--text-muted)" }}>
            <ChevronLeft size={12} /> Ingeniería
          </a>
          <span style={{ color: "var(--border-default)" }}>/</span>
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 size={12} style={{ color: "var(--text-secondary)", flexShrink: 0 }} />
            <span className="text-[11px] font-black truncate" style={{ color: "var(--text-primary)" }}>Análisis Estructural</span>
            <span className="hidden sm:inline text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
              style={{ background: "rgba(71,85,105,0.15)", color: "var(--text-secondary)" }}>
              NCh 433 · NCh 430
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg flex items-center gap-2 border text-[9px] font-black uppercase tracking-widest"
            style={{ background: "rgba(71,85,105,0.10)", borderColor: "rgba(71,85,105,0.2)", color: "var(--text-secondary)" }}>
            <CheckCircle2 size={12} className="animate-pulse" /> Auto-guardado
          </div>
        </div>
      </div>

      {/* ══ TAB BAR ═══════════════════════════════════════════════════════════ */}
      <div className="flex gap-1 px-5 py-2.5 border-b" style={{ borderColor: "var(--border-default)", background: "var(--bg-surface)" }}>
        {(["calculo", "memoria"] as const).map(t => (
          <button key={t} onClick={() => setEstrucTab(t)}
            className="px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all"
            style={{
              background: estrucTab === t ? "var(--text-secondary)" : "var(--bg-elevated)",
              color: estrucTab === t ? "var(--bg-base)" : "var(--text-secondary)",
              border: `1px solid ${estrucTab === t ? "var(--text-secondary)" : "var(--border-default)"}`,
            }}>
            {t === "calculo" ? "🏗️ Cálculo NCh 433" : "📄 Memoria Estructural"}
          </button>
        ))}
      </div>

      {/* ══ CONTENT ═══════════════════════════════════════════════════════════ */}
      <AnimatePresence mode="wait">

        {/* ─── TAB 1: CÁLCULO ─────────────────────────────────────────────── */}
        {estrucTab === "calculo" && (
          <motion.div key="estruc-calculo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="p-6 pb-20 space-y-6 max-w-5xl mx-auto">

            {/* KPI row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: "Sa(T) Espectral", value: `${sismo.Sa}g`, sub: "Aceleración de diseño" },
                { label: "Cd Coef. Diseño", value: sismo.Cd, sub: "Sa × I / R" },
                { label: "Cortante Basal Q", value: `${parseFloat(sismo.Q).toLocaleString()} kN`, sub: `Qmín: ${parseFloat(sismo.Qmin).toLocaleString()} kN` },
                { label: "As requerido", value: viga.As !== "—" ? `${viga.As} cm²` : "Rediseñar", sub: viga.msg, ok: viga.ok },
              ].map(k => (
                <div key={k.label} className="rounded-2xl p-4" style={{
                  background: k.ok === false ? "rgba(239,68,68,0.08)" : "var(--bg-surface)",
                  border: `1px solid ${k.ok === false ? "rgba(239,68,68,0.25)" : "var(--border-default)"}`,
                }}>
                  <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{k.label}</p>
                  <p className="text-2xl font-black mt-1" style={{ color: k.ok === false ? "#ef4444" : "var(--text-primary)" }}>{k.value}</p>
                  <p className="text-[9px] mt-0.5" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Sismo */}
              <div className="rounded-2xl p-5 space-y-4" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
                <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>Análisis Sísmico — NCh 433</h2>
                {[
                  { label: "Zona sísmica", field: "zona" as const, options: ZONAS_SISMICAS.map(z => ({ v: String(z.zona), l: `Zona ${z.zona} — ao=${z.ao}g` })) },
                  { label: "Tipo de suelo", field: "tipoSuelo" as const, options: TIPOS_SUELO.map(s => ({ v: s.tipo, l: `Tipo ${s.tipo} — ${s.descripcion.slice(0, 30)}` })) },
                  { label: "Uso del edificio", field: "uso" as const, options: USOS.map(u => ({ v: u.categoria, l: `Cat. ${u.categoria} — ${u.descripcion}` })) },
                  { label: "Sistema resistente", field: "sistema" as const, options: R_SISTEMAS.map(s => ({ v: s.sistema, l: `${s.sistema} (R=${s.R})` })) },
                ].map(f => (
                  <div key={f.field}>
                    <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{f.label}</label>
                    <select value={String((calc as Record<string, string|number>)[f.field])}
                      onChange={e => setCalcField(f.field, f.field === "zona" ? Number(e.target.value) : e.target.value)}
                      style={{ ...selectSty, marginTop: "0.25rem" }}>
                      {f.options.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                    </select>
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3">
                  {([["Período T (s)", "T", "0.01"], ["Peso W (kN)", "peso", "1"]] as const).map(([label, field, step]) => (
                    <div key={field}>
                      <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{label}</label>
                      <input type="number" value={(calc as Record<string, string|number>)[field] as string} step={step}
                        onChange={e => setCalcField(field as keyof EstructuralCalcState, e.target.value)}
                        className="mt-1 w-full rounded-xl px-3 py-2 text-sm outline-none"
                        style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Viga HA */}
              <div className="rounded-2xl p-5 space-y-4" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)" }}>
                <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>Diseño Viga HA — NCh 430 / ACI 318</h2>
                {([
                  ["f'c (MPa)", "fck", "0.5"],
                  ["fy (MPa)", "fy", "1"],
                  ["b — ancho (cm)", "b", "1"],
                  ["d — peralte efectivo (cm)", "d", "1"],
                  ["Mu — momento último (kN·m)", "Mu", "1"],
                ] as const).map(([label, field, step]) => (
                  <div key={field}>
                    <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{label}</label>
                    <input type="number" value={(calc as Record<string, string|number>)[field] as string} step={step}
                      onChange={e => setCalcField(field as keyof EstructuralCalcState, e.target.value)}
                      className="mt-1 w-full rounded-xl px-3 py-2 text-sm outline-none"
                      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }} />
                  </div>
                ))}
                <div className="rounded-xl p-4 space-y-2 text-xs" style={{
                  background: viga.ok ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)",
                  border: `1px solid ${viga.ok ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`,
                }}>
                  {[
                    ["As requerido", `${viga.As} cm²`],
                    ["Cuantía ρ", `${viga.rho}%`],
                    ["ρ mínimo", `${viga.rhoMin}%`],
                    ["ρ máximo", `${viga.rhoMax}%`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span style={{ color: "var(--text-muted)" }}>{k}</span>
                      <span className="font-black" style={{ color: viga.ok ? "#22c55e" : "#ef4444" }}>{v}</span>
                    </div>
                  ))}
                  <p className="font-black text-center mt-2 uppercase text-[10px] tracking-widest" style={{ color: viga.ok ? "#22c55e" : "#ef4444" }}>{viga.msg}</p>
                </div>
              </div>
            </div>

            {/* Normativa footer */}
            <div className="rounded-2xl p-4" style={{ background: "rgba(71,85,105,0.06)", border: "1px solid var(--border-subtle)" }}>
              <div className="flex items-start gap-3">
                <Info size={16} style={{ color: "var(--text-muted)", flexShrink: 0, marginTop: "2px" }} />
                <div className="text-xs space-y-1" style={{ color: "var(--text-secondary)" }}>
                  <p className="font-bold" style={{ color: "var(--text-primary)" }}>Normativa aplicada:</p>
                  <p>• NCh 433:1996 mod.2009 — Diseño sísmico de edificios</p>
                  <p>• NCh 430:2008 — Diseño en hormigón armado (similar a ACI 318-14)</p>
                  <p>• DS N°61/2011 — Reglamento que fija el diseño sísmico</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ─── TAB 2: MEMORIA ─────────────────────────────────────────────── */}
        {estrucTab === "memoria" && (
          <motion.div key="estruc-memoria" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">

              {/* EDITOR */}
              <div className="lg:col-span-5 border-r p-6 md:p-8 overflow-y-auto"
                style={{ borderColor: "var(--border-default)", background: "var(--bg-surface)", maxHeight: "calc(100vh - 112px)" }}>
                <div className="mb-8">
                  <h2 className="text-xl font-black uppercase tracking-tight flex items-center gap-3" style={{ color: "var(--text-primary)" }}>
                    <BarChart3 size={20} style={{ color: "var(--text-secondary)" }} /> Editor Memoria Estructural
                  </h2>
                  <p className="text-[10px] font-bold uppercase tracking-widest mt-1" style={{ color: "var(--text-muted)" }}>
                    NCh 433 / NCh 430 / DS N°61
                  </p>
                </div>
                <div className="space-y-8">
                  {/* Metadatos */}
                  <section className="space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-widest border-b pb-2" style={{ color: "var(--text-secondary)", borderColor: "var(--border-subtle)" }}>
                      1. Metadatos del Documento
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      {([
                        { field: "codigoDocumento" as const, label: "Código Interno" },
                        { field: "revision" as const, label: "Revisión" },
                      ]).map(({ field, label }) => (
                        <div key={field} className="space-y-1.5">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{label}</label>
                          <input type="text" value={estrucDoc.metadatos[field]} onChange={e => updateEstrucMeta(field, e.target.value)} className={inpCls} style={inpSty} />
                        </div>
                      ))}
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Fecha de Emisión</label>
                        <input type="date" value={estrucDoc.metadatos.fechaEmision} onChange={e => updateEstrucMeta("fechaEmision", e.target.value)} className={inpCls} style={inpSty} />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Registro MOP/SEREMI</label>
                        <input type="text" value={estrucDoc.metadatos.registroSEREMI} onChange={e => updateEstrucMeta("registroSEREMI", e.target.value)} className={inpCls} style={inpSty} />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Calculista / Profesional Responsable</label>
                        <input type="text" value={estrucDoc.metadatos.calculista} onChange={e => updateEstrucMeta("calculista", e.target.value)} className={inpCls} style={inpSty} />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>RUT</label>
                        <input type="text" value={estrucDoc.metadatos.rutCalculista} onChange={e => updateEstrucMeta("rutCalculista", e.target.value)} className={inpCls} style={inpSty} />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Inspector / ITO</label>
                        <input type="text" value={estrucDoc.metadatos.receptorITO} onChange={e => updateEstrucMeta("receptorITO", e.target.value)} className={inpCls} style={inpSty} />
                      </div>
                    </div>
                  </section>

                  {/* Proyecto */}
                  <section className="space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-widest border-b pb-2 flex items-center gap-2" style={{ color: "var(--text-secondary)", borderColor: "var(--border-subtle)" }}>
                      <MapPin size={14} /> 2. Datos del Proyecto
                    </h3>
                    <div className="space-y-3">
                      {([
                        { field: "nombre" as const, label: "Nombre del Proyecto" },
                        { field: "mandante" as const, label: "Mandante / Propietario" },
                        { field: "direccionCalle" as const, label: "Dirección" },
                      ]).map(({ field, label }) => (
                        <div key={field} className="space-y-1.5">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{label}</label>
                          <input type="text" value={estrucDoc.proyecto[field]} onChange={e => updateEstrucProy(field, e.target.value)} className={inpCls} style={inpSty} />
                        </div>
                      ))}
                      <div className="grid grid-cols-2 gap-4">
                        {(["latitud", "longitud"] as const).map(f => (
                          <div key={f} className="space-y-1.5">
                            <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{f.charAt(0).toUpperCase()+f.slice(1)}</label>
                            <input type="text" value={estrucDoc.proyecto[f]} onChange={e => updateEstrucProy(f, e.target.value)} className={inpCls} style={inpSty} />
                          </div>
                        ))}
                      </div>
                      <div className="p-3 rounded-xl border" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                        <div className="flex items-center gap-2 mb-1">
                          <Navigation size={11} className="text-green-400 animate-pulse" />
                          <span className="text-[9px] font-black text-green-400 uppercase tracking-widest">GPS Vinculado</span>
                        </div>
                        <a href={`https://maps.google.com/?q=${estrucDoc.proyecto.latitud},${estrucDoc.proyecto.longitud}`}
                          target="_blank" rel="noreferrer" className="text-[10px] font-mono text-blue-400 hover:text-blue-300 underline break-all">
                          {`https://maps.google.com/?q=${estrucDoc.proyecto.latitud},${estrucDoc.proyecto.longitud}`}
                        </a>
                      </div>
                    </div>
                  </section>

                  {/* Capítulos */}
                  <section className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
                      <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                        <BookOpen size={14} /> 3. Capítulos
                      </h3>
                      <button onClick={addEstrucCap} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
                        style={{ background: "var(--text-secondary)", color: "var(--bg-base)" }}>
                        <Plus size={11} /> Capítulo
                      </button>
                    </div>
                    <div className="space-y-4">
                      {estrucIndexado.map((cap, idx) => (
                        <div key={cap.id} className="space-y-2 p-4 rounded-xl border" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase" style={{ color: "var(--text-muted)" }}>Capítulo {idx + 1}</span>
                            <button onClick={() => delEstrucCap(cap.id)} className="p-1" style={{ color: "var(--text-muted)" }}
                              onMouseEnter={e => (e.currentTarget.style.color = "#ef4444")}
                              onMouseLeave={e => (e.currentTarget.style.color = "var(--text-muted)")}>
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <input type="text" value={cap.titulo} onChange={e => updateEstrucCap(cap.id, "titulo", e.target.value)} className={inpCls}
                            style={{ ...inpSty, background: "var(--bg-surface)" }} />
                          <textarea value={cap.contenido} onChange={e => updateEstrucCap(cap.id, "contenido", e.target.value)} rows={4}
                            className="w-full rounded-lg px-3 py-2 text-xs outline-none leading-relaxed"
                            style={{ ...inpSty, background: "var(--bg-surface)", color: "var(--text-secondary)" }} />
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Cómputos */}
                  <section className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
                      <h3 className="text-xs font-black uppercase tracking-widest flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                        <Calculator size={14} /> 4. Cómputos Métricos
                      </h3>
                      <button onClick={addEstrucComp} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
                        style={{ background: "var(--text-secondary)", color: "var(--bg-base)" }}>
                        <Plus size={11} /> Partida
                      </button>
                    </div>
                    <div className="space-y-3">
                      {estrucDoc.computos.map(c => (
                        <div key={c.id} className="p-3 rounded-xl border space-y-2" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
                          <div className="flex items-center gap-2">
                            <input type="text" value={c.item} onChange={e => updateEstrucComp(c.id, "item", e.target.value)} placeholder="Ítem"
                              className="w-16 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none" style={{ ...inpSty, background: "var(--bg-surface)" }} />
                            <input type="text" value={c.descripcion} onChange={e => updateEstrucComp(c.id, "descripcion", e.target.value)} placeholder="Descripción"
                              className="flex-1 rounded px-2 py-1.5 text-xs font-bold outline-none" style={{ ...inpSty, background: "var(--bg-surface)" }} />
                            <button onClick={() => delEstrucComp(c.id)} className="p-1" style={{ color: "var(--text-muted)" }}
                              onMouseEnter={e => (e.currentTarget.style.color = "#ef4444")}
                              onMouseLeave={e => (e.currentTarget.style.color = "var(--text-muted)")}>
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {([["unidad","text","Unidad"],["cantidad","number","Cant."],["precioUnitarioCLP","number","P. Unit. $"]] as const).map(([key,type,ph]) => (
                              <input key={key} type={type} value={(c as Record<string, string|number>)[key]}
                                onChange={e => updateEstrucComp(c.id, key, type === "number" ? Number(e.target.value) : e.target.value)}
                                placeholder={ph} className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                                style={{ ...inpSty, background: "var(--bg-surface)" }} />
                            ))}
                          </div>
                          <p className="text-[10px] font-bold font-mono text-right" style={{ color: "var(--text-muted)" }}>
                            Total: ${(c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <button onClick={() => requirePro(generatePDF, "pdfExport")} disabled={isExporting}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                    style={{ background: isExporting ? "var(--bg-elevated)" : "var(--text-secondary)", color: isExporting ? "var(--text-muted)" : "var(--bg-base)" }}>
                    {isExporting ? <Activity className="animate-spin" size={14} /> : <FileDown size={14} />}
                    {isExporting ? "Compilando..." : "Exportar PDF NCh 433"}
                  </button>
                </div>
              </div>

              {/* PREVIEW */}
              <div className="lg:col-span-7 p-6 md:p-10 overflow-y-auto" style={{ background: "var(--bg-base)", maxHeight: "calc(100vh - 112px)" }}>
                <div className="max-w-3xl mx-auto shadow-2xl rounded-sm border min-h-[1056px] p-10 md:p-14"
                  style={{ background: "white", borderColor: "#e2e8f0", color: "#111" }}>
                  <div className="flex items-start justify-between border-b-2 border-slate-700 pb-4 mb-10">
                    <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500">
                      <p>CÓDIGO: {estrucDoc.metadatos.codigoDocumento}</p>
                      <p>REV: {estrucDoc.metadatos.revision}</p>
                    </div>
                    <div className="text-center">
                      <h1 className="text-sm font-black text-slate-900 uppercase tracking-widest">MEMORIA ESTRUCTURAL</h1>
                      <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">NCh 433 / NCh 430 / DS N°61</p>
                    </div>
                    <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500 text-right">
                      <p>FECHA: {estrucDoc.metadatos.fechaEmision}</p><p>PÁGINA: 1 / N</p>
                    </div>
                  </div>
                  <div className="space-y-10">
                    <section>
                      <h2 className="text-xs font-black text-slate-900 uppercase bg-slate-100 border-l-4 border-slate-700 p-2 mb-4">A. ANTECEDENTES</h2>
                      <div className="font-mono text-xs text-slate-700 space-y-2 pl-2">
                        <p><span className="text-slate-400">Obra:</span> {estrucDoc.proyecto.nombre}</p>
                        <p><span className="text-slate-400">Mandante:</span> {estrucDoc.proyecto.mandante}</p>
                        <p><span className="text-slate-400">Dirección:</span> {estrucDoc.proyecto.direccionCalle}, {estrucDoc.proyecto.comuna}</p>
                      </div>
                    </section>
                    <div className="space-y-8">
                      {estrucIndexado.map(cap => (
                        <section key={"ec_"+cap.id} className="space-y-3">
                          <h3 className="text-xs font-bold text-slate-900">{cap.orden}. {cap.titulo}</h3>
                          <p className="text-xs text-slate-600 leading-relaxed text-justify">{cap.contenido}</p>
                        </section>
                      ))}
                    </div>
                    <section className="pt-6 border-t border-slate-200">
                      <h2 className="text-xs font-black text-slate-900 uppercase bg-slate-100 border-l-4 border-slate-700 p-2 mb-4">D. CÓMPUTOS MÉTRICOS</h2>
                      <table className="w-full text-left border-collapse font-mono text-[10px]">
                        <thead><tr className="border-b-2 border-slate-800 text-slate-900"><th className="py-2 pr-2">Ítem</th><th className="py-2 px-2">Descripción</th><th className="py-2 px-2 text-center">Ud</th><th className="py-2 px-2 text-right">Cant.</th><th className="py-2 px-2 text-right">P.Unit</th><th className="py-2 pl-2 text-right font-black">Total ($)</th></tr></thead>
                        <tbody className="divide-y divide-slate-200 text-slate-700">
                          {estrucDoc.computos.map(c => (
                            <tr key={c.id}>
                              <td className="py-3 pr-2 font-bold">{c.item}</td><td className="py-3 px-2">{c.descripcion}</td>
                              <td className="py-3 px-2 text-center">{c.unidad}</td><td className="py-3 px-2 text-right">{c.cantidad}</td>
                              <td className="py-3 px-2 text-right tabular-nums">{c.precioUnitarioCLP.toLocaleString("es-CL")}</td>
                              <td className="py-3 pl-2 text-right font-black text-slate-900 tabular-nums">{(c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex justify-end pt-4">
                        <div className="w-56 space-y-1 font-mono text-xs">
                          <div className="flex justify-between text-slate-600"><span>Subtotal:</span><span>${estrucCalcFin.subtotal.toLocaleString("es-CL")}</span></div>
                          <div className="flex justify-between text-slate-600"><span>IVA (19%):</span><span>${estrucCalcFin.iva.toLocaleString("es-CL")}</span></div>
                          <div className="flex justify-between font-black border-t pt-2 text-slate-900"><span>TOTAL:</span><span>${estrucCalcFin.total.toLocaleString("es-CL")}</span></div>
                        </div>
                      </div>
                    </section>
                    <section className="pt-20 pb-10 grid grid-cols-2 gap-10">
                      <div className="border-t border-slate-400 pt-4 text-center space-y-1 font-mono text-[10px] text-slate-600">
                        <p className="font-bold text-slate-900">{estrucDoc.metadatos.calculista.toUpperCase()}</p>
                        <p>RUT: {estrucDoc.metadatos.rutCalculista}</p>
                        <p>{estrucDoc.metadatos.registroSEREMI}</p>
                        <p className="font-black text-slate-900 pt-2 uppercase">Profesional Responsable</p>
                      </div>
                      <div className="border-t border-slate-400 pt-4 text-center space-y-1 font-mono text-[10px] text-slate-600">
                        <p className="font-bold text-slate-900">{estrucDoc.metadatos.receptorITO.toUpperCase()}</p>
                        <p className="font-black text-slate-900 pt-2 uppercase mt-6">V°B° ITO</p>
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
