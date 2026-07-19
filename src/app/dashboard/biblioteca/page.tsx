"use client";

/**
 * BIBLIOTECA TÉCNICA — ObraPro Chile
 * ════════════════════════════════════════════════════════════════════════════
 * 4 pestañas:
 *   1. Normativas   — Catálogo NCh / SEC / MINVU / SISS / MINSAL (14 norms)
 *   2. Densidades   — Tabla de densidades de materiales de construcción
 *   3. Patologías   — Diagnóstico de patologías constructivas
 *   4. Datos        — Factores de conversión y propiedades técnicas
 *
 * Data: normativaChilena2026.ts · datosTecnicos.ts — todo 2026 vigente.
 * Diseño: CSS variables (var(--bg-surface) etc.) · Framer Motion · Lucide
 */

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  ChevronLeft,
  Search,
  ExternalLink,
  Zap,
  Droplets,
  Flame,
  Thermometer,
  Building2,
  ShieldCheck,
  FileText,
  HardHat,
  BarChart3,
  FlaskConical,
  AlertTriangle,
  Scale,
  Layers,
  ChevronDown,
  ChevronRight,
  Info,
} from "lucide-react";
import {
  DENSIDADES,
  PATOLOGIAS,
  FACTORES_CONVERSION,
  PROPIEDADES_MATERIALES,
  CATEGORIAS_DENSIDAD,
  CATEGORIAS_PATOLOGIA,
  type DensidadMaterial,
  type PatologiaConstructiva,
} from "@/lib/data/datosTecnicos";

// ─── Datos normativas (inline para este módulo) ───────────────────────────────

interface NormaItem {
  codigo: string;
  titulo: string;
  categoria: string;
  organismo: string;
  descripcion: string;
  icon: React.ElementType;
  color: string;
  href: string;
  modulo?: string;
}

