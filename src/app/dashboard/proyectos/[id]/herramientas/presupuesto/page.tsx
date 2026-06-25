"use client";

/**
 * PRESUPUESTO MAESTRO — Cierre Financiero NCh 1156
 * Capítulos + partidas + CD + GG + Utilidad + Imprevistos + IVA 19%
 * Cierre delegado a calcularCierreFinanciero (dominio economía, bases configurables)
 * Persistencia: estadoHerramientaService (Firestore verdad · localStorage caché)
 *
 * UI: High-Density Engineering Spreadsheet
 * — JetBrains Mono para todos los valores numéricos
 * — Flash-on-change en celdas de total (150ms → verde → naranja)
 * — Bottom-line financiero con fondo oscuro autoritario
 * — Inputs tipo hoja de cálculo: underline-only, focus ring azul
 */

import React, { useState, useMemo, startTransition, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown,
  ChevronDown, ChevronUp, BookOpen, TrendingUp, Hash,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { type PartidaAPU, type ConfiguracionCierre } from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";
import CatalogoPicker from "@/components/engineering/presupuesto/CatalogoPicker";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import { useProGate } from "@/hooks/useProGate";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Capitulo {
  id: string;
  nombre: string;
  partidas: PartidaAPU[];
}

// ─── Utilidades ──────────────────────────────────────────────────────────────

let _uidCtr = 0;
function uid() { return `item_${++_uidCtr}`; }

/** Formato CLP sin decimales: $ 1.234.567 */
function fmt(n: number): string {
  return "$ " + Math.round(n).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Formato numérico compacto para inputs */
function fmtNum(n: number): string {
  return n === 0 ? "" : String(n);
}

function nuevaPartida(capitulo: string): PartidaAPU {
  return {
    id: uid(),
    codigo: `${capitulo}.${crypto.randomUUID().substring(0, 4).toUpperCase()}`,
    descripcion: "",
    unidad: "m2",
    cantidad: 0,
    precioUnitario: 0,
    totalNeto: 0,
  };
}

// ─── Estilos compartidos ──────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

// Input tipo celda-hoja-de-cálculo: sin borde propio, solo underline al focus
const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "12.5px",
  color: "#1E3A5F",
  width: "100%",
  padding: "1px 2px",
  transition: "border-color 120ms",
};

// ─── Sub-componente: celda de total con flash ─────────────────────────────────

// ─── Sub-componente: encabezado de sección (flujo guiado 1→2→3) ───────────────

function SectionHeader({ step, title, hint }: { step: string; title: string; hint?: string }) {
  return (
    <div className="flex items-center gap-2.5 pt-4 pb-1 px-1">
      <span
        className="w-5 h-5 rounded-full flex items-center justify-center text-[10.5px] font-black flex-shrink-0"
        style={{ background: "#1E3A5F", color: "#fff" }}
      >
        {step}
      </span>
      <h2 className="text-[12.5px] font-black uppercase tracking-widest" style={{ color: "#1E3A5F" }}>
        {title}
      </h2>
      {hint && (
        <span className="text-[10.5px] font-semibold truncate" style={{ color: "#64748B" }}>
          {hint}
        </span>
      )}
    </div>
  );
}

function TotalCell({ value, flash }: { value: number; flash: boolean }) {
  return (
    <span
      style={{
        fontFamily: MONO,
        fontSize: "12.5px",
        fontWeight: 700,
        color: flash ? "#16A34A" : "#D97706",
        transition: "color 300ms ease",
        display: "block",
        textAlign: "right",
        letterSpacing: "0.01em",
      }}
    >
      {fmt(value)}
    </span>
  );
}

// ─── Página ──────────────────────────────────────────────────────────────────

/** Estado persistido de la herramienta (documento versionado en Firestore). */
interface EstadoPresupuesto {
  capitulos: Capitulo[];
  cierre: ConfiguracionCierre;
  mandante: string;
  contratista: string;
  nombreProyecto?: string;
}

const ESTADO_PRESUPUESTO_DEFAULT: EstadoPresupuesto = {
  capitulos: CAPITULOS_NCH1156.map(c => ({ id: c.id, nombre: c.nombre, partidas: [] })),
  cierre: { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 },
  mandante: "Mandante",
  contratista: "Contratista",
};

export default function PresupuestoPage() {
  // ── Proyecto activo (contrato tipado único) ─────────────────────────────────
  const { proyecto, proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();

  // ── Persistencia: Firestore fuente de verdad · localStorage solo caché ──────
  // Versionado + auditoría por cambio vía estadoHerramientaService.
  const { estado, setEstado } = useEstadoHerramienta<EstadoPresupuesto>(
    proyectoId, "presupuesto", ESTADO_PRESUPUESTO_DEFAULT
  );

  // Normalización defensiva (datos legados pueden venir incompletos)
  const capitulos   = estado.capitulos?.length ? estado.capitulos : ESTADO_PRESUPUESTO_DEFAULT.capitulos;
  const cierre      = estado.cierre ?? ESTADO_PRESUPUESTO_DEFAULT.cierre;
  const mandante    = estado.mandante ?? ESTADO_PRESUPUESTO_DEFAULT.mandante;
  const contratista = estado.contratista ?? ESTADO_PRESUPUESTO_DEFAULT.contratista;

  // Setters con la firma previa — la persistencia vive en el servicio
  const setCapitulos = useCallback((u: Capitulo[] | ((p: Capitulo[]) => Capitulo[])) =>
    setEstado(prev => ({
      ...prev,
      capitulos: typeof u === "function"
        ? u(prev.capitulos?.length ? prev.capitulos : ESTADO_PRESUPUESTO_DEFAULT.capitulos)
        : u,
    }), "Edición de partidas del presupuesto"), [setEstado]);
  const setCierre = useCallback((u: ConfiguracionCierre | ((p: ConfiguracionCierre) => ConfiguracionCierre)) =>
    setEstado(prev => ({
      ...prev,
      cierre: typeof u === "function" ? u(prev.cierre ?? ESTADO_PRESUPUESTO_DEFAULT.cierre) : u,
    }), "Ajuste de porcentajes de cierre financiero"), [setEstado]);
  const setMandante    = useCallback((v: string) => setEstado(prev => ({ ...prev, mandante: v })), [setEstado]);
  const setContratista = useCallback((v: string) => setEstado(prev => ({ ...prev, contratista: v })), [setEstado]);

  // ── Cabecera (datos del contrato del proyecto activo) ───────────────────────
  const [nombreProyecto, setNombreProyecto] = useState("Proyecto sin nombre");
  const [fecha,          setFecha]          = useState(new Date().toLocaleDateString("es-CL"));

  useEffect(() => {
    if (!proyecto) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNombreProyecto(prev => (prev === "Proyecto sin nombre" ? proyecto.nombre : prev));
    if (proyecto.mandante) {
      setEstado(prev =>
        prev.mandante === "Mandante" ? { ...prev, mandante: proyecto.mandante! } : prev
      );
    }
  }, [proyecto, setEstado]);

  // ── Configuración económica de dominio (versionada · bases configurables) ───
  const [configEconomica, setConfigEconomica] = useState<ConfiguracionEconomica | null>(null);
  useEffect(() => {
    let cancelado = false;
    configuracionEconomicaService.getVigente(proyectoId).then(cfg => {
      if (!cancelado) setConfigEconomica(cfg);
    });
    return () => { cancelado = true; };
  }, [proyectoId]);

  const [openCapitulos,  setOpenCapitulos]  = useState<Set<string>>(new Set(["1"]));
  const [pickerCapitulo, setPickerCapitulo] = useState<string | null>(null);

  // Flash: set de ids de partida que acaban de recalcular
  const [flashSet, setFlashSet] = useState<Set<string>>(new Set());

  // ── Cálculos — DELEGADOS al motor unificado de dominio (NCh 1156) ───────────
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
    // % desde el estado del presupuesto; BASES de cálculo desde la
    // configuración económica versionada (default: todo sobre CD).
    const base = configEconomica ?? CONFIGURACION_ECONOMICA_DEFAULT;
    const det = calcularCierreFinanciero(costoDirecto, {
      ...base,
      gastosGenerales: { pct: cierre.gastosGeneralesPct, base: "CD" },
      imprevistos:     { pct: cierre.imprevistosPct, base: base.imprevistos.base },
      utilidad:        { pct: cierre.utilidadPct, base: base.utilidad.base },
      razon: base.razon || "Cierre financiero presupuesto",
    });
    return {
      calcCapitulos,
      costoDirecto: det.costoDirecto,
      gg:           det.gastosGenerales.monto,
      util:         det.utilidad.monto,
      impr:         det.imprevistos.monto,
      subtotalNeto: det.subtotalNeto,
      iva:          det.montoIva,
      total:        det.totalPresupuesto,
    };
  }, [capitulos, cierre, configEconomica]);

  // ── Handlers (lógica INTACTA + flash visual) ─────────────────────────────────
  const toggleCapitulo = useCallback((id: string) => {
    setOpenCapitulos(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const addPartida = useCallback((capId: string) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? { ...c, partidas: [...c.partidas, nuevaPartida(capId)] } : c
    )));
  }, []);

  const removePartida = useCallback((capId: string, pid: string) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? { ...c, partidas: c.partidas.filter(p => p.id !== pid) } : c
    )));
  }, []);

  const updatePartida = useCallback((capId: string, pid: string, patch: Partial<PartidaAPU>) => {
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
    // Flash 400ms en la celda del total de esta partida
    setFlashSet(prev => new Set(prev).add(pid));
    setTimeout(() => setFlashSet(prev => { const n = new Set(prev); n.delete(pid); return n; }), 400);
  }, []);

  // ── PDF Export (INTACTO) ─────────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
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
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(255, 255, 255);
    doc.text("CIERRE FINANCIERO", 14, y);
    autoTable(doc, {
      startY: y + 5,
      body: [
        ["COSTO DIRECTO (CD)", fmt(resumen.costoDirecto)],
        [`Gastos Generales (${cierre.gastosGeneralesPct}% CD)`, fmt(resumen.gg)],
        [`Imprevistos (${cierre.imprevistosPct}% CD)`, fmt(resumen.impr)],
        [`Utilidad (${cierre.utilidadPct}% CD)`, fmt(resumen.util)],
        ["SUBTOTAL NETO", fmt(resumen.subtotalNeto)],
        ["IVA 19%", fmt(resumen.iva)],
        ["TOTAL PRESUPUESTO", fmt(resumen.total)],
      ],
      styles: { fontSize: 9, textColor: [30, 30, 40] },
      columnStyles: { 0: { fontStyle: "bold" }, 1: { halign: "right" } },
      alternateRowStyles: { fillColor: [245, 248, 230] },
    });
    doc.save(`Presupuesto_${nombreProyecto.replace(/\s/g, "_")}.pdf`);
  }, [resumen, cierre, nombreProyecto, mandante, contratista, fecha]);

  // ── Variables calculadas para UI ─────────────────────────────────────────────
  const totalPartidas = capitulos.reduce((s, c) => s + c.partidas.length, 0);
  const capitulosActivos = resumen.calcCapitulos.filter(c => c.subtotal > 0).length;

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div
      className="min-h-screen pb-32"
      style={{ background: "#EDF1F6", color: "#1E3A5F", fontFamily: "'DM Sans', sans-serif" }}
    >

      {/* ══════════════════════════════════════════════════════════════════════
          TOPBAR — sticky, alta densidad
      ══════════════════════════════════════════════════════════════════════ */}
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
          <Link
            href="/dashboard/herramientas"
            className="flex items-center gap-1.5 text-[11.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-60"
            style={{ color: "#64748B", flexShrink: 0 }}
          >
            <ChevronLeft size={12} /> Herramientas
          </Link>
          <span style={{ color: "#94A3B8" }}>/</span>
          <span className="text-[12.5px] font-black truncate" style={{ color: "#1E3A5F" }}>
            Presupuesto Maestro
          </span>
          <span
            className="hidden sm:inline text-[9.5px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
            style={{ background: "rgba(45,107,228,0.1)", color: "#2D6BE4" }}
          >
            NCh 1156
          </span>
        </div>

        {/* Total — única cifra en el topbar (el detalle vive en el Cierre) */}
        <div className="hidden md:flex items-baseline gap-2">
          <span className="text-[9.5px] font-black uppercase tracking-widest" style={{ color: "#64748B" }}>
            Total c/IVA
          </span>
          <span className="text-[12px] font-black" style={{ color: "#16A34A", fontFamily: MONO }}>
            {fmt(resumen.total)}
          </span>
        </div>

        {/* Acción */}
        <button
          onClick={() => requirePro(exportarPDF, "pdfExport")}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[11.5px] font-black uppercase tracking-widest transition-all hover:opacity-80 flex-shrink-0"
          style={{ background: "#1E3A5F", color: "#fff" }}
        >
          <FileDown size={12} /> PDF
        </button>
      </div>

      <div className="px-4 md:px-6 pt-4 space-y-3">

        {/* ════════════════════════════════════════════════════════════════════
            PASO 1 — Identificación del presupuesto
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader step="1" title="Datos del proyecto" hint="Identificación del documento (portada del PDF)" />
        <div
          className="rounded-xl border px-5 py-3"
          style={{ background: "#fff", borderColor: "#E2E8F0" }}
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-2">
            {[
              { label: "Proyecto",    val: nombreProyecto, set: setNombreProyecto },
              { label: "Mandante",    val: mandante,       set: setMandante },
              { label: "Contratista", val: contratista,    set: setContratista },
              { label: "Fecha",       val: fecha,          set: setFecha },
            ].map(({ label, val, set }) => (
              <div key={label}>
                <p className="text-[9.5px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#64748B" }}>
                  {label}
                </p>
                <input
                  value={val}
                  onChange={e => set(e.target.value)}
                  className="w-full text-[12px] font-semibold focus:outline-none"
                  style={{
                    background: "transparent",
                    border: "none",
                    borderBottom: "1px solid #E2E8F0",
                    color: "#1E3A5F",
                    padding: "1px 0",
                    transition: "border-color 150ms",
                  }}
                  onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                  onBlur={e  => (e.target.style.borderBottomColor = "#E2E8F0")}
                />
              </div>
            ))}
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════════════════
            PASO 2 — Partidas por capítulo (NCh 1156)
            (Los % de GG/Utilidad/Imprevistos se editan en el Paso 3, junto
             a las líneas del cierre que afectan — una sola fuente de verdad.)
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="2"
          title="Partidas por capítulo"
          hint={`${capitulosActivos} de ${capitulos.length} capítulos con partidas · ${totalPartidas} partida${totalPartidas !== 1 ? "s" : ""}`}
        />
        {capitulos.map(cap => {
          const capCalc = resumen.calcCapitulos.find(c => c.id === cap.id)!;
          const isOpen  = openCapitulos.has(cap.id);
          const hasRows = cap.partidas.length > 0;

          return (
            <div
              key={cap.id}
              className="rounded-xl overflow-hidden border transition-opacity"
              style={{
                background: "#fff",
                borderColor: "#E2E8F0",
                // Capítulos sin partidas se atenúan: la vista prioriza lo activo
                opacity: hasRows || isOpen ? 1 : 0.55,
              }}
            >
              {/* ── Encabezado del capítulo ────────────────────────────── */}
              <button
                onClick={() => toggleCapitulo(cap.id)}
                className="w-full flex items-center justify-between px-4 py-2.5 transition-colors hover:bg-[#F8FAFC]"
              >
                <div className="flex items-center gap-3">
                  {/* Número de capítulo */}
                  <span
                    className="w-6 h-6 rounded flex items-center justify-center text-[11.5px] font-black flex-shrink-0"
                    style={{ background: "rgba(217,119,6,0.10)", color: "#D97706" }}
                  >
                    {cap.id}
                  </span>
                  <span className="text-[12.5px] font-black text-left" style={{ color: "#1E3A5F" }}>
                    {cap.nombre}
                  </span>
                  {hasRows && (
                    <span
                      className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full"
                      style={{ background: "#EEF4FF", color: "#2D6BE4" }}
                    >
                      {cap.partidas.length}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {capCalc.subtotal > 0 ? (
                    <span className="text-[12px] font-black" style={{ color: "#D97706", fontFamily: MONO }}>
                      {fmt(capCalc.subtotal)}
                    </span>
                  ) : (
                    <span className="text-[10.5px] font-semibold" style={{ color: "#94A3B8" }}>
                      Sin partidas
                    </span>
                  )}
                  {isOpen
                    ? <ChevronUp  size={13} style={{ color: "#64748B" }} />
                    : <ChevronDown size={13} style={{ color: "#64748B" }} />
                  }
                </div>
              </button>

              {/* ── Tabla de partidas ─────────────────────────────────── */}
              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: "easeInOut" }}
                    style={{ overflow: "hidden" }}
                  >
                    <div className="border-t" style={{ borderColor: "#E2E8F0" }}>
                      {/* Tabla */}
                      <div style={{ overflowX: "auto" }}>
                        <table className="w-full border-collapse" style={{ minWidth: "640px" }}>

                          {/* Thead oscuro */}
                          <thead>
                            <tr style={{ background: "#0F172A" }}>
                              {[
                                { label: "#",             w: "36px",  align: "center" },
                                { label: "Código",        w: "72px",  align: "left"   },
                                { label: "Descripción",   w: "auto",  align: "left"   },
                                { label: "Unid.",         w: "64px",  align: "center" },
                                { label: "Cantidad",      w: "88px",  align: "right"  },
                                { label: "P. Unit. ($)",  w: "112px", align: "right"  },
                                { label: "Total Neto ($)", w: "112px", align: "right" },
                                { label: "",              w: "28px",  align: "center" },
                              ].map(({ label, w, align }) => (
                                <th
                                  key={label}
                                  style={{
                                    width: w,
                                    minWidth: w === "auto" ? undefined : w,
                                    padding: "6px 8px",
                                    textAlign: align as React.CSSProperties["textAlign"],
                                    fontSize: "9.5px",
                                    fontWeight: 900,
                                    letterSpacing: "0.12em",
                                    textTransform: "uppercase",
                                    color: "#A8B5C8", // gris claro — legible sobre thead oscuro
                                    fontFamily: "'DM Sans', sans-serif",
                                    whiteSpace: "nowrap",
                                    borderRight: "1px solid rgba(255,255,255,0.05)",
                                  }}
                                >
                                  {label}
                                </th>
                              ))}
                            </tr>
                          </thead>

                          {/* Tbody */}
                          <tbody>
                            {cap.partidas.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={8}
                                  className="text-center py-4"
                                  style={{ color: "#64748B", fontSize: "11.5px", background: "#FAFAFA" }}
                                >
                                  Sin partidas — agrega una o importa desde el Catálogo.
                                </td>
                              </tr>
                            ) : (
                              cap.partidas.map((p, idx) => {
                                const pCalc = capCalc.partidas.find(x => x.id === p.id);
                                const isFlash = flashSet.has(p.id);
                                const isEven  = idx % 2 === 0;

                                return (
                                  <tr
                                    key={p.id}
                                    style={{
                                      background: isEven ? "#FAFBFC" : "#FFFFFF",
                                      borderBottom: "1px solid #F1F5F9",
                                    }}
                                    onMouseEnter={e => (e.currentTarget.style.background = "#EEF4FF")}
                                    onMouseLeave={e => (e.currentTarget.style.background = isEven ? "#FAFBFC" : "#FFFFFF")}
                                  >
                                    {/* # */}
                                    <td style={{ padding: "4px 8px", textAlign: "center", borderRight: "1px solid #F1F5F9" }}>
                                      <span style={{ fontSize: "10.5px", color: "#94A3B8", fontFamily: MONO }}>
                                        {String(idx + 1).padStart(2, "0")}
                                      </span>
                                    </td>

                                    {/* Código */}
                                    <td style={{ padding: "4px 6px", borderRight: "1px solid #F1F5F9" }}>
                                      <input
                                        value={p.codigo}
                                        onChange={e => updatePartida(cap.id, p.id, { codigo: e.target.value })}
                                        style={{ ...cellInput, fontFamily: MONO, color: "#2D6BE4", fontWeight: 700 }}
                                        onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                        onBlur={e  => (e.target.style.borderBottomColor = "transparent")}
                                      />
                                    </td>

                                    {/* Descripción */}
                                    <td style={{ padding: "4px 6px", borderRight: "1px solid #F1F5F9" }}>
                                      <input
                                        value={p.descripcion}
                                        placeholder="Descripción de la partida…"
                                        onChange={e => updatePartida(cap.id, p.id, { descripcion: e.target.value })}
                                        style={{
                                          ...cellInput,
                                          fontFamily: "'DM Sans', sans-serif",
                                          fontSize: "12.5px",
                                          fontWeight: 500,
                                          color: "#374151",
                                        }}
                                        onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                        onBlur={e  => (e.target.style.borderBottomColor = "transparent")}
                                      />
                                    </td>

                                    {/* Unidad */}
                                    <td style={{ padding: "4px 6px", borderRight: "1px solid #F1F5F9", textAlign: "center" }}>
                                      <select
                                        value={p.unidad}
                                        onChange={e => updatePartida(cap.id, p.id, { unidad: e.target.value })}
                                        style={{
                                          ...cellInput,
                                          textAlign: "center",
                                          fontSize: "11.5px",
                                          color: "#64748B",
                                          cursor: "pointer",
                                          width: "auto",
                                        }}
                                      >
                                        {UNIDADES_MEDIDA.map(u => <option key={u} value={u}>{u}</option>)}
                                      </select>
                                    </td>

                                    {/* Cantidad */}
                                    <td style={{ padding: "4px 6px", borderRight: "1px solid #F1F5F9" }}>
                                      <input
                                        type="number"
                                        value={fmtNum(p.cantidad)}
                                        placeholder="0"
                                        onChange={e => updatePartida(cap.id, p.id, { cantidad: Number(e.target.value) })}
                                        style={{ ...cellInput, textAlign: "right" }}
                                        onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                        onBlur={e  => (e.target.style.borderBottomColor = "transparent")}
                                      />
                                    </td>

                                    {/* P. Unitario */}
                                    <td style={{ padding: "4px 6px", borderRight: "1px solid #F1F5F9" }}>
                                      <input
                                        type="number"
                                        value={fmtNum(p.precioUnitario)}
                                        placeholder="0"
                                        onChange={e => updatePartida(cap.id, p.id, { precioUnitario: Number(e.target.value) })}
                                        style={{ ...cellInput, textAlign: "right", color: "#475569" }}
                                        onFocus={e => (e.target.style.borderBottomColor = "#2D6BE4")}
                                        onBlur={e  => (e.target.style.borderBottomColor = "transparent")}
                                      />
                                    </td>

                                    {/* Total Neto — con flash */}
                                    <td style={{ padding: "4px 8px", borderRight: "1px solid #F1F5F9" }}>
                                      <TotalCell value={pCalc?.totalNeto ?? 0} flash={isFlash} />
                                    </td>

                                    {/* Eliminar */}
                                    <td style={{ padding: "4px 6px", textAlign: "center" }}>
                                      <button
                                        onClick={() => removePartida(cap.id, p.id)}
                                        className="transition-colors hover:text-red-500"
                                        style={{ color: "#94A3B8" }}
                                        title="Eliminar partida"
                                      >
                                        <Trash2 size={10} />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>

                          {/* Tfoot subtotal */}
                          {cap.partidas.length > 0 && (
                            <tfoot>
                              <tr style={{ background: "rgba(217,119,6,0.06)", borderTop: "2px solid #FDE68A" }}>
                                <td colSpan={6} style={{ padding: "5px 8px", fontSize: "10.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "#B45309" }}>
                                  Subtotal Cap. {cap.id} — {cap.nombre}
                                </td>
                                <td style={{ padding: "5px 8px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "12px", fontWeight: 900, color: "#D97706" }}>
                                    {fmt(capCalc.subtotal)}
                                  </span>
                                </td>
                                <td />
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>

                      {/* Footer de acciones */}
                      <div
                        className="flex items-center gap-5 px-4 py-2 border-t"
                        style={{ borderColor: "#F1F5F9", background: "#FAFBFC" }}
                      >
                        <button
                          onClick={() => addPartida(cap.id)}
                          className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-60"
                          style={{ color: "#D97706" }}
                        >
                          <Plus size={10} /> Nueva partida
                        </button>
                        <button
                          onClick={() => {
                            setPickerCapitulo(cap.id);
                            setOpenCapitulos(prev => { const n = new Set(prev); n.add(cap.id); return n; });
                          }}
                          className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-60"
                          style={{ color: "#2D6BE4" }}
                          title="Importar precio unitario calculado desde el Catálogo Maestro"
                        >
                          <BookOpen size={10} /> Desde Catálogo
                        </button>
                        <span className="flex-1" />
                        {cap.partidas.length > 0 && (
                          <span className="text-[10.5px] font-semibold" style={{ color: "#64748B" }}>
                            <Hash size={9} style={{ display: "inline", marginRight: 2 }} />
                            {cap.partidas.length} partida{cap.partidas.length > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* ════════════════════════════════════════════════════════════════════
            PASO 3 — Cierre financiero (parámetros + resultados juntos)
        ════════════════════════════════════════════════════════════════════ */}
        <SectionHeader
          step="3"
          title="Cierre financiero"
          hint="Edita los % directamente en cada línea — el total se recalcula al instante"
        />
        <div
          className="rounded-xl overflow-hidden border"
          style={{ borderColor: "#1E3A5F" }}
        >
          {/* Header oscuro */}
          <div
            className="flex items-center justify-between px-5 py-3"
            style={{ background: "#0F172A" }}
          >
            <div className="flex items-center gap-2">
              <TrendingUp size={14} style={{ color: "#D97706" }} />
              <span className="text-[11.5px] font-black uppercase tracking-widest" style={{ color: "#A8B5C8" }}>
                Cierre Financiero · NCh 1156
              </span>
            </div>
            <span className="text-[10.5px] font-bold" style={{ color: "#475569" }}>IVA 19% · D.L. 825</span>
          </div>

          {/* Tabla de cierre — los % se editan junto a la línea que afectan.
              La base de cálculo viene de la configuración económica versionada. */}
          <table className="w-full" style={{ background: "#1A2540" }}>
            <tbody>
              {(() => {
                const cfgBase = configEconomica ?? CONFIGURACION_ECONOMICA_DEFAULT;
                const baseTxt = (b: "CD" | "CD_GG" | "CD_GG_IMPREVISTOS") =>
                  b === "CD" ? "% s/CD" : b === "CD_GG" ? "% s/CD+GG" : "% s/CD+GG+Impr";
                return [
                  { label: "Costo Directo (CD)", val: resumen.costoDirecto, weight: 400, color: "#E2E8F0", separator: false, pctKey: null, base: "" },
                  { label: "Gastos Generales",   val: resumen.gg,           weight: 400, color: "#A8B5C8", separator: false, pctKey: "gastosGeneralesPct" as const, base: baseTxt("CD") },
                  { label: "Imprevistos",        val: resumen.impr,         weight: 400, color: "#A8B5C8", separator: false, pctKey: "imprevistosPct" as const, base: baseTxt(cfgBase.imprevistos.base) },
                  { label: "Utilidad",           val: resumen.util,         weight: 400, color: "#A8B5C8", separator: false, pctKey: "utilidadPct" as const, base: baseTxt(cfgBase.utilidad.base) },
                  { label: "Subtotal Neto",      val: resumen.subtotalNeto, weight: 700, color: "#E2E8F0", separator: true,  pctKey: null, base: "" },
                  { label: "IVA 19%",            val: resumen.iva,          weight: 400, color: "#FCA5A5", separator: false, pctKey: null, base: "" },
                ];
              })().map(({ label, val, weight, color, separator, pctKey, base }) => (
                <tr
                  key={label}
                  style={{ borderBottom: separator ? "2px solid #2D3A5A" : "1px solid #1E2D4A" }}
                >
                  <td style={{ padding: "5px 20px", fontSize: "12.5px", fontWeight: weight, color }}>
                    <span className="inline-flex items-center gap-2">
                      {label}
                      {pctKey && (
                        <>
                          <input
                            type="number"
                            step="0.5"
                            value={cierre[pctKey]}
                            onChange={e => setCierre(c => ({ ...c, [pctKey]: Number(e.target.value) }))}
                            className="text-right focus:outline-none"
                            style={{
                              width: "52px",
                              background: "#0F172A",
                              border: "1px solid #2D3A5A",
                              borderRadius: "5px",
                              padding: "2px 5px",
                              fontFamily: MONO,
                              fontSize: "11.5px",
                              fontWeight: 700,
                              color: "#FBBF24",
                            }}
                            onFocus={e => (e.target.style.borderColor = "#2D6BE4")}
                            onBlur={e  => (e.target.style.borderColor = "#2D3A5A")}
                          />
                          <span className="text-[10.5px]" style={{ color: "#475569" }}>{base}</span>
                        </>
                      )}
                    </span>
                  </td>
                  <td style={{ padding: "5px 20px", textAlign: "right", fontFamily: MONO, fontSize: "12.5px", fontWeight: weight, color }}>
                    {fmt(val)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Bottom line: TOTAL c/IVA */}
          <div
            className="flex items-center justify-between px-5 py-4"
            style={{ background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)" }}
          >
            <div>
              <p className="text-[10.5px] font-black uppercase tracking-widest mb-0.5" style={{ color: "#64748B" }}>
                TOTAL PRESUPUESTO
              </p>
              <p className="text-[10.5px] font-semibold" style={{ color: "#475569" }}>
                Incluye IVA · NCh 1156 · {new Date().getFullYear()}
              </p>
            </div>
            <div className="text-right">
              <p
                className="font-black leading-none"
                style={{
                  fontFamily: MONO,
                  fontSize: "clamp(18px, 2.5vw, 26px)",
                  color: "#16A34A",
                  letterSpacing: "-0.01em",
                  textShadow: "0 0 20px rgba(22,163,74,0.25)",
                }}
              >
                {fmt(resumen.total)}
              </p>
              {resumen.costoDirecto > 0 && (
                <p className="text-[10.5px] mt-1" style={{ color: "#475569", fontFamily: MONO }}>
                  CD: {fmt(resumen.costoDirecto)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Nota normativa */}
        <div
          className="rounded-xl px-4 py-3 border"
          style={{ background: "#fff", borderColor: "#E2E8F0" }}
        >
          <p className="text-[9.5px] uppercase tracking-widest leading-relaxed" style={{ color: "#94A3B8" }}>
            NCh 1156 · NCh 353 · IVA 19% (D.L. 825) — Catálogo: precios referenciales Edificio Ñuñoa 2024. Actualizar semestralmente con INCOP.
          </p>
        </div>

      </div>

      {/* Picker del catálogo */}
      {pickerCapitulo !== null && (
        <CatalogoPicker
          mode="partida"
          capituloActivo={pickerCapitulo}
          onSelectPartida={(partida) => {
            startTransition(() =>
              setCapitulos((prev) =>
                prev.map((c) =>
                  c.id === pickerCapitulo
                    ? { ...c, partidas: [...c.partidas, partida] }
                    : c
                )
              )
            );
          }}
          onClose={() => setPickerCapitulo(null)}
        />
      )}
    </div>
  );
}
