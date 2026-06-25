"use client";

/**
 * PLANILLA DE CUBICACIONES — Medición de Obras
 * NCh 353 (Mermas mín. 5%) / NCh 1156 (Estructura presupuesto) / Manual INN
 * Motor: CubicacionEngine.calcular() — PRESERVADO INTACTO
 *
 * UI: High-Density Engineering Terminal — /industrial-brutalist-ui
 * — Topbar sticky Blueprint Glass h:52px: capítulo activo + badge NCh 353
 * — Tabla compacta h-9: thead #0F172A, spreadsheet inputs JetBrains Mono
 * — flashIds Set<string>: flash verde (#16A34A, 420ms) en Qty.Total al editar dims
 * — Merma <5%: celda ámbar + AlertTriangle (NCh 353 min 5%)
 * — Bottom RESUMEN por capítulo NCh 1156: dark gradient + Total General hero
 */

// Persistencia: estadoHerramientaService (Firestore verdad · localStorage caché)
import React, { useState, useMemo, startTransition, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown, Activity,
  ChevronDown, ChevronUp, Ruler, AlertTriangle, CheckCircle2,
  TrendingUp, Info, HelpCircle, ArrowRight,
} from "lucide-react";
import { useRouter } from "next/navigation";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  CubicacionEngine, type ParametrosCubicacion, type TipoElement,
} from "@/lib/engines/cubicacion";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";

// ── Tipos UI ──────────────────────────────────────────────────────────────────

interface FilaCubicacion {
  id: string;
  params: ParametrosCubicacion;
  capitulo: string;
  descripcionCustom?: string;
}

const TIPOS_OPTIONS: { value: TipoElement; label: string; unidad: string }[] = [
  { value: "losa_hormigon",                label: "Losa Maciza",            unidad: "m³" },
  { value: "viga_hormigon",                label: "Viga Hormigón",          unidad: "m³" },
  { value: "pilar_hormigon",               label: "Pilar Hormigón",         unidad: "m³" },
  { value: "fundacion_corrida",            label: "Fundación Corrida",      unidad: "m³" },
  { value: "zapata",                       label: "Zapata Aislada",         unidad: "m³" },
  { value: "albanileria_ladrillo",         label: "Albañilería Ladrillo",   unidad: "m²" },
  { value: "albanileria_bloque",           label: "Albañilería Bloque",     unidad: "m²" },
  { value: "revestimiento_ceramico",       label: "Rev. Cerámico",          unidad: "m²" },
  { value: "revestimiento_pintura",        label: "Pintura / Rev.",         unidad: "m²" },
  { value: "movimiento_tierra_excavacion", label: "Excavación",             unidad: "m³" },
  { value: "movimiento_tierra_relleno",    label: "Relleno Compactado",     unidad: "m³" },
  { value: "techumbre_inclinada",          label: "Cubierta Inclinada",     unidad: "m²" },
  { value: "moldaje",                      label: "Moldaje Madera",         unidad: "m²" },
];

const CAPITULOS = [
  "0. Obras Previas",
  "1. Obra Gruesa",
  "2. Terminaciones",
  "3. Instalaciones",
  "4. Complementarias",
];

let _uidCtr = 0;
function uid() { return `item_${++_uidCtr}`; }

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
    params: { ...p, factorMerma: p.factorMerma ?? 0.05 },
    capitulo: capituloDef,
  }));
}

// ── Estilos compartidos ───────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

function VanosTooltip() {
  const [vis, setVis] = React.useState(false);
  return (
    <span className="relative inline-flex items-center" style={{ verticalAlign: "middle", marginLeft: "4px" }}>
      <button
        type="button"
        onMouseEnter={() => setVis(true)}
        onFocus={() => setVis(true)}
        onMouseLeave={() => setVis(false)}
        onBlur={() => setVis(false)}
        aria-label="Ayuda: Ley de Vanos NCh353"
        style={{ lineHeight: 0, color: "var(--status-info)", cursor: "help", background: "none", border: "none", padding: "0 2px" }}
      >
        <HelpCircle size={10} />
      </button>
      {vis && (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            bottom: "calc(100% + 6px)",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 9999,
            width: "240px",
            background: "var(--bg-base)",
            border: "1px solid var(--border-default)",
            borderRadius: "10px",
            padding: "10px 12px",
            pointerEvents: "none",
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
          }}
        >
          <p style={{ fontSize: "9.5px", fontWeight: 900, color: "var(--status-info)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: "6px" }}>
            NCh353 — Ley de Vanos
          </p>
          <p style={{ fontSize: "10px", color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: "6px" }}>
            Ingresa el área de puertas y ventanas (m²) que interrumpen el elemento.
          </p>
          <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "6px", display: "flex", flexDirection: "column", gap: "4px" }}>
            <p style={{ fontSize: "9.5px", color: "var(--text-muted)", lineHeight: 1.4 }}>
              <span style={{ color: "var(--status-warning)", fontWeight: 700 }}>Albañilería:</span>{" "}
              Se descuenta solo si el vano supera <span style={{ color: "var(--status-warning)", fontFamily: MONO, fontWeight: 700 }}>3.0 m²</span>. Vanos menores no se descuentan (NCh353 §5.3.2 — el muro absorbe la interrupción).
            </p>
            <p style={{ fontSize: "9.5px", color: "var(--text-muted)", lineHeight: 1.4 }}>
              <span style={{ color: "var(--status-info)", fontWeight: 700 }}>Revestimientos:</span>{" "}
              El vano se descuenta <em>siempre</em> — el hueco nunca se reviste.
            </p>
          </div>
          <span style={{
            position: "absolute", bottom: "-5px", left: "50%", transform: "translateX(-50%) rotate(45deg)",
            width: "8px", height: "8px", background: "var(--bg-base)", borderRight: "1px solid var(--border-default)",
            borderBottom: "1px solid var(--border-default)",
          }} />
        </span>
      )}
    </span>
  );
}