const NORMAS: NormaItem[] = [
  {
    codigo: "RIC SEC 2026",
    titulo: "Reglamento Instalaciones de Corriente (BT)",
    categoria: "Eléctrico",
    organismo: "SEC",
    descripcion:
      "Conductores BT, protecciones, puestas a tierra, caída tensión ≤6%. RIC N°10 parcialmente sustituido por DS 244/2021. Incluye IRVE.",
    icon: Zap,
    color: "#2D6BE4",
    href: "/dashboard/proyectos",
    modulo: "Motor Eléctrico",
  },
  {
    codigo: "DS N°244/2021",
    titulo: "RED BT — Instalaciones Eléctricas BT",
    categoria: "Eléctrico",
    organismo: "SEC",
    descripcion:
      "Moderniza instalaciones BT. NetBilling, fotovoltaica y puntos de carga VE (IRVE). Guías técnicas SEC 2023-2025.",
    icon: Zap,
    color: "#2D6BE4",
    href: "/dashboard/normativas",
  },
  {
    codigo: "DS N°66:2007 mod.2013",
    titulo: "Instalaciones Interiores de Gas",
    categoria: "Gas",
    organismo: "SEC",
    descripcion:
      "Dimensionamiento GLP/GN, ventilación, prueba estanqueidad 1.5× presión. Oficio SEC 2024 sobre calefones tiro forzado.",
    icon: Flame,
    color: "#DC2626",
    href: "/dashboard/proyectos",
    modulo: "Motor Gas",
  },
  {
    codigo: "RIDAA SISS 2026",
    titulo: "Agua Potable y Alcantarillado (RIDAA)",
    categoria: "Sanitario",
    organismo: "SISS",
    descripcion:
      "UH, velocidades 0.6–3.0 m/s, pendientes por diámetro, empalmes. Actualización continua. Verificar versión vigente en portal SISS.",
    icon: Droplets,
    color: "#0891B2",
    href: "/dashboard/proyectos",
    modulo: "Motor Sanitario",
  },
  {
    codigo: "NCh 2485:2000",
    titulo: "Instalaciones Domiciliarias Agua Potable",
    categoria: "Sanitario",
    organismo: "INN",
    descripcion:
      "Caudales por artefacto, presiones 10–50 mca. Materiales: cobre L, PEX-B, PP-R. Prohibido PVC para agua caliente.",
    icon: Droplets,
    color: "#0891B2",
    href: "/dashboard/proyectos",
    modulo: "Calculadora RIDAA",
  },
  {
    codigo: "OGUC 4.1.10 act.2022",
    titulo: "Acondicionamiento Térmico OGUC",
    categoria: "Térmico",
    organismo: "MINVU",
    descripcion:
      "U máximos (W/m²K) por zona climática 1–7. RS MINVU 3E/2022 endurece zonas 6-7. Certificado oblig. para permiso de edificación.",
    icon: Thermometer,
    color: "#D97706",
    href: "/dashboard/proyectos",
    modulo: "Motor Térmico",
  },
  {
    codigo: "NCh 853:2007",
    titulo: "Envolvente Térmica de Edificios",
    categoria: "Térmico",
    organismo: "INN",
    descripcion:
      "Cálculo U, condensación superficial e intersticial, puentes térmicos. Base del motor térmico de ObraPro.",
    icon: Thermometer,
    color: "#D97706",
    href: "/dashboard/proyectos",
    modulo: "Motor Térmico",
  },
  {
    codigo: "NCh 433:2009 mod.2012",
    titulo: "Diseño Sísmico de Estructuras",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Zonas 1–4, suelos A–E (NSPT/Vs30). Modificación 2012 ajusta suelos E. Sin versión 2026 publicada aún.",
    icon: Building2,
    color: "#7C3AED",
    href: "/dashboard/normativas",
  },
  {
    codigo: "NCh 430:2008",
    titulo: "Hormigón Armado — Requisitos de Diseño",
    categoria: "Estructural",
    organismo: "INN",
    descripcion:
      "Resistencia mínima H20–H35, refuerzo, recubrimientos. Compatible ACI 318-14. Checklists ITO en módulo Construcción.",
    icon: Building2,
    color: "#7C3AED",
    href: "/dashboard/construccion",
    modulo: "ITO Checklists",
  },
  {
    codigo: "DS N°594/2000",
    titulo: "Condiciones Sanitarias en Faenas",
    categoria: "Seguridad",
    organismo: "MINSAL",
    descripcion:
      "1 WC × 15 trabajadores, agua potable, iluminación ≥300 lux, EPP obligatorio, botiquín MINSAL. DS 28/2022 actualiza ruido.",
    icon: ShieldCheck,
    color: "#16A34A",
    href: "/dashboard/construccion",
    modulo: "Seguridad en Obra",
  },
  {
    codigo: "Ley 16.744:1968",
    titulo: "Accidentes del Trabajo",
    categoria: "Seguridad",
    organismo: "Mutual",
    descripcion:
      "Afiliación Mutual ACHS/IST/Mutual CChC. Cotización construcción: 0.9%+1.7%. Ley 21.342/2021 incorpora enfermedades profesionales.",
    icon: ShieldCheck,
    color: "#16A34A",
    href: "/dashboard/construccion",
    modulo: "Seguridad en Obra",
  },
  {
    codigo: "NCh 1156:1999",
    titulo: "Presupuesto de Obras de Construcción",
    categoria: "Economía",
    organismo: "INN",
    descripcion:
      "5 capítulos: Obras Previas, Obra Gruesa, Terminaciones, Instalaciones, Obras Complementarias. Base APU y Presupuesto Maestro.",
    icon: BarChart3,
    color: "#D97706",
    href: "/dashboard/proyectos",
    modulo: "Presupuesto Maestro",
  },
  {
    codigo: "OGUC D.S.47/1992",
    titulo: "Ordenanza General de Urbanismo y Construcción",
    categoria: "Urbanismo",
    organismo: "MINVU",
    descripcion:
      "CUS, CUT, rasantes (70°/1m desde deslinde), estacionamientos, DOM. DS 19/2023 Ley Devex. DS 56/2024 evacuación edificios.",
    icon: HardHat,
    color: "#1E3A5F",
    href: "/dashboard/permisos",
    modulo: "Permisos y Normativa",
  },
  {
    codigo: "Ley 19.886 mod.2021",
    titulo: "Compras Públicas — Mercado Público",
    categoria: "Contratos",
    organismo: "BCN",
    descripcion:
      "LP >1.000 UTM (~$66M CLP feb-2026). LL 100–1000 UTM. Trato directo ≤100 UTM. DS 250/2004 vigente.",
    icon: FileText,
    color: "#6366F1",
    href: "/dashboard/licitacion",
    modulo: "Módulo Licitación",
  },
];

