"use client";
import { toast } from "sonner";
import Link from "next/link";

/**
 * ANÁLISIS TÉRMICO — Unified Master Page
 * Tab 1: Cálculo NCh 853  — MemoriaTermica component (Zustand, resistencias en serie)
 * Tab 2: Memoria MINVU    — Editor de Memoria Técnica + PDF (jsPDF)
 * Normativa: NCh 853 / OGUC Art. 4.1.10 / Res. Exenta MINVU N°1636
 */

import React, { useState, useMemo, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import {
  Thermometer,
  ChevronLeft,
  Activity,
  FileDown,
  MapPin,
  Navigation,
  BookOpen,
  Calculator,
  Plus,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { exportMemoriaPDF } from "@/lib/pdf/memoriaTemplate";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";
import MemoriaTermica from "@/components/engineering/thermal/MemoriaTermica";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useProGate } from "@/hooks/useProGate";
import { useThermalStore } from "@/hooks/useThermalStore";
import type {
  ElementoTermico,
  ZonaTermicaLetra,
  ThermalNetworkResult,
} from "@/lib/domain/thermal/types";
import {
  calcularCEV,
  labelTipologia,
  getRangosCEV,
  CIUDADES_POR_ZONA,
  DEMANDA_REFERENCIA_KWH_M2,
} from "@/lib/engines/cev";
import type {
  InputCEV,
  TipologiaVivienda,
  OrientacionPrincipal,
  ElementoCEV,
} from "@/lib/engines/cev";
import type { ZonaClimatica } from "@/lib/engines/thermal";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ThermalPersistedState {
  comuna: string;
  zonaTermica: ZonaTermicaLetra;
  isPDA: boolean;
  elementos: ElementoTermico[];
  resultado: ThermalNetworkResult | null;
}
const THERMAL_DEFAULT: ThermalPersistedState = {
  comuna: "Santiago",
  zonaTermica: "D",
  isPDA: false,
  elementos: [],
  resultado: null,
};

interface TermMetadatos {
  codigoDocumento: string;
  revision: string;
  fechaEmision: string;
  calculista: string;
  rutCalculista: string;
  registroSEREMI: string;
  receptorITO: string;
}
interface TermProyecto {
  nombre: string;
  mandante: string;
  direccionCalle: string;
  comuna: string;
  region: string;
  zonaOGUC: string;
  latitud: string;
  longitud: string;
}
interface TermCapitulo {
  id: string;
  orden: number;
  titulo: string;
  contenido: string;
}
interface TermComputo {
  id: string;
  item: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitarioCLP: number;
}
interface MemoriaTermicaDocState {
  metadatos: TermMetadatos;
  proyecto: TermProyecto;
  capitulos: TermCapitulo[];
  computos: TermComputo[];
}

const TERM_DOC_DEFAULT: MemoriaTermicaDocState = {
  metadatos: {
    codigoDocumento: "2140-C-TER-INF-001",
    revision: "Rev. A",
    fechaEmision: new Date().toISOString().split("T")[0],
    calculista: "Nombre Profesional Arquitecto / Ing. Civil",
    rutCalculista: "",
    registroSEREMI: "N° 12345 SEREMI MINVU",
    receptorITO: "Nombre Inspector (ITO)",
  },
  proyecto: {
    nombre: "PROYECTO HABITACIONAL",
    mandante: "MANDANTE S.A.",
    direccionCalle: "Av. Principal 1234",
    comuna: "Santiago",
    region: "Metropolitana",
    zonaOGUC: "Zona 3",
    latitud: "-33.4569",
    longitud: "-70.6483",
  },
  capitulos: [
    {
      id: "tc1",
      orden: 1,
      titulo: "OBJETIVOS Y ALCANCES",
      contenido:
        "La presente Memoria Explicativa Térmica tiene por objetivo definir y justificar los criterios técnicos y normativos en el diseño del acondicionamiento térmico de la envolvente. Comprende muros perimetrales, techumbre, pisos ventilados y carpintería vidriada, verificando cumplimiento de Transmitancia Térmica máxima (U_max) exigida por normativa.",
    },
    {
      id: "tc2",
      orden: 2,
      titulo: "NORMATIVA APLICABLE",
      contenido:
        "NCh 853 Of.2007 (Acondicionamiento Térmico — Envolvente Térmica de Edificios). OGUC Art. 4.1.10. Resolución Exenta N°1636 MINVU — Exigencias de Eficiencia Energética para Viviendas. Plan de Descontaminación Atmosférica (PDA) cuando corresponde.",
    },
    {
      id: "tc3",
      orden: 3,
      titulo: "METODOLOGÍA DE CÁLCULO",
      contenido:
        "Cálculo de Transmitancia Térmica (U) por resistencias en serie: U = 1 / (Rsi + ΣR_capas + Rse), donde R_capa = e / λ. Resistencias superficiales según NCh 853 Tabla. Ventanas: método Upvm para verificar porcentaje máximo de superficie vidriada.",
    },
    {
      id: "tc4",
      orden: 4,
      titulo: "SOLUCIONES CONSTRUCTIVAS",
      contenido:
        "Muros de albañilería con aislación exterior EPS. Techumbre con lana mineral bajo cubierta. Marcos PVC con rotura de puente térmico y DVH (4/12/4). Uv ≤ 2.0 W/m²K.",
    },
  ],
  computos: [
    {
      id: "tcm1",
      item: "1.1",
      descripcion: "Aislación EPS 50mm en Muros Exteriores",
      unidad: "m²",
      cantidad: 120,
      precioUnitarioCLP: 8500,
    },
    {
      id: "tcm2",
      item: "1.2",
      descripcion: "Aislación Lana Mineral 80mm en Techumbre",
      unidad: "m²",
      cantidad: 75,
      precioUnitarioCLP: 12000,
    },
    {
      id: "tcm3",
      item: "2.1",
      descripcion: "Ventana DVH 4/12/4 c/ Marco PVC",
      unidad: "m²",
      cantidad: 18,
      precioUnitarioCLP: 95000,
    },
    {
      id: "tcm4",
      item: "2.2",
      descripcion: "Sello perimetral y puentes térmicos (Espuma PU)",
      unidad: "Gl",
      cantidad: 1,
      precioUnitarioCLP: 45000,
    },
  ],
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function TermicoPage() {
  const { proyectoId, proyecto } = useProyectoActivo();
  const params = useParams();
  const projectIdParam = (params?.id as string) ?? proyectoId ?? "global";
  const { requirePro } = useProGate();

  const [termicoTab, setTermicoTab] = useState<"calculo" | "cev" | "memoria">(
    "calculo",
  );

  // ── CEV state ──────────────────────────────────────────────────────────────
  const [cevZona, setCevZona] = useState<ZonaClimatica>("D");
  const [cevTipologia, setCevTipologia] =
    useState<TipologiaVivienda>("dpto_medio");
  const [cevOrientacion, setCevOrientacion] =
    useState<OrientacionPrincipal>("N");
  const [cevSuperficie, setCevSuperficie] = useState(80);
  const [cevElementos, setCevElementos] = useState<ElementoCEV[]>([
    { tipo: "muro", area: 80, U: 0.6, descripcion: "Muro exterior principal" },
    { tipo: "techo", area: 60, U: 0.38, descripcion: "Cubierta / entretecho" },
    {
      tipo: "pisoVentilado",
      area: 60,
      U: 0.6,
      descripcion: "Piso en contacto exterior",
    },
    { tipo: "ventana", area: 12, U: 3.0, descripcion: "Ventanas doble vidrio" },
  ]);
  const [isExporting, setIsExporting] = useState(false);

  // ── Thermal calculation state (old TermicoPage logic) ──────────────────────
  const { estado, setEstado, cargando } =
    useEstadoHerramienta<ThermalPersistedState>(
      projectIdParam,
      "termico",
      THERMAL_DEFAULT,
    );
  const inicializado = useRef(false);
  useEffect(() => {
    if (cargando || inicializado.current) return;
    inicializado.current = true;
    const { elementos, comuna, zonaTermica, isPDA } = estado;
    if (elementos && elementos.length > 0) {
      useThermalStore.setState({
        elementos,
        comuna,
        zonaTermica,
        isPDA,
        resultado: null,
      });
    }
  }, [cargando, estado]);
  useEffect(() => {
    const unsub = useThermalStore.subscribe((state) => {
      if (!inicializado.current) return;
      setEstado({
        comuna: state.comuna,
        zonaTermica: state.zonaTermica,
        isPDA: state.isPDA,
        elementos: state.elementos,
        resultado: state.resultado,
      });
    });
    return unsub;
  }, [setEstado]);

  // ── Memoria document state ──────────────────────────────────────────────────
  const { estado: termDoc, setEstado: setTermDoc } =
    useEstadoHerramienta<MemoriaTermicaDocState>(
      projectIdParam,
      "memoria-termico",
      TERM_DOC_DEFAULT,
    );

  const termIndexado = useMemo(
    () => [...termDoc.capitulos].sort((a, b) => a.orden - b.orden),
    [termDoc.capitulos],
  );
  const termCalcFin = useMemo(() => {
    const subtotal = termDoc.computos.reduce(
      (acc, c) => acc + c.cantidad * c.precioUnitarioCLP,
      0,
    );
    const iva = subtotal * 0.19;
    return { subtotal, iva, total: subtotal + iva };
  }, [termDoc.computos]);
  const googleMapsUrl = `https://maps.google.com/?q=${termDoc.proyecto.latitud},${termDoc.proyecto.longitud}`;

  const updateTermMeta = (field: keyof TermMetadatos, val: string) =>
    setTermDoc((s) => ({ ...s, metadatos: { ...s.metadatos, [field]: val } }));
  const updateTermProy = (field: keyof TermProyecto, val: string) =>
    setTermDoc((s) => ({ ...s, proyecto: { ...s.proyecto, [field]: val } }));
  const updateTermCap = (
    id: string,
    field: keyof TermCapitulo,
    val: string | number,
  ) =>
    setTermDoc((s) => ({
      ...s,
      capitulos: s.capitulos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c,
      ),
    }));
  const addTermCap = () => {
    const max = termDoc.capitulos.reduce((m, c) => Math.max(m, c.orden), 0);
    setTermDoc((s) => ({
      ...s,
      capitulos: [
        ...s.capitulos,
        {
          id: `tc_${Date.now()}`,
          orden: max + 1,
          titulo: "NUEVO CAPÍTULO",
          contenido: "",
        },
      ],
    }));
  };
  const delTermCap = (id: string) =>
    setTermDoc((s) => ({
      ...s,
      capitulos: s.capitulos.filter((c) => c.id !== id),
    }));
  const updateTermComp = (
    id: string,
    field: keyof TermComputo,
    val: string | number,
  ) =>
    setTermDoc((s) => ({
      ...s,
      computos: s.computos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c,
      ),
    }));
  const addTermComp = () =>
    setTermDoc((s) => ({
      ...s,
      computos: [
        ...s.computos,
        {
          id: `tc_${Date.now()}`,
          item: `${s.computos.length + 1}.1`,
          descripcion: "Nueva partida",
          unidad: "Gl",
          cantidad: 1,
          precioUnitarioCLP: 0,
        },
      ],
    }));
  const delTermComp = (id: string) =>
    setTermDoc((s) => ({
      ...s,
      computos: s.computos.filter((c) => c.id !== id),
    }));

  const generatePDF = async () => {
    setIsExporting(true);
    try {
      const thermalState = useThermalStore.getState();
      await exportMemoriaPDF({
        tituloDocumento: "MEMORIA EXPLICATIVA TÉRMICA",
        normativa: "NCh 853 / OGUC Art. 4.1.10",
        especialidadBadge: "ACONDICIONAMIENTO TÉRMICO",
        color: [220, 38, 38],
        codigoDocumento: termDoc.metadatos.codigoDocumento,
        revision: termDoc.metadatos.revision,
        fechaEmision: termDoc.metadatos.fechaEmision,
        calculista: termDoc.metadatos.calculista,
        rutCalculista: termDoc.metadatos.rutCalculista,
        registroSEREMI: termDoc.metadatos.registroSEREMI,
        receptorITO: termDoc.metadatos.receptorITO,
        nombreProyecto: termDoc.proyecto.nombre,
        mandante: termDoc.proyecto.mandante,
        direccion: `${termDoc.proyecto.direccionCalle}, ${termDoc.proyecto.comuna}, ${termDoc.proyecto.region}`,
        datosExtra: [
          { label: "Zona Térmica OGUC", value: termDoc.proyecto.zonaOGUC },
        ],
        kpis: [
          {
            label: "Zona OGUC",
            value: termDoc.proyecto.zonaOGUC,
            sub: "Reglamento MINVU",
          },
          {
            label: "Zona Térmica NCh 853",
            value: thermalState.zonaTermica ?? estado.zonaTermica,
            sub: "A – F según latitud",
          },
          {
            label: "PDA Aplica",
            value: thermalState.isPDA ? "SÍ" : "NO",
            sub: "Plan descontaminación",
          },
          {
            label: "Elementos",
            value: `${thermalState.elementos?.length ?? 0}`,
            sub: "Capas definidas",
          },
        ],
        capitulos: termIndexado.map((c) => ({
          orden: c.orden,
          titulo: c.titulo,
          contenido: c.contenido,
        })),
        computos: termDoc.computos,
        filename: `Memoria_Termica_NCh853_${termDoc.metadatos.codigoDocumento}.pdf`,
      });
    } catch (e) {
      console.error(e);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setIsExporting(false);
    }
  };

  if (cargando) {
    return (
      <div
        className="flex items-center justify-center h-[calc(100vh-4rem)]"
        style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-6 h-6 rounded-full border-2 animate-spin"
            style={{
              borderColor: "var(--border-default)",
              borderTopColor: "var(--primary)",
            }}
          />
          <span>Cargando análisis térmico…</span>
        </div>
      </div>
    );
  }

  const inpCls =
    "w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none transition-colors";
  const inpSty = {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-primary)",
  };

  return (
    <EngineeringPageShell
      proyectoId={projectIdParam}
      titulo="Análisis Térmico"
      normativa="NCh 853 · OGUC"
      icon={Thermometer}
      accent="#DC2626"
      nombreProyecto={proyecto?.nombre}
      tabs={[
        { id: "calculo", label: "🧱 Cálculo NCh 853" },
        { id: "cev", label: "🏷️ CEV MINVU" },
        { id: "memoria", label: "📄 Memoria MINVU" },
      ]}
      activeTab={termicoTab}
      onTabChange={(id) => setTermicoTab(id as typeof termicoTab)}
      actions={
        <div
          className="px-3 py-1.5 rounded-lg flex items-center gap-2 border text-[9px] font-black uppercase tracking-widest"
          style={{
            background: "rgba(220,38,38,0.08)",
            borderColor: "rgba(220,38,38,0.2)",
            color: "#DC2626",
          }}
        >
          <CheckCircle2 size={12} className="animate-pulse" /> Auto-guardado
        </div>
      }
    >
      {/* ══ CONTENT ═══════════════════════════════════════════════════════════ */}
      <AnimatePresence mode="wait">
        {termicoTab === "calculo" && (
          <motion.div
            key="term-calculo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {/* ── AVISO NORMATIVO — U-ventana / vidriado DS N°15 ──────────────── */}
            <div
              className="mx-4 md:mx-6 mt-4 rounded-xl border px-4 py-3 flex items-start gap-3"
              style={{
                background: "#FFFBEB",
                borderColor: "#FCD34D",
                borderLeft: "3px solid #F59E0B",
              }}
            >
              <span style={{ fontSize: 16, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>⚠️</span>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider" style={{ color: "#92400E", marginBottom: 3 }}>
                  Nota técnica — Validar con profesional antes de uso en obra
                </p>
                <p className="text-[11px]" style={{ color: "#78350F", lineHeight: 1.55 }}>
                  Las exigencias de <strong>U máxima de ventana</strong> y <strong>% de superficie vidriada</strong> por orientación
                  aún corresponden a la aproximación de la Res.&nbsp;Exenta&nbsp;MINVU&nbsp;N°1636/2019 (derogada).
                  El DS&nbsp;N°15/2024 (vigente desde 28-nov-2025) reemplazó esos valores por una matriz de 12 columnas
                  de U por zona, orientación y % vidriado que no ha sido ingresada en esta versión.
                  Los valores de RT de muro, techo y piso sí han sido verificados contra DS&nbsp;N°15/2024.
                  <strong> Validar los resultados de vidriado con el Arquitecto o calculista MINVU antes de visación.</strong>
                </p>
              </div>
            </div>
            <MemoriaTermica />
          </motion.div>

        )}

        {termicoTab === "memoria" && (
          <motion.div
            key="term-memoria"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
              {/* EDITOR */}
              <div
                className="lg:col-span-5 border-r p-6 md:p-8 overflow-y-auto"
                style={{
                  borderColor: "var(--border-default)",
                  background: "var(--bg-surface)",
                  maxHeight: "calc(100vh - 112px)",
                }}
              >
                <div className="mb-8">
                  <h2
                    className="text-xl font-black uppercase tracking-tight flex items-center gap-3"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <Thermometer size={20} style={{ color: "#DC2626" }} />{" "}
                    Editor Memoria Térmica
                  </h2>
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest mt-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    NCh 853 / OGUC Art. 4.1.10 / MINVU
                  </p>
                </div>
                <div className="space-y-8">
                  {/* Metadatos */}
                  <section className="space-y-4">
                    <h3
                      className="text-xs font-black uppercase tracking-widest border-b pb-2"
                      style={{
                        color: "#DC2626",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      1. Metadatos del Documento
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      {(
                        [
                          {
                            field: "codigoDocumento" as keyof TermMetadatos,
                            label: "Código Interno",
                          },
                          {
                            field: "revision" as keyof TermMetadatos,
                            label: "Revisión",
                          },
                        ] as const
                      ).map(({ field, label }) => (
                        <div key={field} className="space-y-1.5">
                          <label
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {label}
                          </label>
                          <input
                            type="text"
                            value={termDoc.metadatos[field]}
                            onChange={(e) =>
                              updateTermMeta(field, e.target.value)
                            }
                            className={inpCls}
                            style={inpSty}
                          />
                        </div>
                      ))}
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Fecha de Emisión
                        </label>
                        <input
                          type="date"
                          value={termDoc.metadatos.fechaEmision}
                          onChange={(e) =>
                            updateTermMeta("fechaEmision", e.target.value)
                          }
                          className={inpCls}
                          style={inpSty}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Registro SEREMI
                        </label>
                        <input
                          type="text"
                          value={termDoc.metadatos.registroSEREMI}
                          onChange={(e) =>
                            updateTermMeta("registroSEREMI", e.target.value)
                          }
                          className={inpCls}
                          style={inpSty}
                        />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Calculista / Profesional Responsable
                        </label>
                        <input
                          type="text"
                          value={termDoc.metadatos.calculista}
                          onChange={(e) =>
                            updateTermMeta("calculista", e.target.value)
                          }
                          className={inpCls}
                          style={inpSty}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          RUT Calculista
                        </label>
                        <input
                          type="text"
                          value={termDoc.metadatos.rutCalculista}
                          onChange={(e) =>
                            updateTermMeta("rutCalculista", e.target.value)
                          }
                          className={inpCls}
                          style={inpSty}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Inspector / ITO
                        </label>
                        <input
                          type="text"
                          value={termDoc.metadatos.receptorITO}
                          onChange={(e) =>
                            updateTermMeta("receptorITO", e.target.value)
                          }
                          className={inpCls}
                          style={inpSty}
                        />
                      </div>
                    </div>
                  </section>

                  {/* Proyecto */}
                  <section className="space-y-4">
                    <h3
                      className="text-xs font-black uppercase tracking-widest border-b pb-2 flex items-center gap-2"
                      style={{
                        color: "#DC2626",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <MapPin size={14} /> 2. Proyecto y Zona Térmica
                    </h3>
                    <div className="space-y-3">
                      {(
                        [
                          {
                            field: "nombre" as keyof TermProyecto,
                            label: "Nombre del Proyecto",
                          },
                          {
                            field: "mandante" as keyof TermProyecto,
                            label: "Mandante / Propietario",
                          },
                          {
                            field: "direccionCalle" as keyof TermProyecto,
                            label: "Dirección",
                          },
                          {
                            field: "zonaOGUC" as keyof TermProyecto,
                            label: "Zona Térmica OGUC (ej: Zona 3)",
                          },
                        ] as const
                      ).map(({ field, label }) => (
                        <div key={field} className="space-y-1.5">
                          <label
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {label}
                          </label>
                          <input
                            type="text"
                            value={termDoc.proyecto[field]}
                            onChange={(e) =>
                              updateTermProy(field, e.target.value)
                            }
                            className={inpCls}
                            style={inpSty}
                          />
                        </div>
                      ))}
                      <div className="grid grid-cols-2 gap-4">
                        {(["latitud", "longitud"] as const).map((f) => (
                          <div key={f} className="space-y-1.5">
                            <label
                              className="text-[9px] font-black uppercase tracking-widest"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {f.charAt(0).toUpperCase() + f.slice(1)}
                            </label>
                            <input
                              type="text"
                              value={termDoc.proyecto[f]}
                              onChange={(e) =>
                                updateTermProy(f, e.target.value)
                              }
                              className={inpCls}
                              style={inpSty}
                            />
                          </div>
                        ))}
                      </div>
                      <div
                        className="p-4 rounded-xl border"
                        style={{
                          background: "var(--bg-elevated)",
                          borderColor: "var(--border-default)",
                        }}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Navigation
                            size={12}
                            className="animate-pulse text-green-400"
                          />
                          <span className="text-[9px] font-black text-green-400 uppercase tracking-widest">
                            GPS Vinculado
                          </span>
                        </div>
                        <a
                          href={googleMapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] font-mono text-blue-400 hover:text-blue-300 underline break-all"
                        >
                          {googleMapsUrl}
                        </a>
                      </div>
                    </div>
                  </section>

                  {/* Capítulos */}
                  <section className="space-y-4">
                    <div
                      className="flex items-center justify-between border-b pb-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <h3
                        className="text-xs font-black uppercase tracking-widest flex items-center gap-2"
                        style={{ color: "#DC2626" }}
                      >
                        <BookOpen size={14} /> 3. Capítulos
                      </h3>
                      <button
                        onClick={addTermCap}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
                        style={{ background: "#DC2626", color: "#fff" }}
                      >
                        <Plus size={11} /> Capítulo
                      </button>
                    </div>
                    <div className="space-y-4">
                      {termIndexado.map((cap, idx) => (
                        <div
                          key={cap.id}
                          className="space-y-2 p-4 rounded-xl border"
                          style={{
                            background: "var(--bg-elevated)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className="text-[10px] font-black uppercase"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Capítulo {idx + 1}
                            </span>
                            <button
                              onClick={() => delTermCap(cap.id)}
                              className="p-1"
                              style={{ color: "var(--text-muted)" }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.color = "#ef4444")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.color =
                                  "var(--text-muted)")
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={cap.titulo}
                            onChange={(e) =>
                              updateTermCap(cap.id, "titulo", e.target.value)
                            }
                            className={inpCls}
                            style={{
                              ...inpSty,
                              background: "var(--bg-surface)",
                            }}
                          />
                          <textarea
                            value={cap.contenido}
                            onChange={(e) =>
                              updateTermCap(cap.id, "contenido", e.target.value)
                            }
                            rows={4}
                            className="w-full rounded-lg px-3 py-2 text-xs outline-none leading-relaxed"
                            style={{
                              ...inpSty,
                              background: "var(--bg-surface)",
                              color: "var(--text-secondary)",
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Cómputos */}
                  <section className="space-y-4">
                    <div
                      className="flex items-center justify-between border-b pb-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <h3
                        className="text-xs font-black uppercase tracking-widest flex items-center gap-2"
                        style={{ color: "#DC2626" }}
                      >
                        <Calculator size={14} /> 4. Cómputos Métricos
                      </h3>
                      <button
                        onClick={addTermComp}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
                        style={{ background: "#DC2626", color: "#fff" }}
                      >
                        <Plus size={11} /> Partida
                      </button>
                    </div>
                    <div className="space-y-3">
                      {termDoc.computos.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl border space-y-2"
                          style={{
                            background: "var(--bg-elevated)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={c.item}
                              onChange={(e) =>
                                updateTermComp(c.id, "item", e.target.value)
                              }
                              placeholder="Ítem"
                              className="w-16 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                ...inpSty,
                                background: "var(--bg-surface)",
                              }}
                            />
                            <input
                              type="text"
                              value={c.descripcion}
                              onChange={(e) =>
                                updateTermComp(
                                  c.id,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              placeholder="Descripción"
                              className="flex-1 rounded px-2 py-1.5 text-xs font-bold outline-none"
                              style={{
                                ...inpSty,
                                background: "var(--bg-surface)",
                              }}
                            />
                            <button
                              onClick={() => delTermComp(c.id)}
                              className="p-1"
                              style={{ color: "var(--text-muted)" }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.color = "#ef4444")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.color =
                                  "var(--text-muted)")
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              ["unidad", "text", "Unidad"],
                              ["cantidad", "number", "Cant."],
                              ["precioUnitarioCLP", "number", "P. Unit. $"],
                            ].map(([key, type, ph]) => (
                              <input
                                key={key}
                                type={type}
                                value={
                                  (
                                    c as unknown as Record<
                                      string,
                                      string | number
                                    >
                                  )[key]
                                }
                                onChange={(e) =>
                                  updateTermComp(
                                    c.id,
                                    key as keyof TermComputo,
                                    type === "number"
                                      ? Number(e.target.value)
                                      : e.target.value,
                                  )
                                }
                                placeholder={ph}
                                className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                                style={{
                                  ...inpSty,
                                  background: "var(--bg-surface)",
                                }}
                              />
                            ))}
                          </div>
                          <p
                            className="text-[10px] font-bold font-mono text-right"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Total: $
                            {(c.cantidad * c.precioUnitarioCLP).toLocaleString(
                              "es-CL",
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <button
                    onClick={() => requirePro(generatePDF, "pdfExport")}
                    disabled={isExporting}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                    style={{
                      background: isExporting
                        ? "var(--bg-elevated)"
                        : "#DC2626",
                      color: isExporting ? "var(--text-muted)" : "#fff",
                    }}
                  >
                    {isExporting ? (
                      <Activity className="animate-spin" size={14} />
                    ) : (
                      <FileDown size={14} />
                    )}
                    {isExporting ? "Compilando..." : "Exportar PDF NCh 853"}
                  </button>
                </div>
              </div>

              {/* PREVIEW */}
              <div
                className="lg:col-span-7 p-6 md:p-10 overflow-y-auto"
                style={{
                  background: "var(--bg-base)",
                  maxHeight: "calc(100vh - 112px)",
                }}
              >
                <div
                  className="max-w-3xl mx-auto shadow-2xl rounded-sm border min-h-[1056px] p-10 md:p-14"
                  style={{
                    background: "white",
                    borderColor: "#e2e8f0",
                    color: "#111",
                  }}
                >
                  <div className="flex items-start justify-between border-b-2 border-red-500 pb-4 mb-10">
                    <div className="space-y-1 font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                      <p>CÓDIGO: {termDoc.metadatos.codigoDocumento}</p>
                      <p>REV: {termDoc.metadatos.revision}</p>
                    </div>
                    <div className="text-center">
                      <h1 className="text-sm font-black text-[var(--text-primary)] uppercase tracking-widest">
                        MEMORIA EXPLICATIVA TÉRMICA
                      </h1>
                      <p className="text-[9px] font-bold text-red-500 uppercase tracking-widest mt-1">
                        NCh 853 / OGUC Art. 4.1.10 / MINVU
                      </p>
                    </div>
                    <div className="space-y-1 font-mono text-[10px] font-bold text-[var(--text-secondary)] text-right">
                      <p>FECHA: {termDoc.metadatos.fechaEmision}</p>
                      <p>PÁGINA: 1 / N</p>
                    </div>
                  </div>
                  <div className="space-y-10">
                    <section>
                      <h2 className="text-xs font-black text-[var(--text-primary)] uppercase bg-red-50 border-l-4 border-red-500 p-2 mb-4">
                        A. ANTECEDENTES
                      </h2>
                      <div className="font-mono text-xs text-[var(--text-primary)] space-y-2 pl-2">
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Obra:
                          </span>{" "}
                          {termDoc.proyecto.nombre}
                        </p>
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Mandante:
                          </span>{" "}
                          {termDoc.proyecto.mandante}
                        </p>
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Dirección:
                          </span>{" "}
                          {termDoc.proyecto.direccionCalle},{" "}
                          {termDoc.proyecto.comuna}, {termDoc.proyecto.region}
                        </p>
                        <p className="font-bold text-red-600">
                          Zona Térmica OGUC: {termDoc.proyecto.zonaOGUC}
                        </p>
                        <p>
                          GPS: Lat {termDoc.proyecto.latitud}, Lng{" "}
                          {termDoc.proyecto.longitud}
                        </p>
                      </div>
                    </section>
                    <section>
                      <h2 className="text-xs font-black text-[var(--text-primary)] uppercase bg-red-50 border-l-4 border-red-500 p-2 mb-4">
                        B. ÍNDICE
                      </h2>
                      <div className="font-mono text-xs text-[var(--text-primary)] space-y-2 pl-2">
                        {termIndexado.map((cap) => (
                          <p key={"ti_" + cap.id}>
                            {cap.orden}. {cap.titulo}
                          </p>
                        ))}
                      </div>
                    </section>
                    <div className="space-y-8">
                      {termIndexado.map((cap) => (
                        <section key={"tc_" + cap.id} className="space-y-3">
                          <h3 className="text-xs font-bold text-[var(--text-primary)]">
                            {cap.orden}. {cap.titulo}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed text-justify">
                            {cap.contenido}
                          </p>
                        </section>
                      ))}
                    </div>
                    <section className="pt-6 border-t border-[var(--border-default)]">
                      <h2 className="text-xs font-black text-[var(--text-primary)] uppercase bg-red-50 border-l-4 border-red-500 p-2 mb-4">
                        D. CÓMPUTOS MÉTRICOS
                      </h2>
                      <table className="w-full text-left border-collapse font-mono text-[10px]">
                        <thead>
                          <tr className="border-b-2 border-[var(--border-default)] text-[var(--text-primary)]">
                            <th className="py-2 pr-2">Ítem</th>
                            <th className="py-2 px-2">Descripción</th>
                            <th className="py-2 px-2 text-center">Ud</th>
                            <th className="py-2 px-2 text-right">Cant.</th>
                            <th className="py-2 px-2 text-right">P.Unit</th>
                            <th className="py-2 pl-2 text-right font-black">
                              Total ($)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-primary)]">
                          {termDoc.computos.map((c) => (
                            <tr key={c.id}>
                              <td className="py-3 pr-2 font-bold">{c.item}</td>
                              <td className="py-3 px-2">{c.descripcion}</td>
                              <td className="py-3 px-2 text-center">
                                {c.unidad}
                              </td>
                              <td className="py-3 px-2 text-right">
                                {c.cantidad}
                              </td>
                              <td className="py-3 px-2 text-right tabular-nums">
                                {c.precioUnitarioCLP.toLocaleString("es-CL")}
                              </td>
                              <td className="py-3 pl-2 text-right font-black text-[var(--text-primary)] tabular-nums">
                                {(
                                  c.cantidad * c.precioUnitarioCLP
                                ).toLocaleString("es-CL")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex justify-end pt-4">
                        <div className="w-56 space-y-1 font-mono text-xs">
                          <div className="flex justify-between text-[var(--text-secondary)]">
                            <span>Subtotal:</span>
                            <span>
                              ${termCalcFin.subtotal.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div className="flex justify-between text-[var(--text-secondary)]">
                            <span>IVA (19%):</span>
                            <span>
                              ${termCalcFin.iva.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div className="flex justify-between font-black border-t pt-2 text-red-600">
                            <span>TOTAL:</span>
                            <span>
                              ${termCalcFin.total.toLocaleString("es-CL")}
                            </span>
                          </div>
                        </div>
                      </div>
                    </section>
                    <section className="pt-20 pb-10 grid grid-cols-2 gap-10">
                      <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[var(--text-primary)]">
                          {termDoc.metadatos.calculista.toUpperCase()}
                        </p>
                        <p>RUT: {termDoc.metadatos.rutCalculista}</p>
                        <p>{termDoc.metadatos.registroSEREMI}</p>
                        <p className="font-black text-[var(--text-primary)] pt-2 uppercase">
                          Profesional Responsable
                        </p>
                      </div>
                      <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[var(--text-primary)]">
                          {termDoc.metadatos.receptorITO.toUpperCase()}
                        </p>
                        <p className="font-black text-[var(--text-primary)] pt-2 uppercase mt-6">
                          V°B° ITO
                        </p>
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
        {/* ══ TAB CEV MINVU ══════════════════════════════════════════════════ */}
        {termicoTab === "cev" && (
          <motion.div
            key="term-cev"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="px-4 md:px-6 pt-4 pb-8 space-y-4">
              {/* ── Header ───────────────────────────────────────────────── */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-sm font-black"
                    style={{ color: "#DC2626" }}
                  >
                    🏷️ Calificación Energética de Viviendas (CEV)
                  </span>
                  <span
                    className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                    style={{
                      background: "rgba(220,38,38,0.1)",
                      color: "#DC2626",
                    }}
                  >
                    MINVU · Res. N°1636
                  </span>
                </div>
                <p
                  className="text-[11px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Califica la eficiencia energética de la vivienda en escala A++
                  (óptimo) a G (pésimo). Obligatorio en permisos de edificación
                  de vivienda desde 2027. Método simplificado grados-día NCh 853
                  / OGUC Art. 4.1.10.
                </p>
              </div>

              {/* ── Inputs ───────────────────────────────────────────────── */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Zona térmica */}
                <div
                  className="rounded-xl p-4"
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                  }}
                >
                  <div
                    className="text-[10px] font-black uppercase tracking-widest mb-2"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Zona Térmica (NCh 853)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        "A",
                        "B",
                        "C",
                        "D",
                        "E",
                        "F",
                        "G",
                        "H",
                        "I",
                      ] as ZonaClimatica[]
                    ).map((z) => (
                      <button
                        key={z}
                        onClick={() => setCevZona(z)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-black transition-all"
                        style={{
                          background:
                            cevZona === z ? "#DC2626" : "var(--bg-elevated)",
                          color:
                            cevZona === z ? "#fff" : "var(--text-secondary)",
                          border: `1px solid ${cevZona === z ? "#DC2626" : "var(--border-default)"}`,
                        }}
                      >
                        {z}
                      </button>
                    ))}
                  </div>
                  <p
                    className="text-[10px] mt-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Zona {cevZona}: {CIUDADES_POR_ZONA[cevZona]} — Ref:{" "}
                    {DEMANDA_REFERENCIA_KWH_M2[cevZona]} kWh/m²·año
                  </p>
                </div>

                {/* Tipología y superficie */}
                <div
                  className="rounded-xl p-4 space-y-3"
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                  }}
                >
                  <div>
                    <div
                      className="text-[10px] font-black uppercase tracking-widest mb-2"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Tipología de vivienda
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          "casa_1piso",
                          "casa_2piso",
                          "dpto_bajo",
                          "dpto_medio",
                          "dpto_alto",
                        ] as TipologiaVivienda[]
                      ).map((t) => (
                        <button
                          key={t}
                          onClick={() => setCevTipologia(t)}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-black transition-all"
                          style={{
                            background:
                              cevTipologia === t
                                ? "#DC2626"
                                : "var(--bg-elevated)",
                            color:
                              cevTipologia === t
                                ? "#fff"
                                : "var(--text-secondary)",
                            border: `1px solid ${cevTipologia === t ? "#DC2626" : "var(--border-default)"}`,
                          }}
                        >
                          {labelTipologia(t)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <div
                        className="text-[10px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Superficie útil (m²)
                      </div>
                      <input
                        type="number"
                        min={10}
                        max={500}
                        value={cevSuperficie}
                        onChange={(e) =>
                          setCevSuperficie(Number(e.target.value))
                        }
                        className="w-full rounded-lg px-3 py-1.5 text-[12px] font-black"
                        style={{
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-primary)",
                          fontFamily: "'JetBrains Mono', monospace",
                        }}
                      />
                    </div>
                    <div className="flex-1">
                      <div
                        className="text-[10px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Orientación principal
                      </div>
                      <select
                        value={cevOrientacion}
                        onChange={(e) =>
                          setCevOrientacion(
                            e.target.value as OrientacionPrincipal,
                          )
                        }
                        className="w-full rounded-lg px-3 py-1.5 text-[12px] font-black"
                        style={{
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {(
                          [
                            "N",
                            "NE",
                            "E",
                            "SE",
                            "S",
                            "SW",
                            "W",
                            "NW",
                          ] as OrientacionPrincipal[]
                        ).map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Elementos constructivos ───────────────────────────────── */}
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: "1px solid var(--border-default)" }}
              >
                <div
                  className="px-4 py-2.5 flex items-center justify-between"
                  style={{
                    background: "var(--bg-elevated)",
                    borderBottom: "1px solid var(--border-default)",
                  }}
                >
                  <span
                    className="text-[10px] font-black uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Elementos Constructivos — Transmitancias U [W/m²K]
                  </span>
                  <button
                    onClick={() =>
                      setCevElementos((prev) => [
                        ...prev,
                        {
                          tipo: "muro",
                          area: 20,
                          U: 1.0,
                          descripcion: "Nuevo elemento",
                        },
                      ])
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black transition-all"
                    style={{ background: "#DC2626", color: "#fff" }}
                  >
                    <Plus size={10} /> Agregar
                  </button>
                </div>
                <table
                  className="w-full text-[11px]"
                  style={{ background: "var(--bg-surface)" }}
                >
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {[
                        "Tipo",
                        "Descripción",
                        "Área (m²)",
                        "U (W/m²K)",
                        "",
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-3 py-2 text-left font-black text-[9px] uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cevElementos.map((el, idx) => (
                      <tr
                        key={idx}
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        <td className="px-3 py-2">
                          <select
                            value={el.tipo}
                            onChange={(e) =>
                              setCevElementos((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        tipo: e.target
                                          .value as ElementoCEV["tipo"],
                                      }
                                    : x,
                                ),
                              )
                            }
                            className="rounded px-2 py-1 text-[10px]"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {(
                              [
                                "muro",
                                "techo",
                                "pisoVentilado",
                                "ventana",
                                "puertaOpaca",
                              ] as ElementoCEV["tipo"][]
                            ).map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={el.descripcion ?? ""}
                            onChange={(e) =>
                              setCevElementos((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, descripcion: e.target.value }
                                    : x,
                                ),
                              )
                            }
                            className="w-full rounded px-2 py-1 text-[10px]"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={0.1}
                            value={el.area}
                            onChange={(e) =>
                              setCevElementos((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, area: Number(e.target.value) }
                                    : x,
                                ),
                              )
                            }
                            className="w-20 rounded px-2 py-1 text-[10px] text-right"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step={0.01}
                            min={0.01}
                            value={el.U}
                            onChange={(e) =>
                              setCevElementos((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, U: Number(e.target.value) }
                                    : x,
                                ),
                              )
                            }
                            className="w-20 rounded px-2 py-1 text-[10px] text-right"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={() =>
                              setCevElementos((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            style={{ color: "#DC2626" }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ── Resultado CEV ─────────────────────────────────────────── */}
              {(() => {
                const resultado = calcularCEV({
                  zona: cevZona,
                  tipologia: cevTipologia,
                  superficieUtil: cevSuperficie,
                  elementos: cevElementos,
                  orientacionPrincipal: cevOrientacion,
                });
                const rangos = getRangosCEV();
                return (
                  <div className="space-y-3">
                    {/* Letra CEV */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      {/* Letra grande */}
                      <div
                        className="rounded-xl p-6 flex flex-col items-center justify-center"
                        style={{
                          background: "#1A2540",
                          border: `3px solid ${resultado.colorLetra}`,
                        }}
                      >
                        <div
                          className="text-[10px] font-black uppercase tracking-widest mb-1"
                          style={{ color: "#94A3B8" }}
                        >
                          Calificación CEV
                        </div>
                        <div
                          className="text-7xl font-black leading-none"
                          style={{
                            color: resultado.colorLetra,
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {resultado.letra}
                        </div>
                        <div
                          className="text-[10px] mt-2"
                          style={{ color: "#94A3B8" }}
                        >
                          ICE = {resultado.ICE.toFixed(1)}%
                        </div>
                      </div>
                      {/* KPIs */}
                      {[
                        {
                          label: "Demanda calef.",
                          value: `${resultado.demandaCalefaccionKWhM2.toFixed(1)}`,
                          unit: "kWh/m²·año",
                          ok:
                            resultado.demandaCalefaccionKWhM2 <=
                            resultado.demandaReferenciaKWhM2,
                        },
                        {
                          label: "Demanda ref. zona " + cevZona,
                          value: `${resultado.demandaReferenciaKWhM2}`,
                          unit: "kWh/m²·año",
                          ok: true,
                        },
                        {
                          label: "Pérdida envolvente",
                          value: `${resultado.perdidaTotalW.toFixed(1)}`,
                          unit: "W/K",
                          ok: resultado.cumpleOGUC,
                        },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="rounded-xl p-4 text-center"
                          style={{
                            background: "var(--bg-surface)",
                            border: `1px solid ${kpi.ok ? "var(--border-default)" : "#DC2626"}`,
                          }}
                        >
                          <div
                            className="text-[9px] font-black uppercase tracking-widest mb-1"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {kpi.label}
                          </div>
                          <div
                            className="text-2xl font-black"
                            style={{
                              fontFamily: "'JetBrains Mono', monospace",
                              color: kpi.ok ? "var(--text-primary)" : "#DC2626",
                            }}
                          >
                            {kpi.value}
                          </div>
                          <div
                            className="text-[9px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {kpi.unit}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Escala gráfica A++ → G */}
                    <div
                      className="rounded-xl p-4"
                      style={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-default)",
                      }}
                    >
                      <div
                        className="text-[10px] font-black uppercase tracking-widest mb-3"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Escala de Calificación Energética MINVU
                      </div>
                      <div className="flex gap-1 items-end h-12">
                        {rangos.map((r, idx) => {
                          const isActive = r.letra === resultado.letra;
                          const heights = [20, 28, 36, 44, 52, 60, 68, 76, 84];
                          return (
                            <div
                              key={r.letra}
                              className="flex-1 flex flex-col items-center gap-0.5"
                            >
                              <div
                                className="text-[8px] font-black"
                                style={{
                                  color: isActive
                                    ? r.color
                                    : "var(--text-muted)",
                                }}
                              >
                                {isActive ? "▼" : ""}
                              </div>
                              <div
                                className="w-full rounded-t flex items-end justify-center pb-1 transition-all"
                                style={{
                                  height: `${heights[idx]}px`,
                                  background: r.color,
                                  opacity: isActive ? 1 : 0.35,
                                }}
                              >
                                <span className="text-[8px] font-black text-[var(--text-primary)]">
                                  {r.letra}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Detalle pérdidas por elemento */}
                    <div
                      className="rounded-xl overflow-hidden"
                      style={{ border: "1px solid var(--border-default)" }}
                    >
                      <div
                        className="px-4 py-2.5"
                        style={{
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-default)",
                        }}
                      >
                        <span
                          className="text-[10px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Pérdidas por Elemento Constructivo
                        </span>
                      </div>
                      <table
                        className="w-full text-[11px]"
                        style={{ background: "var(--bg-surface)" }}
                      >
                        <thead>
                          <tr style={{ background: "var(--bg-elevated)" }}>
                            {[
                              "Elemento",
                              "Área",
                              "U [W/m²K]",
                              "UA [W/K]",
                              "%",
                            ].map((h) => (
                              <th
                                key={h}
                                className="px-3 py-2 text-left font-black text-[9px] uppercase tracking-widest"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {resultado.detalle.map((d, i) => (
                            <tr
                              key={i}
                              style={{
                                borderBottom: "1px solid var(--border-subtle)",
                              }}
                            >
                              <td
                                className="px-3 py-2 font-black capitalize"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {d.tipo}
                              </td>
                              <td
                                className="px-3 py-2"
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                }}
                              >
                                {d.area.toFixed(1)} m²
                              </td>
                              <td
                                className="px-3 py-2"
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                  color:
                                    d.U > 0
                                      ? "var(--text-primary)"
                                      : "var(--text-muted)",
                                }}
                              >
                                {d.U.toFixed(2)}
                              </td>
                              <td
                                className="px-3 py-2 font-black"
                                style={{
                                  fontFamily: "'JetBrains Mono', monospace",
                                }}
                              >
                                {d.perdida.toFixed(2)}
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-2">
                                  <div
                                    className="flex-1 rounded-full h-1.5"
                                    style={{ background: "var(--bg-elevated)" }}
                                  >
                                    <div
                                      className="h-1.5 rounded-full"
                                      style={{
                                        width: `${Math.min(d.porcentaje, 100)}%`,
                                        background: "#DC2626",
                                      }}
                                    />
                                  </div>
                                  <span
                                    style={{
                                      fontFamily: "'JetBrains Mono', monospace",
                                      fontSize: "10px",
                                    }}
                                  >
                                    {d.porcentaje.toFixed(0)}%
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Observaciones OGUC */}
                    {resultado.observaciones.length > 0 && (
                      <div
                        className="rounded-xl p-4"
                        style={{
                          background: "rgba(220,38,38,0.05)",
                          border: "1px solid rgba(220,38,38,0.3)",
                        }}
                      >
                        <div
                          className="text-[10px] font-black uppercase tracking-widest mb-2"
                          style={{ color: "#DC2626" }}
                        >
                          ⚠️ Observaciones — OGUC Art. 4.1.10
                        </div>
                        {resultado.observaciones.map((obs, i) => (
                          <p
                            key={i}
                            className="text-[11px] mb-1"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            • {obs}
                          </p>
                        ))}
                      </div>
                    )}
                    {resultado.cumpleOGUC &&
                      resultado.observaciones.length === 0 && (
                        <div
                          className="rounded-xl p-3 flex items-center gap-2"
                          style={{
                            background: "rgba(22,163,74,0.06)",
                            border: "1px solid rgba(22,163,74,0.3)",
                          }}
                        >
                          <CheckCircle2
                            size={14}
                            style={{ color: "#16A34A", flexShrink: 0 }}
                          />
                          <span
                            className="text-[11px] font-black"
                            style={{ color: "#16A34A" }}
                          >
                            Todos los elementos cumplen los límites OGUC Art.
                            4.1.10 para zona {cevZona}
                          </span>
                        </div>
                      )}
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </EngineeringPageShell>
  );
}