const si: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "12.5px",
  color: "var(--text-primary)",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
  width: "100%",
};

// ════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

/** Estado persistido de la herramienta (documento versionado en Firestore). */
interface EstadoCubicaciones {
  filas: FilaCubicacion[];
  nombre: string;
  supPlantilla: number;
  capituloActivo: string;
}

const ESTADO_CUBICACIONES_DEFAULT: EstadoCubicaciones = {
  filas: [filaVacia()],
  nombre: "Proyecto Cubicación",
  supPlantilla: 80,
  capituloActivo: "1. Obra Gruesa",
};

export default function CubicacionesPage() {
  const [memoriaVisible, setMemoriaVisible] = useState(false);
  const [flashIds,       setFlashIds]       = useState<Set<string>>(new Set());

  // ── Proyecto activo + persistencia (Firestore verdad · localStorage caché) ─
  // Versionado + auditoría por cambio vía estadoHerramientaService (NCh 353).
  const { proyectoId } = useProyectoActivo();
  const router = useRouter();
  const { requirePro } = useProGate();
  const { estado, setEstado } = useEstadoHerramienta<EstadoCubicaciones>(
    proyectoId, "cubicaciones", ESTADO_CUBICACIONES_DEFAULT
  );

  // Normalización defensiva (datos legados pueden venir incompletos)
  const filas          = estado.filas?.length ? estado.filas : ESTADO_CUBICACIONES_DEFAULT.filas;
  const nombre         = estado.nombre ?? ESTADO_CUBICACIONES_DEFAULT.nombre;
  const supPlantilla   = estado.supPlantilla ?? ESTADO_CUBICACIONES_DEFAULT.supPlantilla;
  const capituloActivo = estado.capituloActivo ?? ESTADO_CUBICACIONES_DEFAULT.capituloActivo;

  // Setters con la firma previa — la persistencia vive en el servicio
  const setFilas = useCallback((u: FilaCubicacion[] | ((p: FilaCubicacion[]) => FilaCubicacion[])) =>
    setEstado(prev => ({
      ...prev,
      filas: typeof u === "function"
        ? u(prev.filas?.length ? prev.filas : ESTADO_CUBICACIONES_DEFAULT.filas)
        : u,
    }), "Edición de cubicaciones (NCh 353)"), [setEstado]);
  const setNombre         = useCallback((v: string) => setEstado(prev => ({ ...prev, nombre: v })), [setEstado]);
  const setSupPlantilla   = useCallback((v: number) => setEstado(prev => ({ ...prev, supPlantilla: v })), [setEstado]);
  const setCapituloActivo = useCallback((v: string) => setEstado(prev => ({ ...prev, capituloActivo: v })), [setEstado]);

  // ── Motor (INTACTO) ───────────────────────────────────────────────────────
  const resultados = useMemo(() =>
    filas.map(f => ({ ...f, result: CubicacionEngine.calcular(f.params) })),
    [filas]
  );

  // ── Flash helper ──────────────────────────────────────────────────────────
  function flash(id: string) {
    setFlashIds(p => new Set(p).add(id));
    setTimeout(() => setFlashIds(p => { const n = new Set(p); n.delete(id); return n; }), 420);
  }

  // ── Mutaciones (INTACTO) ──────────────────────────────────────────────────
  const addFila = () => {
    const f = filaVacia();
    f.capitulo = capituloActivo;
    startTransition(() => setFilas(prev => [...prev, f]));
  };

  const removeFila = (id: string) =>
    startTransition(() => setFilas(prev => prev.filter(f => f.id !== id)));

  const updateFila = (id: string, patch: Partial<FilaCubicacion>) =>
    startTransition(() => setFilas(prev => prev.map(f => f.id === id ? { ...f, ...patch } : f)));

  const updateParams = (id: string, patch: Partial<ParametrosCubicacion>) => {
    startTransition(() => setFilas(prev => prev.map(f =>
      f.id === id ? { ...f, params: { ...f.params, ...patch } } : f
    )));
    flash(id);
  };

  const cargarPlantilla = (tipo: "vivienda" | "edificio" | "bodega") => {
    let nuevas: FilaCubicacion[] = [];
    if (tipo === "vivienda") {
      nuevas = fromPlantilla(CubicacionEngine.plantillaVivienda1Piso(supPlantilla), "1. Obra Gruesa");
    } else if (tipo === "edificio") {
      nuevas = fromPlantilla(CubicacionEngine.plantillaEdificioPisoTipo(supPlantilla), "1. Obra Gruesa");
    } else {
      const l = Math.sqrt(supPlantilla);
      nuevas = fromPlantilla(CubicacionEngine.plantillaBodegaIndustrial(l * 2, l), "0. Obras Previas");
    }
    startTransition(() => setFilas(nuevas));
  };

  // ── Resumen por capítulo ──────────────────────────────────────────────────
  const resumenCapitulos = useMemo(() => {
    const map = new Map<string, { m3: number; m2: number; items: number }>();
    for (const cap of CAPITULOS) map.set(cap, { m3: 0, m2: 0, items: 0 });
    for (const r of resultados) {
      const key = r.capitulo;
      if (!map.has(key)) map.set(key, { m3: 0, m2: 0, items: 0 });
      const entry = map.get(key)!;
      entry.items++;
      if (r.result.unidad === "m³") entry.m3 += r.result.cantidadTotal;
      else if (r.result.unidad === "m²") entry.m2 += r.result.cantidadTotal;
    }
    return Array.from(map.entries()).filter(([, v]) => v.items > 0);
  }, [resultados]);

  const totalM3    = resultados.filter(r => r.result.unidad === "m³").reduce((s, r) => s + r.result.cantidadTotal, 0);
  const totalM2    = resultados.filter(r => r.result.unidad === "m²").reduce((s, r) => s + r.result.cantidadTotal, 0);
  const totalItems = filas.length;
  const mermaAlerts = resultados.filter(r => (r.params.factorMerma ?? 0.05) < 0.05).length;

  // ── Export PDF (INTACTO) ──────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 297, 210, "F");
    doc.setTextColor(45, 107, 228); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("PLANILLA DE CUBICACIONES", 148.5, 26, { align: "center" });
    doc.setTextColor(255, 255, 255); doc.setFontSize(9);
    doc.text(`Proyecto: ${nombre}`, 148.5, 36, { align: "center" });
    doc.setFontSize(7); doc.setTextColor(148, 163, 184);
    doc.text("NCh 353 (Mermas mín. 5%) · NCh 1156 (Estructura presupuesto) · Manual INN", 148.5, 43, { align: "center" });
    autoTable(doc, {
      startY: 52,
      head: [["Capítulo", "Descripción", "Unidad", "Qty. Neta", "Merma (%)", "Qty. Total"]],
      body: resultados.map(r => [
        r.capitulo, r.result.descripcion, r.result.unidad,
        r.result.cantidadNeta.toFixed(3),
        `${(r.result.factorMerma * 100).toFixed(0)}%`,
        r.result.cantidadTotal.toFixed(3),
      ]),
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [15, 23, 42], textColor: [100, 116, 139] },
      alternateRowStyles: { fillColor: [240, 245, 255] },
    });
    doc.save(`Cubicaciones_${nombre.replace(/\s/g, "_")}.pdf`);
  };

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <div className="min-h-screen pb-40" style={{ background: "var(--bg-base)",  }}>

      {/* ══ TOPBAR — sticky Blueprint Glass ══════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-3"
        style={{
          height: "52px",
          background: "var(--bg-surface)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-default)",
        }}>

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          <Link href="/dashboard/herramientas"
            className="flex items-center gap-1 text-[10.5px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
            style={{ color: "var(--text-primary)" }}>
            <ChevronLeft size={11} /> Herramientas
          </Link>
          <span style={{ color: "var(--text-muted)", fontSize: "10.5px" }}>/</span>
          <div className="flex items-center gap-1.5">
            <Ruler size={11} style={{ color: "var(--brand-blue)" }} />
            <span className="text-[12.5px] font-black" style={{ color: "var(--text-primary)" }}>Cubicaciones</span>
            <span className="text-[9.5px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full hidden sm:inline"
              style={{ background: "rgba(45,107,228,0.15)", color: "var(--brand-blue-hover)" }}>
              NCh 353 · NCh 1156
            </span>
          </div>
        </div>

        {/* ── Selector Capítulo NCh 1156 ── */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[9.5px] font-black uppercase tracking-widest hidden md:block" style={{ color: "var(--text-secondary)" }}>Capítulo:</span>
          <select value={capituloActivo} onChange={e => setCapituloActivo(e.target.value)}
            className="text-[10.5px] font-black focus:outline-none rounded-lg px-2.5 py-1.5"
            style={{
              background: "var(--bg-surface)", border: "1px solid var(--border-default)",
              color: "var(--text-primary)"
            }}>
            {CAPITULOS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* ── Badge NCh 353 fijo ── */}
        <div className="flex items-center gap-2 px-3 py-1 rounded-lg flex-shrink-0"
          style={{ background: mermaAlerts > 0 ? "rgba(217,119,6,0.10)" : "rgba(22,163,74,0.08)", border: `1px solid ${mermaAlerts > 0 ? "rgba(217,119,6,0.25)" : "rgba(22,163,74,0.20)"}` }}>
          {mermaAlerts > 0
            ? <AlertTriangle size={10} style={{ color: "var(--status-warning)" }} />
            : <CheckCircle2 size={10} style={{ color: "var(--status-success)" }} />}
          <span className="text-[9.5px] font-black uppercase tracking-widest"
            style={{ color: mermaAlerts > 0 ? "#D97706" : "#16A34A" }}>
            NCh 353 · Merma Mín. 5%
          </span>
          {mermaAlerts > 0 && (
            <span className="text-[9.5px] font-black" style={{ color: "var(--status-warning)", fontFamily: MONO }}>
              {mermaAlerts} alerta{mermaAlerts > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {/* Stats inline */}
        <div className="hidden lg:flex items-center gap-3 text-[11.5px]" style={{ color: "var(--text-secondary)" }}>
          <span><b style={{ color: "var(--text-primary)", fontFamily: MONO }}>{totalItems}</b> ítems</span>
          <span><b style={{ color: "var(--brand-blue)", fontFamily: MONO }}>{totalM3.toFixed(2)}</b> m³</span>
          <span><b style={{ color: "var(--brand-purple, #A78BFA)", fontFamily: MONO }}>{totalM2.toFixed(2)}</b> m²</span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
          <button onClick={addFila}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{ background: "rgba(45,107,228,0.15)", border: "1px solid rgba(45,107,228,0.3)", color: "var(--brand-blue)" }}>
            <Plus size={10} /> Ítem
          </button>
          <button onClick={() => requirePro(exportarPDF, "pdfExport")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "var(--brand-blue)", color: "#fff" }}>
            <FileDown size={10} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ══ KPI CARDS ═══════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {([
            { label: "Ítems totales",   value: String(totalItems),            sub: `${CAPITULOS.filter(c => resultados.some(r => r.capitulo === c)).length} capítulos activos`, accent: "#2D6BE4", icon: Ruler           },
            { label: "Volumen total",   value: `${totalM3.toFixed(2)} m³`,    sub: "Con merma NCh 353 aplicada",   accent: "#2D6BE4", icon: Activity        },
            { label: "Área total",      value: `${totalM2.toFixed(2)} m²`,    sub: "Albañilería + Rev. + Techumbre", accent: "#7C3AED", icon: TrendingUp      },
            { label: "Alertas merma",   value: mermaAlerts > 0 ? `${mermaAlerts} rev.` : "✓ OK", sub: mermaAlerts > 0 ? "< 5% — NCh 353 mín." : "Todas ≥ 5% NCh 353", accent: mermaAlerts > 0 ? "#D97706" : "#16A34A", icon: mermaAlerts > 0 ? AlertTriangle : CheckCircle2 },
          ] as const).map((k, i) => (
            <motion.div key={k.label}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{ background: "#fff", borderColor: "var(--border-default)", borderTop: `2px solid ${k.accent}` }}>
              <div className="flex items-center justify-between mb-1.5">
                <k.icon size={12} style={{ color: k.accent }} />
                <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full"
                  style={{ background: mermaAlerts > 0 && i === 3 ? "rgba(217,119,6,0.10)" : "rgba(22,163,74,0.10)", color: mermaAlerts > 0 && i === 3 ? "#D97706" : "#16A34A" }}>
                  {mermaAlerts > 0 && i === 3 ? "REV" : "OK"}
                </span>
              </div>
              <p className="text-[9.5px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-secondary)" }}>{k.label}</p>
              <p className="text-[15px] font-black leading-none mb-0.5" style={{ color: k.accent, fontFamily: MONO }}>{k.value}</p>
              <p className="text-[9.5px]" style={{ color: "var(--text-secondary)" }}>{k.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* ══ PLANTILLAS TIPOLÓGICAS ═══════════════════════════════════════════ */}
        <div className="rounded-xl border px-4 py-3" style={{ background: "#fff", borderColor: "var(--border-default)" }}>
          <p className="text-[9.5px] font-black uppercase tracking-widest mb-2.5" style={{ color: "var(--text-secondary)" }}>
            Plantillas Tipológicas — Carga Automática de Ítems
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-[9.5px] font-black uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>Superficie</label>
              <input type="number" min={20} value={supPlantilla}
                onChange={e => setSupPlantilla(Number(e.target.value))}
                style={{ ...si, width: "56px", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "3px 6px" }}
                onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
                onBlur={e  => (e.target.style.borderColor = "#E2E8F0")} />
              <span className="text-[10.5px]" style={{ color: "var(--text-secondary)" }}>m²</span>
            </div>
            <input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Nombre del proyecto"
              style={{ ...si, width: "180px", textAlign: "left", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "3px 8px" }}
              onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
              onBlur={e  => (e.target.style.borderColor = "#E2E8F0")} />
            {([
              { key: "vivienda", label: "Vivienda 1 Piso",    accent: "#0EA5E9" },
              { key: "edificio", label: "Edificio Piso Tipo", accent: "#2D6BE4" },
              { key: "bodega",   label: "Bodega Industrial",  accent: "#F97316" },
            ] as const).map(p => (
              <button key={p.key} onClick={() => cargarPlantilla(p.key)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider border transition-all hover:scale-105"
                style={{ background: `${p.accent}14`, borderColor: `${p.accent}33`, color: p.accent }}>
                <Plus size={8} /> {p.label}
              </button>
            ))}
          </div>
          <p className="text-[9.5px] mt-2" style={{ color: "var(--text-muted)" }}>
            Las plantillas sobrescriben los ítems actuales. Cada fila incluye merma 5% (NCh 353) por defecto.
          </p>
        </div>

        {/* ══ TABLA DE CUBICACIONES ════════════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ background: "#fff", borderColor: "var(--border-default)" }}>

          {/* Sub-header */}
          <div className="flex items-center justify-between px-4 py-2.5"
            style={{ background: "var(--bg-surface-hover)", borderBottom: "1px solid var(--border-subtle)" }}>
            <span className="text-[10.5px] font-black uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
              Ítems de Cubicación — {totalItems} registros
            </span>
            <button onClick={addFila}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10.5px] font-black uppercase transition-all hover:scale-105"
              style={{ background: "rgba(45,107,228,0.1)", border: "1px solid rgba(45,107,228,0.2)", color: "var(--brand-blue)" }}>
              <Plus size={9} /> Agregar Ítem
            </button>
          </div>

          {/* Tabla compacta */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse" style={{ minWidth: "1000px" }}>
              <thead>
                <tr style={{ background: "var(--bg-surface-hover)" }}>
                  {[
                    { h: "Capítulo",      w: "130px" },
                    { h: "Tipo Elemento", w: "140px" },
                    { h: "Largo (m)",     w: "70px"  },
                    { h: "Ancho (m)",     w: "70px"  },
                    { h: "Alto (m)",      w: "70px"  },
                    { h: <span className="flex items-center">Vanos (m²)<VanosTooltip /></span>, w: "70px"  },
                    { h: "Esp/°",         w: "64px"  },
                    { h: "Arm.",          w: "40px"  },
                    { h: "Descripción",   w: "auto"  },
                    { h: "Und.",          w: "44px"  },
                    { h: "Qty. Neta",     w: "80px"  },
                    { h: "Merma %",       w: "72px"  },
                    { h: "Qty. Total",    w: "90px"  },
                    { h: "",              w: "32px"  },
                  ].map(({ h, w }, i) => (
                    <th key={typeof h === "string" ? h || "del" : i} style={{
                      width: w === "auto" ? undefined : w,
                      minWidth: w === "auto" ? "120px" : w,
                      padding: "5px 6px",
                      textAlign: "left",
                      fontSize: "9.5px", fontWeight: 900,
                      letterSpacing: "0.10em", textTransform: "uppercase",
                      color: "var(--text-muted)", // legible sobre thead oscuro
                      borderRight: "1px solid rgba(255,255,255,0.04)",
                      whiteSpace: "nowrap",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resultados.map((r, ri) => {
                  const isFlash   = flashIds.has(r.id);
                  const mermaVal  = r.params.factorMerma ?? 0.05;
                  const mermaBaja = mermaVal < 0.05;
                  const tieneEsp  = r.params.tipo === "techumbre_inclinada" || r.params.tipo.includes("albanileria");
                  const tieneArm  = r.params.tipo.includes("hormigon") || r.params.tipo === "fundacion_corrida" || r.params.tipo === "zapata";

                  return (
                    <React.Fragment key={r.id}>
                      {/* Fila principal */}
                      <tr
                        style={{
                          background: ri % 2 === 0 ? "#FAFBFC" : "#FFFFFF",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = "#EEF4FF")}
                        onMouseLeave={e => (e.currentTarget.style.background = ri % 2 === 0 ? "#FAFBFC" : "#FFFFFF")}>

                        {/* Capítulo */}
                        <td style={{ padding: "3px 6px" }}>
                          <select value={r.capitulo}
                            onChange={e => updateFila(r.id, { capitulo: e.target.value })}
                            className="focus:outline-none"
                            style={{
                              background: "var(--bg-surface)", border: "1px solid var(--border-default)",
                              borderRadius: "6px", padding: "2px 4px",
                              fontSize: "10.5px", color: "var(--text-primary)", width: "100%",
                            }}
                            onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderColor = "#E2E8F0")}>
                            {CAPITULOS.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>

                        {/* Tipo elemento */}
                        <td style={{ padding: "3px 6px" }}>
                          <select value={r.params.tipo}
                            onChange={e => updateParams(r.id, { tipo: e.target.value as TipoElement })}
                            className="focus:outline-none"
                            style={{
                              background: "var(--bg-surface)", border: "1px solid var(--border-default)",
                              borderRadius: "6px", padding: "2px 4px",
                              fontSize: "10.5px", color: "var(--text-primary)", width: "100%",
                            }}
                            onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderColor = "#E2E8F0")}>
                            {TIPOS_OPTIONS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                          </select>
                        </td>

                        {/* Largo */}
                        <td style={{ padding: "3px 6px" }}>
                          <input type="number" step="0.1" value={r.params.largo ?? ""}
                            onChange={e => updateParams(r.id, { largo: +e.target.value })}
                            style={si}
                            onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* Ancho */}
                        <td style={{ padding: "3px 6px" }}>
                          <input type="number" step="0.1" value={r.params.ancho ?? ""}
                            onChange={e => updateParams(r.id, { ancho: +e.target.value })}
                            style={si}
                            onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* Alto */}
                        <td style={{ padding: "3px 6px" }}>
                          <input type="number" step="0.01" value={r.params.alto ?? ""}
                            onChange={e => updateParams(r.id, { alto: +e.target.value })}
                            style={si}
                            onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* Vanos */}
                        <td style={{ padding: "3px 6px" }}>
                          <input type="number" step="0.1" value={r.params.areaVanos ?? 0}
                            onChange={e => updateParams(r.id, { areaVanos: +e.target.value })}
                            style={si}
                            onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                        </td>

                        {/* Esp / Ángulo */}
                        <td style={{ padding: "3px 6px" }}>
                          {r.params.tipo === "techumbre_inclinada" ? (
                            <input type="number" value={r.params.anguloGrados ?? 20}
                              onChange={e => updateParams(r.id, { anguloGrados: +e.target.value })}
                              style={si}
                              placeholder="°"
                              onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                              onBlur={e  => (e.target.style.borderBottomColor = "transparent")} />
                          ) : r.params.tipo.includes("albanileria") ? (
                            <select value={r.params.espesorCm ?? 12}
                              onChange={e => updateParams(r.id, { espesorCm: +e.target.value })}
                              className="focus:outline-none"
                              style={{
                                ...si, borderBottom: "1px solid transparent",
                                borderRadius: "4px", width: "56px",
                              }}
                              onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                              onBlur={e  => (e.target.style.borderBottomColor = "transparent")}>
                              {[12, 20, 25].map(v => <option key={v} value={v}>{v}cm</option>)}
                            </select>
                          ) : (
                            <span style={{ fontFamily: MONO, fontSize: "11.5px", color: "var(--text-muted)" }}>—</span>
                          )}
                        </td>

                        {/* Armadura checkbox */}
                        <td style={{ padding: "3px 6px", textAlign: "center" }}>
                          {tieneArm ? (
                            <input type="checkbox" checked={r.params.calcularArmadura ?? false}
                              onChange={e => updateParams(r.id, { calcularArmadura: e.target.checked })}
                              style={{ accentColor: "#2D6BE4", width: "12px", height: "12px" }} />
                          ) : (
                            <span style={{ fontFamily: MONO, fontSize: "11.5px", color: "var(--text-muted)" }}>—</span>
                          )}
                        </td>

                        {/* Descripción (auto) */}
                        <td style={{ padding: "3px 8px" }}>
                          <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>{r.result.descripcion}</span>
                        </td>

                        {/* Unidad (auto) */}
                        <td style={{ padding: "3px 6px" }}>
                          <span style={{ fontFamily: MONO, fontSize: "11.5px", fontWeight: 700, color: "var(--brand-purple, #A78BFA)" }}>
                            {r.result.unidad}
                          </span>
                        </td>

                        {/* Qty Neta (auto) */}
                        <td style={{ padding: "3px 8px", textAlign: "right" }}>
                          <span style={{ fontFamily: MONO, fontSize: "12.5px", fontWeight: 700, color: "var(--text-secondary)" }}>
                            {r.result.cantidadNeta.toFixed(3)}
                          </span>
                        </td>

                        {/* Merma % — validación NCh 353 */}
                        <td style={{ padding: "3px 6px" }}>
                          <div className="flex items-center gap-1" title={mermaBaja ? "⚠ NCh 353 recomienda mínimo 5% de merma" : undefined}>
                            {mermaBaja && <AlertTriangle size={8} style={{ color: "var(--status-warning)", flexShrink: 0 }} />}
                            <input
                              type="number" step="1" min={0} max={30}
                              value={Math.round((r.params.factorMerma ?? 0.05) * 100)}
                              onChange={e => updateParams(r.id, { factorMerma: +e.target.value / 100 })}
                              style={{
                                ...si,
                                width: "44px",
                                color: mermaBaja ? "#D97706" : "#1E3A5F",
                                borderBottom: mermaBaja ? "1px solid #D97706" : "1px solid transparent",
                              }}
                              onFocus={e => (e.target.style.borderBottomColor = mermaBaja ? "#D97706" : "#2D6BE4")}
                              onBlur={e  => (e.target.style.borderBottomColor = mermaBaja ? "#D97706" : "transparent")} />
                            <span style={{ fontFamily: MONO, fontSize: "10.5px", color: mermaBaja ? "#D97706" : "#64748B" }}>%</span>
                          </div>
                        </td>

                        {/* Qty Total — FLASH */}
                        <td style={{ padding: "3px 8px", textAlign: "right" }}>
                          <span style={{
                            fontFamily: MONO, fontSize: "12px", fontWeight: 900,
                            color: isFlash ? "#16A34A" : "#2D6BE4",
                            transition: "color 350ms ease",
                            textShadow: isFlash ? "0 0 10px rgba(22,163,74,0.35)" : "none",
                          }}>
                            {r.result.cantidadTotal.toFixed(3)}
                          </span>
                        </td>

                        {/* Eliminar */}
                        <td style={{ padding: "3px 4px", textAlign: "center" }}>
                          <button onClick={() => removeFila(r.id)}
                            style={{ color: "var(--text-muted)", display: "flex", margin: "0 auto" }}
                            onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                            onMouseLeave={e => (e.currentTarget.style.color = "#94A3B8")}>
                            <Trash2 size={10} />
                          </button>
                        </td>
                      </tr>

                      {/* Subitems: armadura, ladrillos, etc. */}
                      {(r.result.subitems ?? []).map((sub, si2) => (
                        <tr key={`${r.id}-sub-${si2}`}
                          style={{ background: "rgba(167,139,250,0.05)", borderBottom: "1px solid var(--border-subtle)" }}>
                          <td colSpan={8} style={{ padding: "3px 8px 3px 20px" }}>
                            <span style={{ fontSize: "9.5px", color: "var(--text-secondary)" }}>↳ Subítem</span>
                          </td>
                          <td style={{ padding: "3px 8px" }}>
                            <span style={{ fontSize: "10.5px", color: "var(--brand-purple, #A78BFA)" }}>{sub.descripcion}</span>
                          </td>
                          <td style={{ padding: "3px 6px" }}>
                            <span style={{ fontFamily: MONO, fontSize: "10.5px", color: "var(--brand-purple, #A78BFA)" }}>{sub.unidad}</span>
                          </td>
                          <td style={{ padding: "3px 8px", textAlign: "right" }}>
                            <span style={{ fontFamily: MONO, fontSize: "11.5px", fontWeight: 700, color: "var(--brand-purple, #A78BFA)" }}>
                              {sub.cantidad.toFixed(1)}
                            </span>
                          </td>
                          <td colSpan={3} />
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}

                {filas.length === 0 && (
                  <tr>
                    <td colSpan={14} style={{ padding: "32px", textAlign: "center", color: "var(--text-secondary)", fontSize: "12.5px" }}>
                      Sin ítems. Usa los botones de arriba o carga una plantilla tipológica.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ══ MEMORIA DE CÁLCULO (acordeón) ═══════════════════════════════════ */}
        <div>
          <button onClick={() => setMemoriaVisible(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors"
            style={{ background: "#fff", borderColor: "var(--border-default)" }}
            onMouseEnter={e => (e.currentTarget.style.background = "#F8FAFC")}
            onMouseLeave={e => (e.currentTarget.style.background = "#fff")}>
            <span className="flex items-center gap-2 text-[10.5px] font-black uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
              <Info size={11} style={{ color: "var(--brand-blue)" }} /> Memoria de Cálculo — Fórmulas NCh 353 aplicadas
            </span>
            {memoriaVisible
              ? <ChevronUp size={13} style={{ color: "var(--text-secondary)" }} />
              : <ChevronDown size={13} style={{ color: "var(--text-secondary)" }} />}
          </button>
          <AnimatePresence>
            {memoriaVisible && (
              <motion.div
                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }}
                className="overflow-hidden">
                <div className="rounded-xl border mt-1 p-4" style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5">
                    {[
                      "Hormigón: V = L × A × H (m³) | + Merma % (NCh 353 mín. 5%)",
                      "Armadura: kg = V × factor (losa=85, viga=120, pilar=150 kg/m³)",
                      "Albañilería: Área = (L × H) − Vanos | + Merma % NCh 353",
                      "Ladrillos 12cm: Área × 33 un/m² | 20cm: × 25 un/m²",
                      "Techumbre: A_inclin = A_planta / cos(ángulo°) | + Merma %",
                      "Excavación: V_esponjado = V_neto × 1.20 (esponjamiento)",
                      "Moldaje: Sup_contacto × 1.10 (factor reutilización)",
                      "NCh 353: Factor merma mín. 5% (0.05). Recomendado 5–10%.",
                    ].map(txt => (
                      <p key={txt} className="flex items-start gap-1.5 text-[10.5px]" style={{ color: "var(--text-secondary)" }}>
                        <span className="flex-shrink-0 mt-0.5" style={{ color: "var(--brand-blue)" }}>•</span>{txt}
                      </p>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════
            RESUMEN POR CAPÍTULO NCh 1156 — Bottom-Line Autoritario
            Tabla por capítulo + Total General hero metric
        ══════════════════════════════════════════════════════════════════════ */}
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--border-strong)" }}>

          {/* Barra título */}
          <div className="flex items-center justify-between px-5 py-3" style={{ background: "var(--bg-surface-hover)" }}>
            <div className="flex items-center gap-2">
              <TrendingUp size={13} style={{ color: "var(--brand-blue)" }} />
              <span className="text-[11.5px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                Resumen por Capítulo NCh 1156 / NCh 353
              </span>
            </div>
            <span className="text-[10.5px] font-bold" style={{ color: "var(--text-muted)" }}>
              {totalItems} ítem{totalItems !== 1 ? "s" : ""} · Merma mín. 5%
            </span>
          </div>

          {/* Tabla oscura por capítulo */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {resumenCapitulos.map(([cap, totCap]) => (
                <tr key={cap} style={{ borderBottom: "1px solid #1E2D4A" }}>
                  <td style={{ padding: "6px 20px", fontSize: "11.5px", color: "var(--text-muted)" }}>
                    {cap}
                  </td>
                  <td style={{ padding: "6px 12px", textAlign: "right" }}>
                    {totCap.m3 > 0 && (
                      <span style={{ fontFamily: MONO, fontSize: "12.5px", fontWeight: 700, color: "var(--brand-blue)" }}>
                        {totCap.m3.toFixed(3)} m³
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "6px 12px", textAlign: "right" }}>
                    {totCap.m2 > 0 && (
                      <span style={{ fontFamily: MONO, fontSize: "12.5px", fontWeight: 700, color: "var(--brand-purple, #A78BFA)" }}>
                        {totCap.m2.toFixed(3)} m²
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "6px 16px", fontSize: "10.5px", color: "#475569" }}>
                    {totCap.items} ítem{totCap.items !== 1 ? "s" : ""}
                  </td>
                </tr>
              ))}
              {resumenCapitulos.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: "16px", textAlign: "center", color: "#475569", fontSize: "11.5px" }}>
                    Sin ítems registrados
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Bottom-line hero */}
          <div
            className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-5"
            style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}>

            {/* Izquierda */}
            <div>
              <p className="text-[10.5px] font-black uppercase tracking-widest mb-0.5" style={{ color: "var(--text-muted)" }}>
                PLANILLA DE CUBICACIONES
              </p>
              <p className="text-[10.5px] font-semibold" style={{ color: "var(--text-muted)" }}>
                NCh 353 · NCh 1156 · Merma mín. 5%
              </p>
            </div>

            {/* Centro: totales por unidad */}
            <div className="flex items-center gap-6">
              <div className="text-center">
                <p className="text-[9.5px] font-black uppercase tracking-widest mb-1" style={{ color: "#475569" }}>
                  Total m³ (c/ merma)
                </p>
                <p style={{
                  fontFamily: MONO, fontSize: "clamp(14px, 1.8vw, 18px)", fontWeight: 900,
                  color: "var(--brand-blue)",
                  textShadow: "0 0 16px rgba(45,107,228,0.25)",
                }}>
                  {totalM3.toFixed(3)} m³
                </p>
              </div>
              <div style={{ width: "1px", height: "36px", background: "#2D3A5A" }} />
              <div className="text-center">
                <p className="text-[9.5px] font-black uppercase tracking-widest mb-1" style={{ color: "#475569" }}>
                  Total m² (c/ merma)
                </p>
                <p style={{
                  fontFamily: MONO, fontSize: "clamp(14px, 1.8vw, 18px)", fontWeight: 900,
                  color: "var(--brand-purple, #A78BFA)",
                  textShadow: "0 0 16px rgba(124,58,237,0.25)",
                }}>
                  {totalM2.toFixed(3)} m²
                </p>
              </div>
            </div>

            {/* CTA: siguiente paso en el flujo → Itemizado */}
            <div className="flex flex-col items-center gap-2">
              <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "#475569" }}>
                SIGUIENTE PASO
              </p>
              <button
                onClick={() => router.push(`/dashboard/proyectos/${proyectoId}/herramientas/itemizado`)}
                disabled={totalItems === 0}
                className="flex items-center gap-2 px-4 py-2 rounded-lg font-black text-[11px] uppercase tracking-widest transition-all hover:opacity-90 disabled:opacity-30 disabled:cursor-not-allowed"
                style={{
                  background: totalItems > 0
                    ? "linear-gradient(135deg, #FF6B2B 0%, #E85520 100%)"
                    : "#374151",
                  color: "#fff",
                  boxShadow: totalItems > 0 ? "0 0 16px rgba(255,107,43,0.35)" : "none",
                }}
              >
                <ArrowRight size={13} /> Itemizado
              </button>
              <p className="text-[9px]" style={{ color: "#374151" }}>
                Asignar precios → Presupuesto
              </p>
            </div>

            {/* Derecha: items totales hero + alerta merma */}
            <div className="text-right">
              <p className="text-[10.5px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#475569" }}>
                ÍTEMS CUBICADOS
              </p>
              <p style={{
                fontFamily: MONO,
                fontSize: "clamp(20px, 2.5vw, 28px)",
                fontWeight: 900, letterSpacing: "-0.01em",
                color: "var(--status-success)",
                textShadow: "0 0 20px rgba(22,163,74,0.30)",
              }}>
                {totalItems} ítem{totalItems !== 1 ? "s" : ""}
              </p>
              <p className="text-[10.5px] mt-1 font-black"
                style={{ color: mermaAlerts > 0 ? "#D97706" : "#16A34A", fontFamily: MONO }}>
                {mermaAlerts > 0
                  ? `⚠ ${mermaAlerts} merma < 5% NCh 353`
                  : "✓ Todas las mermas OK"}
              </p>
              <p className="text-[9.5px] mt-0.5" style={{ color: "#475569", fontFamily: MONO }}>
                {resumenCapitulos.length} capítulo{resumenCapitulos.length !== 1 ? "s" : ""} activo{resumenCapitulos.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>

      </div>{/* fin px-4 */}
    </div>
  );
}