const CATEGORIAS_NORMA = [
  "Todas",
  "Eléctrico",
  "Gas",
  "Sanitario",
  "Térmico",
  "Estructural",
  "Seguridad",
  "Economía",
  "Urbanismo",
  "Contratos",
];

// ─── Tipos de tab ─────────────────────────────────────────────────────────────

type Tab = "normativas" | "densidades" | "patologias" | "datos";

const TABS: {
  id: Tab;
  label: string;
  icon: React.ElementType;
  count: number;
}[] = [
  {
    id: "normativas",
    label: "Normativas",
    icon: BookOpen,
    count: NORMAS.length,
  },
  {
    id: "densidades",
    label: "Densidades",
    icon: FlaskConical,
    count: DENSIDADES.length,
  },
  {
    id: "patologias",
    label: "Patologías",
    icon: AlertTriangle,
    count: PATOLOGIAS.length,
  },
  {
    id: "datos",
    label: "Datos Técnicos",
    icon: Scale,
    count: FACTORES_CONVERSION.length,
  },
];

// ─── Colores por severidad ────────────────────────────────────────────────────

const SEVERIDAD_COLOR: Record<string, string> = {
  Leve: "#16A34A",
  Moderada: "#D97706",
  Grave: "#DC2626",
  Crítica: "#7C3AED",
};

// ─── Componente card de patología ─────────────────────────────────────────────

function PatologiaCard({ p }: { p: PatologiaConstructiva }) {
  const [open, setOpen] = useState(false);
  const col = SEVERIDAD_COLOR[p.severidad];
  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
      }}
    >
      <div className="h-0.5 w-full" style={{ background: col }} />
      <button
        className="w-full p-4 flex items-start gap-3 text-left"
        onClick={() => setOpen(!open)}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: `${col}15` }}
        >
          <AlertTriangle size={14} style={{ color: col }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span
              className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded"
              style={{ background: `${col}15`, color: col }}
            >
              {p.severidad}
            </span>
            <span
              className="text-[9px] font-semibold"
              style={{ color: "var(--text-muted)" }}
            >
              {p.categoria}
            </span>
          </div>
          <p
            className="text-xs font-black leading-tight"
            style={{ color: "var(--text-primary)" }}
          >
            {p.nombre}
          </p>
          <p
            className="text-[10px] mt-0.5 line-clamp-2"
            style={{ color: "var(--text-secondary)" }}
          >
            {p.descripcion}
          </p>
        </div>
        <ChevronDown
          size={14}
          style={{
            color: "var(--text-muted)",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
            flexShrink: 0,
          }}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Causas */}
              <div
                className="p-3 rounded-xl"
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <p
                  className="text-[9px] font-black uppercase tracking-widest mb-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  Causas
                </p>
                <ul className="space-y-1">
                  {p.causas.map((c, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-1.5 text-[10.5px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <ChevronRight
                        size={10}
                        style={{ color: col, flexShrink: 0, marginTop: 2 }}
                      />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              {/* Síntomas */}
              <div
                className="p-3 rounded-xl"
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <p
                  className="text-[9px] font-black uppercase tracking-widest mb-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  Síntomas visibles
                </p>
                <ul className="space-y-1">
                  {p.sintomas.map((s, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-1.5 text-[10.5px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                        style={{ background: col }}
                      />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
              {/* Solución */}
              <div
                className="p-3 rounded-xl"
                style={{ background: `${col}08`, border: `1px solid ${col}25` }}
              >
                <p
                  className="text-[9px] font-black uppercase tracking-widest mb-1"
                  style={{ color: col }}
                >
                  Solución
                </p>
                <p
                  className="text-[10.5px] leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {p.solucion}
                </p>
                {p.norma_referencia && (
                  <p
                    className="text-[9px] mt-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Ref: {p.norma_referencia}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Componente principal ──────────────────────────────────────────────────────

export default function BibliotecaPage() {
  const [tab, setTab] = useState<Tab>("normativas");
  const [busqueda, setBusqueda] = useState("");
  const [catNorma, setCatNorma] = useState("Todas");
  const [catDens, setCatDens] = useState<string>("Todos");
  const [catPat, setCatPat] = useState<string>("Todas");

  // Filtros normativas
  const normasFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return NORMAS.filter((n) => {
      const matchCat = catNorma === "Todas" || n.categoria === catNorma;
      const matchQ =
        !q ||
        [n.codigo, n.titulo, n.descripcion, n.organismo, n.categoria].some(
          (s) => s.toLowerCase().includes(q),
        );
      return matchCat && matchQ;
    });
  }, [busqueda, catNorma]);

  // Filtros densidades
  const densFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return DENSIDADES.filter((d) => {
      const matchCat = catDens === "Todos" || d.categoria === catDens;
      const matchQ =
        !q ||
        [d.material, d.categoria, d.fuente].some((s) =>
          s.toLowerCase().includes(q),
        );
      return matchCat && matchQ;
    });
  }, [busqueda, catDens]);

  // Filtros patologías
  const patFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return PATOLOGIAS.filter((p) => {
      const matchCat = catPat === "Todas" || p.categoria === catPat;
      const matchQ =
        !q ||
        [p.nombre, p.descripcion, p.categoria, ...p.causas].some((s) =>
          s.toLowerCase().includes(q),
        );
      return matchCat && matchQ;
    });
  }, [busqueda, catPat]);

  const card: React.CSSProperties = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
  };

  return (
    <div
      className="min-h-screen p-4 md:p-6 pb-24"
      style={{ background: "transparent", color: "var(--text-primary)" }}
    >
      {/* ── Header ── */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            color: "var(--text-muted)",
          }}
        >
          <ChevronLeft size={13} /> Dashboard
        </Link>
        <div
          className="h-3 w-px"
          style={{ background: "var(--border-subtle)" }}
        />
        <div className="flex items-center gap-2">
          <BookOpen size={15} style={{ color: "var(--primary)" }} />
          <span
            className="text-[10px] font-black uppercase tracking-widest"
            style={{ color: "var(--text-muted)" }}
          >
            Biblioteca Técnica ObraPro
          </span>
        </div>
        <span
          className="ml-auto text-[9px] px-2 py-1 rounded-lg font-bold"
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-muted)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          Actualizado Jun-2026
        </span>
      </div>

      {/* ── Buscador global ── */}
      <div className="relative mb-4">
        <Search
          size={13}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          style={{ color: "var(--text-muted)" }}
        />
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar en toda la biblioteca..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs font-semibold focus:outline-none"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
          }}
        />
      </div>

      {/* ── Tabs ── */}
      <div
        className="flex gap-1 mb-5 p-1 rounded-2xl"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[10px] font-bold transition-all"
            style={{
              background: tab === t.id ? "var(--primary)" : "transparent",
              color: tab === t.id ? "#fff" : "var(--text-secondary)",
            }}
          >
            <t.icon size={12} />
            <span className="hidden sm:inline">{t.label}</span>
            <span className="text-[9px] opacity-70">({t.count})</span>
          </button>
        ))}
      </div>

      {/* ── Contenido ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.13 }}
        >
          {/* ═══ TAB NORMATIVAS ═══ */}
          {tab === "normativas" && (
            <div>
              <div className="flex gap-1.5 flex-wrap mb-4">
                {CATEGORIAS_NORMA.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCatNorma(c)}
                    className="px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
                    style={{
                      background:
                        catNorma === c
                          ? "var(--primary)"
                          : "var(--bg-elevated)",
                      color: catNorma === c ? "#fff" : "var(--text-muted)",
                      border: `1px solid ${catNorma === c ? "var(--primary)" : "var(--border-subtle)"}`,
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {normasFiltradas.length === 0 ? (
                <div className="py-16 text-center rounded-xl" style={card}>
                  <p
                    className="text-xs font-black uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Sin resultados para &ldquo;{busqueda}&rdquo;
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {normasFiltradas.map((n, i) => (
                    <motion.div
                      key={n.codigo}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="rounded-xl border overflow-hidden flex flex-col"
                      style={card}
                    >
                      <div
                        className="h-0.5 w-full"
                        style={{ background: n.color }}
                      />
                      <div className="p-4 flex flex-col flex-1 gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: `${n.color}18` }}
                          >
                            <n.icon size={14} style={{ color: n.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span
                                className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded"
                                style={{
                                  background: `${n.color}18`,
                                  color: n.color,
                                }}
                              >
                                {n.codigo}
                              </span>
                              <span
                                className="text-[9px] font-semibold"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {n.organismo}
                              </span>
                            </div>
                            <p
                              className="text-[11px] font-black leading-tight"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {n.titulo}
                            </p>
                          </div>
                        </div>
                        <p
                          className="text-[10px] leading-relaxed flex-1"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {n.descripcion}
                        </p>
                        <div
                          className="flex items-center justify-between pt-2 border-t"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <span
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {n.categoria}
                          </span>
                          <Link
                            href={n.href}
                            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest transition-all hover:opacity-70"
                            style={{
                              color: n.modulo ? n.color : "var(--text-muted)",
                            }}
                          >
                            {n.modulo ? (
                              `${n.modulo} →`
                            ) : (
                              <>
                                <ExternalLink size={9} /> Ver
                              </>
                            )}
                          </Link>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══ TAB DENSIDADES ═══ */}
          {tab === "densidades" && (
            <div>
              <div
                className="flex items-center gap-2 mb-3 p-3 rounded-xl"
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <Info size={12} style={{ color: "var(--text-muted)" }} />
                <p
                  className="text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Densidades en kg/m³. Fuentes: NCh353, NCh430, MCV Vol.5,
                  ASHRAE 2021, CChC Jun-2026.
                </p>
              </div>
              <div className="flex gap-1.5 flex-wrap mb-4">
                {CATEGORIAS_DENSIDAD.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCatDens(c)}
                    className="px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
                    style={{
                      background:
                        catDens === c ? "var(--primary)" : "var(--bg-elevated)",
                      color: catDens === c ? "#fff" : "var(--text-muted)",
                      border: `1px solid ${catDens === c ? "var(--primary)" : "var(--border-subtle)"}`,
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: "1px solid var(--border-default)" }}
              >
                <table className="w-full text-[10.5px]">
                  <thead>
                    <tr
                      style={{
                        background: "var(--bg-elevated)",
                        borderBottom: "1px solid var(--border-default)",
                      }}
                    >
                      <th
                        className="text-left px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Material
                      </th>
                      <th
                        className="text-center px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Mín kg/m³
                      </th>
                      <th
                        className="text-center px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Típico
                      </th>
                      <th
                        className="text-center px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Máx kg/m³
                      </th>
                      <th
                        className="text-left px-3 py-2.5 font-black uppercase tracking-widest text-[9px] hidden md:table-cell"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Fuente
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {densFiltradas.map((d, i) => (
                      <tr
                        key={i}
                        style={{
                          background:
                            i % 2 === 0
                              ? "var(--bg-surface)"
                              : "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        <td className="px-3 py-2">
                          <span
                            className="font-semibold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {d.material}
                          </span>
                          {d.notas && (
                            <p
                              className="text-[9px] mt-0.5"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {d.notas}
                            </p>
                          )}
                        </td>
                        <td
                          className="text-center px-3 py-2 font-mono"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {d.densidad_min.toLocaleString()}
                        </td>
                        <td
                          className="text-center px-3 py-2 font-mono font-black"
                          style={{ color: "var(--primary)" }}
                        >
                          {d.densidad_tipica.toLocaleString()}
                        </td>
                        <td
                          className="text-center px-3 py-2 font-mono"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {d.densidad_max.toLocaleString()}
                        </td>
                        <td
                          className="px-3 py-2 hidden md:table-cell"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {d.fuente}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p
                className="text-[9px] mt-2"
                style={{ color: "var(--text-muted)" }}
              >
                {densFiltradas.length} materiales · Valor típico recomendado
                para presupuestos. Verificar con proveedor local para proyectos.
              </p>
            </div>
          )}

          {/* ═══ TAB PATOLOGÍAS ═══ */}
          {tab === "patologias" && (
            <div>
              <div
                className="flex items-center gap-2 mb-3 p-3 rounded-xl"
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <AlertTriangle size={12} style={{ color: "#D97706" }} />
                <p
                  className="text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  {PATOLOGIAS.length} patologías — Diagnóstico, causas y
                  soluciones basadas en normativa vigente 2026. Clic en cada
                  card para expandir.
                </p>
              </div>
              <div className="flex gap-1.5 flex-wrap mb-4">
                {CATEGORIAS_PATOLOGIA.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCatPat(c)}
                    className="px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
                    style={{
                      background:
                        catPat === c ? "var(--accent)" : "var(--bg-elevated)",
                      color: catPat === c ? "#fff" : "var(--text-muted)",
                      border: `1px solid ${catPat === c ? "var(--accent)" : "var(--border-subtle)"}`,
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {patFiltradas.map((p) => (
                  <PatologiaCard key={p.id} p={p} />
                ))}
              </div>
            </div>
          )}

          {/* ═══ TAB DATOS TÉCNICOS ═══ */}
          {tab === "datos" && (
            <div className="space-y-6">
              {/* Factores de conversión */}
              <div>
                <h3
                  className="text-[11px] font-black uppercase tracking-widest mb-3 flex items-center gap-2"
                  style={{ color: "var(--text-primary)" }}
                >
                  <Layers size={14} style={{ color: "var(--primary)" }} />
                  Factores de Esponjamiento y Merma (NCh353)
                </h3>
                <div
                  className="rounded-xl overflow-hidden"
                  style={{ border: "1px solid var(--border-default)" }}
                >
                  <table className="w-full text-[10.5px]">
                    <thead>
                      <tr
                        style={{
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-default)",
                        }}
                      >
                        <th
                          className="text-left px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Partida
                        </th>
                        <th
                          className="text-center px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Esponj.
                        </th>
                        <th
                          className="text-center px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Compact.
                        </th>
                        <th
                          className="text-center px-3 py-2.5 font-black uppercase tracking-widest text-[9px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Merma %
                        </th>
                        <th
                          className="text-left px-3 py-2.5 font-black uppercase tracking-widest text-[9px] hidden md:table-cell"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Fuente
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {FACTORES_CONVERSION.map((f, i) => (
                        <tr
                          key={i}
                          style={{
                            background:
                              i % 2 === 0
                                ? "var(--bg-surface)"
                                : "var(--bg-elevated)",
                            borderBottom: "1px solid var(--border-subtle)",
                          }}
                        >
                          <td
                            className="px-3 py-2 font-semibold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {f.partida}
                          </td>
                          <td
                            className="text-center px-3 py-2 font-mono"
                            style={{
                              color:
                                f.factor_esponjamiento > 1.1
                                  ? "#DC2626"
                                  : "var(--text-secondary)",
                            }}
                          >
                            ×{f.factor_esponjamiento.toFixed(2)}
                          </td>
                          <td
                            className="text-center px-3 py-2 font-mono"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            ×{f.factor_compactacion.toFixed(2)}
                          </td>
                          <td
                            className="text-center px-3 py-2 font-mono font-black"
                            style={{ color: "var(--accent)" }}
                          >
                            {f.merma_tipica_pct}%
                          </td>
                          <td
                            className="px-3 py-2 hidden md:table-cell text-[9px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {f.fuente}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p
                  className="text-[9px] mt-1.5"
                  style={{ color: "var(--text-muted)" }}
                >
                  Factor esponjamiento &gt;1 = más volumen en obra que en
                  cantera. Merma = % de material perdido por desperdicios,
                  cortes y derrames.
                </p>
              </div>

              {/* Propiedades de materiales */}
              <div>
                <h3
                  className="text-[11px] font-black uppercase tracking-widest mb-3 flex items-center gap-2"
                  style={{ color: "var(--text-primary)" }}
                >
                  <FlaskConical size={14} style={{ color: "#7C3AED" }} />
                  Propiedades de Materiales Estructurales
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {PROPIEDADES_MATERIALES.map((m, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl"
                      style={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-default)",
                      }}
                    >
                      <p
                        className="text-[11px] font-black mb-2"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {m.nombre}
                      </p>
                      <div className="space-y-1">
                        {m.resistencia_compresion && (
                          <div className="flex justify-between text-[10px]">
                            <span style={{ color: "var(--text-muted)" }}>
                              Resistencia:
                            </span>
                            <span
                              className="font-mono font-bold"
                              style={{ color: "var(--primary)" }}
                            >
                              {m.resistencia_compresion}
                            </span>
                          </div>
                        )}
                        {m.modulo_elasticidad && (
                          <div className="flex justify-between text-[10px]">
                            <span style={{ color: "var(--text-muted)" }}>
                              E:
                            </span>
                            <span
                              className="font-mono font-bold"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {m.modulo_elasticidad}
                            </span>
                          </div>
                        )}
                        {m.conductividad_termica && (
                          <div className="flex justify-between text-[10px]">
                            <span style={{ color: "var(--text-muted)" }}>
                              λ térmica:
                            </span>
                            <span
                              className="font-mono font-bold"
                              style={{ color: "#D97706" }}
                            >
                              {m.conductividad_termica} W/m·K
                            </span>
                          </div>
                        )}
                        {m.densidad && (
                          <div className="flex justify-between text-[10px]">
                            <span style={{ color: "var(--text-muted)" }}>
                              Densidad:
                            </span>
                            <span
                              className="font-mono font-bold"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {m.densidad}
                            </span>
                          </div>
                        )}
                        {m.notas && (
                          <p
                            className="text-[9px] mt-1.5 pt-1.5 border-t"
                            style={{
                              color: "var(--text-muted)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            {m.notas}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Nota de fuentes */}
              <div
                className="p-3 rounded-xl flex items-start gap-2"
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <Info
                  size={12}
                  style={{
                    color: "var(--text-muted)",
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                />
                <p
                  className="text-[9.5px] leading-relaxed"
                  style={{ color: "var(--text-muted)" }}
                >
                  Datos de referencia 2026. Fuentes: NCh 353, NCh 430, NCh 853,
                  MCV Vol.5 MOP, ASHRAE 2021, CORMA Chile, CChC Jun-2026. Para
                  proyectos estructurales, verificar siempre con el proyectista
                  y ensayos de laboratorio.
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
