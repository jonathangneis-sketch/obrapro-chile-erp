"use client";

/**
 * Auditor de Licitaciones Públicas — Ley 19.886 (Mercado Público Chile)
 * + Panel de Control Técnico de Mecánica de Suelos (Manual de Carreteras Vol. 5)
 *
 * Módulos:
 *   1. Auditoría Ley 19.886 — Feed de licitaciones + Análisis IA
 *   2. Checklist Interactivo — Verificación de requisitos legales
 *   3. Mecánica de Suelos   — Límites de Atterberg + Proctor/Cono de Arena
 */

import { useState, useMemo } from "react";
import {
  FileSignature,
  CheckSquare,
  FileText,
  Bot,
  Scale,
  ChevronRight,
  Send,
  AlertCircle,
  FileCheck,
  Layers,
  Cpu,
  ShieldCheck,
  Globe,
  Radio,
  Gavel,
  Zap,
  FileDown,
  CheckCircle2,
  XCircle,
  Triangle,
  Mountain,
  Beaker,
  Ruler,
  Activity,
  History,
  Info,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  EngineeringCard,
  TechnicalGlass,
  StatusBadge,
  DataMetric,
  HUDFrame,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { PDFService } from "@/lib/services/pdfService";
import { MODELOS_CONTRATO, UTM_2026, UMBRALES_LICITACION_2026, CAMPOS_EDP } from "@/lib/data/contratosConstuccion";
import { cn } from "@/lib/utils";

/* ─────────────────────────── tipos ─────────────────────────────────── */

type TabType = "auditoria" | "checklist" | "suelos" | "contratos";

interface ChecklistItem {
  id: string;
  categoria: string;
  descripcion: string;
  referencia: string;
  checked: boolean;
  required: boolean;
}

interface AtterbergState {
  ll: string;   // Límite Líquido
  lp: string;   // Límite Plástico
}

interface ProctorState {
  densidadMaxima: string; // gr/cm³ — densidad seca máxima (Proctor Modificado)
  humedadOptima: string;  // % — humedad óptima
  densidadCampo: string;  // gr/cm³ — densidad seca en terreno (Cono de Arena)
  humedadCampo:  string;  // % — humedad en terreno
}

/* ─────────────────────────── checklist Ley 19.886 ─────────────────── */

const CHECKLIST_INICIAL: ChecklistItem[] = [
  /* ── Garantías ── */
  {
    id: "g1",
    categoria: "Garantías",
    descripcion: "Boleta de Garantía de Seriedad de Oferta (≥ 1% presupuesto referencial)",
    referencia: "Ley 19.886 Art. 31 / Reglamento Art. 68",
    checked: false,
    required: true,
  },
  {
    id: "g2",
    categoria: "Garantías",
    descripcion: "Boleta de Fiel Cumplimiento de Contrato (≥ 5% monto adjudicado)",
    referencia: "Ley 19.886 Art. 68 / Bases Administrativas Tipo",
    checked: false,
    required: true,
  },
  {
    id: "g3",
    categoria: "Garantías",
    descripcion: "Vigencia de garantías cubre el período de ejecución + 60 días hábiles",
    referencia: "Reglamento Ley 19.886 Art. 68 letra b)",
    checked: false,
    required: true,
  },

  /* ── Plazos ── */
  {
    id: "p1",
    categoria: "Plazos del Proceso",
    descripcion: "Período de publicación en Mercado Público ≥ 10 días hábiles (LP ≥ 20 días)",
    referencia: "Reglamento Art. 25 — Licitación Pública",
    checked: false,
    required: true,
  },
  {
    id: "p2",
    categoria: "Plazos del Proceso",
    descripcion: "Foro de Preguntas habilitado con respuestas publicadas ≥ 2 días antes del cierre",
    referencia: "Reglamento Art. 27 — Transparencia y publicidad",
    checked: false,
    required: true,
  },
  {
    id: "p3",
    categoria: "Plazos del Proceso",
    descripcion: "Acto de apertura de ofertas publicado con ≥ 24h de anticipación",
    referencia: "Reglamento Art. 33",
    checked: false,
    required: false,
  },

  /* ── Profesional Residente ── */
  {
    id: "r1",
    categoria: "Profesional Residente",
    descripcion: "Título profesional universitario (Ingeniero Civil, Constructor Civil o equivalente)",
    referencia: "OGUC Art. 1.2.2 / Ley 19.886 Bases Tipo MOP",
    checked: false,
    required: true,
  },
  {
    id: "r2",
    categoria: "Profesional Residente",
    descripcion: "Experiencia mínima acreditada de 5 años en obras de similar envergadura",
    referencia: "Bases Administrativas Tipo MINVU — Profesional Residente",
    checked: false,
    required: true,
  },
  {
    id: "r3",
    categoria: "Profesional Residente",
    descripcion: "Registro en Colegio Profesional vigente (si aplica per tipo de obra)",
    referencia: "DFL N°458 (LGUC) Art. 17",
    checked: false,
    required: false,
  },

  /* ── Documentación Legal ── */
  {
    id: "l1",
    categoria: "Documentación Legal",
    descripcion: "Certificado de Vigencia de la Empresa (máximo 30 días de antigüedad)",
    referencia: "Reglamento Art. 11 — Habilidad para contratar",
    checked: false,
    required: true,
  },
  {
    id: "l2",
    categoria: "Documentación Legal",
    descripcion: "Certificado de Deuda de Cotizaciones de Seguridad Social al día",
    referencia: "DL 3.500 / Ley 16.744 — Prevención de Riesgos",
    checked: false,
    required: true,
  },
  {
    id: "l3",
    categoria: "Documentación Legal",
    descripcion: "Inscripción habilitada en Registro de Proveedores (ChileProveedores)",
    referencia: "Ley 19.886 Art. 16 — Registro de Proveedores",
    checked: false,
    required: true,
  },
  {
    id: "l4",
    categoria: "Documentación Legal",
    descripcion: "Declaración Jurada de Inhabilidades (Art. 4 Ley 19.886)",
    referencia: "Ley 19.886 Art. 4 — Personas inhábiles para contratar",
    checked: false,
    required: true,
  },
];

const CATEGORIAS_ORDEN = [
  "Garantías",
  "Plazos del Proceso",
  "Profesional Residente",
  "Documentación Legal",
];

/* ─────────────────────────── helpers ────────────────────────────────── */

function clasificacionSuelo(ll: number, ip: number): string {
  // Carta de Plasticidad de Casagrande (USCS simplificada)
  if (ip === 0) return "NP — No Plástico (Arena / Grava)";
  if (ip < 7)   return "CL-ML — Limo-Arcilla de Baja Plasticidad";
  if (ll < 50) {
    if (ip < 0.73 * (ll - 20)) return "ML — Limo de Baja Plasticidad";
    return ip > 7 ? "CL — Arcilla de Baja Plasticidad" : "ML";
  }
  if (ip < 0.73 * (ll - 20)) return "MH — Limo de Alta Plasticidad";
  return "CH — Arcilla de Alta Plasticidad";
}

/* ─────────────────────────── sub-componente: Mecánica de Suelos ────── */

function PanelMecanicaSuelos() {
  const [atterberg, setAtterberg] = useState<AtterbergState>({ ll: "", lp: "" });
  const [proctor,   setProctor]   = useState<ProctorState>({
    densidadMaxima: "",
    humedadOptima:  "",
    densidadCampo:  "",
    humedadCampo:   "",
  });

  /* ── cálculos derivados ── */
  const derivados = useMemo(() => {
    const ll = parseFloat(atterberg.ll);
    const lp = parseFloat(atterberg.lp);
    const dMax  = parseFloat(proctor.densidadMaxima);
    const hOpt  = parseFloat(proctor.humedadOptima);
    const dCamp = parseFloat(proctor.densidadCampo);
    const hCamp = parseFloat(proctor.humedadCampo);

    const ipValido = !isNaN(ll) && !isNaN(lp) && ll > lp;
    const ip       = ipValido ? ll - lp : null;
    const clase    = ipValido ? clasificacionSuelo(ll, ip!) : null;

    const compactacion =
      !isNaN(dMax) && !isNaN(dCamp) && dMax > 0
        ? (dCamp / dMax) * 100
        : null;

    const deltaH =
      !isNaN(hOpt) && !isNaN(hCamp)
        ? hCamp - hOpt
        : null;

    // Cumple si compactación ≥ 95% (Vol. 5 Manual de Carreteras)
    const cumpleCompactacion =
      compactacion !== null ? compactacion >= 95 : null;

    return { ip, clase, compactacion, deltaH, cumpleCompactacion };
  }, [atterberg, proctor]);

  const fieldCls =
    "w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl py-4 px-5 text-sm font-black text-engineering-navy outline-none focus:border-engineering-navy/40 focus:ring-2 focus:ring-engineering-navy/10 transition-all shadow-inner tabular-nums";

  return (
    <div className="space-y-10">

      {/* ── Límites de Atterberg ── */}
      <EngineeringCard
        title="Límites de Atterberg"
        subtitle="Clasificación USCS // ASTM D4318 · NCh 1517"
        variant="navy"
      >
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <HUDFrame title="Límite Líquido (LL)">
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={atterberg.ll}
                  onChange={(e) => setAtterberg((p) => ({ ...p, ll: e.target.value }))}
                  placeholder="Ej: 42.5"
                  className={fieldCls}
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-[var(--text-muted)] uppercase">%</span>
              </div>
              <p className="text-[8px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-2">
                Ensayo Copa de Casagrande — ASTM D4318
              </p>
            </HUDFrame>

            <HUDFrame title="Límite Plástico (LP)">
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={atterberg.lp}
                  onChange={(e) => setAtterberg((p) => ({ ...p, lp: e.target.value }))}
                  placeholder="Ej: 18.3"
                  className={fieldCls}
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-[var(--text-muted)] uppercase">%</span>
              </div>
              <p className="text-[8px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-2">
                Ensayo de Rodado Manual — ASTM D4318
              </p>
            </HUDFrame>
          </div>

          {/* Resultados de Atterberg */}
          {derivados.ip !== null && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-6"
            >
              <TechnicalGlass className="p-7">
                <DataMetric
                  label="Índice de Plasticidad (IP)"
                  value={derivados.ip.toFixed(1)}
                  unit="%"
                  subValue="IP = LL − LP"
                />
              </TechnicalGlass>
              <TechnicalGlass className="p-7 md:col-span-2">
                <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">
                  Clasificación USCS (Carta de Casagrande)
                </p>
                <p className="text-lg font-black text-engineering-navy tracking-tight">
                  {derivados.clase}
                </p>
              </TechnicalGlass>
            </motion.div>
          )}
        </div>
      </EngineeringCard>

      {/* ── Proctor Modificado + Cono de Arena ── */}
      <EngineeringCard
        title="Compactación — Proctor Modificado / Cono de Arena"
        subtitle="Vol. 5 Manual de Carreteras MOP // ASTM D1557 · NCh 1534"
        variant="red"
        status={
          derivados.cumpleCompactacion === null
            ? undefined
            : derivados.cumpleCompactacion
            ? "CUMPLE MOP"
            : "NO CUMPLE"
        }
      >
        <div className="space-y-8">

          {/* Ensayo Proctor (laboratorio) */}
          <div>
            <p className="text-[9px] font-black text-engineering-navy uppercase tracking-widest mb-5 flex items-center gap-2">
              <Beaker size={13} />
              Ensayo Proctor Modificado (Laboratorio)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <HUDFrame title="Densidad Seca Máxima">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.001}
                    value={proctor.densidadMaxima}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, densidadMaxima: e.target.value }))
                    }
                    placeholder="Ej: 1.986"
                    className={fieldCls}
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-[var(--text-muted)] uppercase">
                    gr/cm³
                  </span>
                </div>
              </HUDFrame>
              <HUDFrame title="Humedad Óptima (h.ó.)">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={proctor.humedadOptima}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, humedadOptima: e.target.value }))
                    }
                    placeholder="Ej: 11.4"
                    className={fieldCls}
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-[var(--text-muted)] uppercase">%</span>
                </div>
              </HUDFrame>
            </div>
          </div>

          {/* Cono de Arena (terreno) */}
          <div>
            <p className="text-[9px] font-black text-engineering-navy uppercase tracking-widest mb-5 flex items-center gap-2">
              <Triangle size={13} />
              Ensayo Cono de Arena (Terreno — ASTM D1556 / NCh 1516)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <HUDFrame title="Densidad Seca en Terreno">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.001}
                    value={proctor.densidadCampo}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, densidadCampo: e.target.value }))
                    }
                    placeholder="Ej: 1.924"
                    className={fieldCls}
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-[var(--text-muted)] uppercase">
                    gr/cm³
                  </span>
                </div>
              </HUDFrame>
              <HUDFrame title="Humedad Natural Terreno">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={proctor.humedadCampo}
                    onChange={(e) =>
                      setProctor((p) => ({ ...p, humedadCampo: e.target.value }))
                    }
                    placeholder="Ej: 12.8"
                    className={fieldCls}
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[9px] font-black text-[var(--text-muted)] uppercase">%</span>
                </div>
              </HUDFrame>
            </div>
          </div>

          {/* Resultados Proctor */}
          {derivados.compactacion !== null && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <TechnicalGlass className="p-7">
                  <DataMetric
                    label="% Compactación"
                    value={derivados.compactacion.toFixed(1)}
                    unit="%"
                    subValue="ρd_campo / ρd_max × 100"
                  />
                </TechnicalGlass>
                {derivados.deltaH !== null && (
                  <TechnicalGlass className="p-7">
                    <DataMetric
                      label="Δ Humedad (campo − óptima)"
                      value={`${derivados.deltaH >= 0 ? "+" : ""}${derivados.deltaH.toFixed(1)}`}
                      unit="%"
                      subValue="Debe estar entre −2% y +2%"
                    />
                  </TechnicalGlass>
                )}
                <TechnicalGlass className="p-7">
                  <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">
                    Umbral Mínimo Vol. 5 MOP
                  </p>
                  <p className="text-2xl font-black text-engineering-navy">95 %</p>
                  <p className="text-[8px] font-bold text-[var(--text-muted)] uppercase tracking-wide mt-1">
                    Capas de relleno estructural
                  </p>
                </TechnicalGlass>
              </div>

              {/* Barra de compactación */}
              <HUDFrame title="Compactación vs. Límite Mínimo">
                <div className="space-y-3 pt-2">
                  <div className="h-4 bg-[var(--bg-base)] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(derivados.compactacion, 105)}%`,
                      }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      className={cn(
                        "h-full rounded-full",
                        derivados.cumpleCompactacion
                          ? "bg-gradient-to-r from-green-400 to-green-500"
                          : "bg-gradient-to-r from-engineering-red to-red-600"
                      )}
                    />
                  </div>
                  <div className="flex justify-between text-[8px] font-black uppercase tracking-widest">
                    <span className="text-[var(--text-muted)]">0%</span>
                    <span
                      className={cn(
                        derivados.cumpleCompactacion ? "text-green-600" : "text-engineering-red"
                      )}
                    >
                      {derivados.compactacion.toFixed(1)}%
                    </span>
                    <span className="text-[var(--text-muted)]">Límite: 95%</span>
                    <span className="text-[var(--text-muted)]">105%</span>
                  </div>
                </div>
              </HUDFrame>

              {/* Badge de cumplimiento */}
              <div
                className={cn(
                  "rounded-[2rem] border p-7 flex items-center justify-between gap-6 transition-all",
                  derivados.cumpleCompactacion
                    ? "bg-green-50 border-green-100"
                    : "bg-red-50 border-red-100"
                )}
              >
                <div className="flex items-center gap-5">
                  {derivados.cumpleCompactacion ? (
                    <div className="p-3 bg-green-100 rounded-2xl text-green-600">
                      <CheckCircle2 size={22} />
                    </div>
                  ) : (
                    <div className="p-3 bg-red-100 rounded-2xl text-engineering-red">
                      <XCircle size={22} />
                    </div>
                  )}
                  <div>
                    <p
                      className={cn(
                        "text-[11px] font-black uppercase tracking-widest",
                        derivados.cumpleCompactacion ? "text-green-700" : "text-engineering-red"
                      )}
                    >
                      {derivados.cumpleCompactacion
                        ? "Terreno cumple ≥ 95% — Manual de Carreteras Vol. 5"
                        : "Terreno no cumple — Requiere recompactación o estabilización"}
                    </p>
                    <p className="text-[9px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1">
                      ASTM D1556 / NCh 1516 · Vol. 5 MOP Chile
                    </p>
                  </div>
                </div>
                <StatusBadge
                  status={derivados.cumpleCompactacion ? "CUMPLE MOP" : "RECHAZADO"}
                  variant={derivados.cumpleCompactacion ? "green" : "red"}
                />
              </div>
            </motion.div>
          )}
        </div>
      </EngineeringCard>

      {/* Nota normativa */}
      <div className="flex items-start gap-4 p-6 bg-blue-50/50 border border-blue-100 rounded-2xl">
        <Info size={14} className="text-engineering-navy mt-0.5 shrink-0" />
        <p className="text-[9px] font-bold text-engineering-navy uppercase leading-relaxed tracking-[0.15em]">
          Referencia: Manual de Carreteras MOP — Volumen 5 (Normas y Procedimientos de Inspección).
          Límite de compactación del 95% aplica a capas de relleno estructural vial. Para
          subbases granulares se exige ≥ 98%. Los Límites de Atterberg deben determinarse según
          ASTM D4318 / NCh 1517.Of.79.
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────── componente principal ──────────────────── */

export default function LicitacionPage() {
  const [activeTab, setActiveTab] = useState<TabType>("auditoria");

  /* ── checklist state ── */
  const [checklist, setChecklist] = useState<ChecklistItem[]>(CHECKLIST_INICIAL);

  const toggleCheck = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const checkStats = useMemo(() => {
    const total    = checklist.length;
    const checked  = checklist.filter((c) => c.checked).length;
    const required = checklist.filter((c) => c.required && !c.checked).length;
    const pct      = Math.round((checked / total) * 100);
    return { total, checked, required, pct };
  }, [checklist]);

  const handleGeneratePDF = async (docType: string) => {
    await PDFService.generateTechnicalMemoPDF(
      {
        titulo:        docType,
        memo:          "Documento de licitación auditado bajo Ley 19.886 Chile.",
        datosTecnicos: {
          "Cumplimiento":  `${checkStats.pct}%`,
          "Ítems OK":      `${checkStats.checked}/${checkStats.total}`,
          "Críticos Pend": `${checkStats.required}`,
        },
      },
      "Licitación_Auditor_V7"
    );
  };

  const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: "auditoria",  label: "Auditoría IA",     icon: Bot        },
    { id: "checklist",  label: "Checklist 19.886",  icon: CheckSquare },
    { id: "suelos",     label: "Mecánica Suelos",   icon: Mountain   },
    { id: "contratos",  label: "Contratos Tipo",    icon: FileSignature },
  ];

  return (
    <div className="space-y-10 pb-20">

      {/* Telemetría */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <TelemetryCard label="Feed Mercado"         value="Live Sync" icon={Radio}      color="navy" />
        <TelemetryCard label="Licitaciones Activas" value="142"       icon={Gavel}      color="navy" />
        <TelemetryCard label="Checklist"            value={`${checkStats.pct}%`} icon={ShieldCheck} color="navy" />
        <TelemetryCard label="Ítems Críticos Pend." value={`${checkStats.required}`} icon={Zap} color={checkStats.required > 0 ? "red" : "navy"} />
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div>
          <h1 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">
            Búnker de Licitaciones
          </h1>
          <p className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-[0.4em] mt-1">
            Auditoría Ley 19.886 · Mercado Público Chile · Mecánica de Suelos
          </p>
        </div>

        {/* Tab selector */}
        <div className="flex gap-2 bg-[var(--bg-surface)] p-2 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest transition-all",
                activeTab === tab.id
                  ? "bg-engineering-navy text-[var(--text-primary)] shadow-lg"
                  : "text-[var(--text-muted)] hover:text-engineering-navy hover:bg-[var(--bg-base)]"
              )}
            >
              <tab.icon size={13} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contenido */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
        >
          {/* ── AUDITORÍA IA ── */}
          {activeTab === "auditoria" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-8 space-y-10">
                {/* Feed Mercado Público */}
                <TechnicalGlass className="p-10">
                  <div className="flex justify-between items-center mb-10">
                    <div>
                      <h3 className="text-xl font-black text-engineering-navy uppercase tracking-tighter flex items-center gap-4">
                        <Globe className="text-engineering-red" size={24} />
                        Feed Mercado Público
                      </h3>
                      <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mt-1">
                        Sincronizado Ley 19.886 // ChileProveedores
                      </p>
                    </div>
                    <button className="flex items-center gap-3 px-6 py-3 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest hover:text-engineering-navy hover:bg-[var(--bg-surface)] transition-all shadow-sm">
                      <History size={16} /> Historial
                    </button>
                  </div>

                  <div className="space-y-5">
                    {[
                      { id: "1234-56-LP24", name: "Mejoramiento Hospital Rancagua",             monto: "$450.000.000", cierre: "2 días"  },
                      { id: "5678-90-LE24", name: "Auditoría Eléctrica Municipalidad Maipú",    monto: "$12.000.000",  cierre: "15 horas" },
                      { id: "9012-34-LP24", name: "Construcción Sede Social Cerrillos",         monto: "$85.000.000",  cierre: "5 días"  },
                    ].map((lic) => (
                      <div
                        key={lic.id}
                        className="p-8 bg-[var(--bg-base)]/50 border border-[var(--border-subtle)] rounded-[2.5rem] group hover:bg-[var(--bg-surface)] hover:border-engineering-red transition-all flex justify-between items-center shadow-inner"
                      >
                        <div className="flex items-center gap-6">
                          <div className="w-16 h-16 rounded-[1.8rem] bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] group-hover:text-engineering-red transition-all shadow-sm">
                            <FileSignature size={28} />
                          </div>
                          <div>
                            <p className="text-[10px] font-black text-[var(--text-muted)] mb-1 tracking-widest">{lic.id}</p>
                            <h4 className="text-[15px] font-black text-engineering-navy uppercase tracking-tighter group-hover:text-engineering-red transition-colors">
                              {lic.name}
                            </h4>
                            <p className="text-[11px] font-black text-[var(--text-muted)] uppercase mt-1 tracking-widest">
                              {lic.monto} CLP
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Plazo Cierre</p>
                          <StatusBadge status={lic.cierre} variant="navy" />
                        </div>
                      </div>
                    ))}
                  </div>
                </TechnicalGlass>

                {/* Análisis IA */}
                <EngineeringCard
                  title="Análisis de Cláusulas IA"
                  subtitle="Motor Gemini // Protocolo Auditoría Alpha V7"
                  variant="navy"
                  status="COMPLETADO"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-5">
                      {[
                        { msg: "Garantía de Seriedad: 5% excede recomendación estándar.", status: "alert"   },
                        { msg: "Multas por retraso alineadas con bases tipo contraloría.",  status: "success" },
                        { msg: "Foro de preguntas cierra dentro del plazo legal mínimo.",  status: "success" },
                      ].map((ana, i) => (
                        <div
                          key={i}
                          className="flex gap-5 p-6 bg-[var(--bg-base)] rounded-[2rem] border border-[var(--border-subtle)] items-start shadow-inner group"
                        >
                          {ana.status === "alert" ? (
                            <AlertCircle className="text-engineering-red mt-1 shrink-0" size={20} />
                          ) : (
                            <ShieldCheck className="text-green-600 mt-1 shrink-0" size={20} />
                          )}
                          <p className="text-[11px] font-bold text-[var(--text-muted)] uppercase leading-relaxed tracking-tight group-hover:text-engineering-navy transition-colors">
                            {ana.msg}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="bg-[var(--bg-base)] rounded-[2.5rem] border border-[var(--border-subtle)] p-8 flex flex-col justify-center text-center space-y-6 shadow-inner">
                      <div className="w-16 h-16 bg-[var(--bg-surface)] rounded-[1.8rem] flex items-center justify-center mx-auto border border-[var(--border-subtle)] shadow-md">
                        <Cpu className="text-engineering-red" size={28} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-[12px] font-black text-[var(--text-muted)] uppercase tracking-widest">
                          Factibilidad Operativa
                        </h4>
                        <p className="text-4xl font-black text-engineering-navy tracking-tighter">84.2%</p>
                      </div>
                    </div>
                  </div>
                </EngineeringCard>
              </div>

              {/* Panel lateral */}
              <div className="lg:col-span-4 space-y-8">
                <EngineeringCard title="Chat Auditor IA" subtitle="Terminal de Inteligencia Legal" variant="navy">
                  <div className="h-[400px] bg-[var(--bg-base)] rounded-[2.5rem] border border-[var(--border-subtle)] mt-8 mb-6 flex flex-col p-6 shadow-inner">
                    <div className="flex-1 space-y-6 overflow-y-auto">
                      <div className="flex gap-4">
                        <div className="w-10 h-10 rounded-[1.2rem] bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] shrink-0 shadow-sm">
                          <Bot size={20} />
                        </div>
                        <div className="bg-[var(--bg-surface)] p-5 rounded-[1.8rem] rounded-tl-none border border-[var(--border-subtle)] shadow-sm">
                          <p className="text-[11px] font-bold text-[var(--text-muted)] uppercase leading-relaxed tracking-tight">
                            Protocolo Ley 19.886 activo. He detectado que la garantía de seriedad
                            podría exceder lo exigido. ¿Deseas el reporte detallado de cláusulas?
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-6 relative">
                      <input
                        type="text"
                        placeholder="Consultar al auditor..."
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl pl-6 pr-14 py-4 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red transition-all shadow-sm"
                      />
                      <button className="absolute right-3 top-1/2 -translate-y-1/2 p-3 text-[var(--text-primary)] hover:text-engineering-red transition-colors">
                        <Send size={18} />
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => handleGeneratePDF("REPORTE_AUDITORIA_19886")}
                    className="w-full py-5 bg-engineering-navy text-[var(--text-primary)] rounded-[2rem] font-black text-[11px] uppercase tracking-widest hover:bg-engineering-red transition-all shadow-lg flex items-center justify-center gap-3"
                  >
                    <FileDown size={16} /> Exportar Reporte PDF
                  </button>
                </EngineeringCard>

                <TechnicalGlass className="p-8">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-3 bg-[var(--bg-base)] rounded-2xl border border-[var(--border-subtle)] shadow-sm">
                      <Cpu className="text-[var(--text-muted)]" size={22} />
                    </div>
                    <div>
                      <h4 className="text-[11px] font-black text-engineering-navy uppercase tracking-widest">Telemetría de Auditoría</h4>
                      <p className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-widest mt-0.5">Motor: Online</p>
                    </div>
                  </div>
                  <DataMetric label="Progreso Checklist" value={checkStats.pct} unit="%" trend={checkStats.required === 0 ? 2 : -1} />
                </TechnicalGlass>
              </div>
            </div>
          )}

          {/* ── CHECKLIST LEY 19.886 ── */}
          {activeTab === "checklist" && (
            <div className="space-y-8">
              {/* Barra de progreso global */}
              <TechnicalGlass className="p-8">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="text-[13px] font-black text-engineering-navy uppercase tracking-tight flex items-center gap-3">
                      <CheckSquare size={18} className="text-engineering-red" />
                      Checklist Ley 19.886 — Mercado Público Chile
                    </h3>
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mt-1">
                      {checkStats.checked} de {checkStats.total} ítems verificados
                      {checkStats.required > 0 && ` · ${checkStats.required} requeridos pendientes`}
                    </p>
                  </div>
                  <StatusBadge
                    status={checkStats.required === 0 ? "COMPLETO" : `${checkStats.required} PENDIENTE`}
                    variant={checkStats.required === 0 ? "green" : "red"}
                  />
                </div>
                <div className="h-3 bg-[var(--bg-base)] rounded-full overflow-hidden">
                  <motion.div
                    animate={{ width: `${checkStats.pct}%` }}
                    transition={{ duration: 0.5 }}
                    className={cn(
                      "h-full rounded-full",
                      checkStats.pct === 100
                        ? "bg-gradient-to-r from-green-400 to-green-500"
                        : "bg-gradient-to-r from-engineering-navy to-blue-600"
                    )}
                  />
                </div>
              </TechnicalGlass>

              {/* Ítems agrupados por categoría */}
              {CATEGORIAS_ORDEN.map((cat) => {
                const items = checklist.filter((c) => c.categoria === cat);
                const catChecked = items.filter((c) => c.checked).length;
                return (
                  <div key={cat} className="space-y-3">
                    <div className="flex items-center gap-4 px-2">
                      <span className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[0.3em]">
                        {cat}
                      </span>
                      <div className="flex-1 h-px bg-[var(--bg-base)]" />
                      <span className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-widest">
                        {catChecked}/{items.length}
                      </span>
                    </div>

                    {items.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        onClick={() => toggleCheck(item.id)}
                        className={cn(
                          "flex items-start gap-5 p-6 border rounded-[2rem] cursor-pointer transition-all duration-300 group",
                          item.checked
                            ? "bg-green-50 border-green-100"
                            : item.required
                            ? "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-engineering-red/20"
                            : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-default)]"
                        )}
                      >
                        {/* Checkbox visual */}
                        <div
                          className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border-2 transition-all duration-300",
                            item.checked
                              ? "bg-green-500 border-green-500 text-[var(--text-primary)]"
                              : item.required
                              ? "border-engineering-red/30 bg-red-50"
                              : "border-[var(--border-default)] bg-[var(--bg-base)]"
                          )}
                        >
                          {item.checked ? (
                            <CheckCircle2 size={16} />
                          ) : (
                            <FileCheck size={14} className={item.required ? "text-engineering-red" : "text-[var(--text-muted)]"} />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p
                            className={cn(
                              "text-[11px] font-black uppercase tracking-wide leading-relaxed",
                              item.checked
                                ? "text-green-700"
                                : "text-[var(--text-secondary)] group-hover:text-engineering-navy"
                            )}
                          >
                            {item.descripcion}
                          </p>
                          <p className="text-[8px] font-bold text-[var(--text-muted)] uppercase tracking-widest mt-1">
                            {item.referencia}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {item.required && !item.checked && (
                            <span className="text-[8px] font-black bg-red-50 text-engineering-red border border-red-100 px-2 py-1 rounded-full uppercase tracking-widest">
                              REQUERIDO
                            </span>
                          )}
                          {item.checked && (
                            <span className="text-[8px] font-black bg-green-50 text-green-600 border border-green-100 px-2 py-1 rounded-full uppercase tracking-widest">
                              ✓ OK
                            </span>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                );
              })}

              {/* Botón exportar */}
              <button
                onClick={() => handleGeneratePDF("CHECKLIST_LEY_19886")}
                className="w-full py-5 bg-engineering-navy text-[var(--text-primary)] rounded-[2rem] font-black text-[11px] uppercase tracking-widest hover:bg-engineering-red transition-all shadow-lg flex items-center justify-center gap-3"
              >
                <FileDown size={16} /> Exportar Checklist PDF
              </button>
            </div>
          )}

          {/* ── MECÁNICA DE SUELOS ── */}
          {activeTab === "suelos" && <PanelMecanicaSuelos />}

          {/* ── CONTRATOS TIPO ── */}
          {activeTab === "contratos" && (
            <div className="space-y-8">
              {/* UTM 2026 banner */}
              <div className="flex items-center gap-4 p-5 bg-blue-50/60 border border-blue-100 rounded-[2rem]">
                <Scale size={18} className="text-engineering-navy shrink-0" />
                <div>
                  <p className="text-[10px] font-black text-engineering-navy uppercase tracking-[0.2em]">
                    UTM {UTM_2026.fecha} — {UTM_2026.fuente}
                  </p>
                  <p className="text-[13px] font-black text-engineering-navy">
                    1 UTM = ${UTM_2026.valor_clp.toLocaleString("es-CL")} CLP
                    <span className="text-[10px] text-[var(--text-muted)] ml-2">· Actualizar mensualmente en portal SII</span>
                  </p>
                </div>
              </div>

              {/* Umbrales Ley 19.886 */}
              <EngineeringCard title="Umbrales Ley 19.886 — 2026" subtitle="Licitaciones Públicas Chile // DS 250/2004 // UTM Feb-2026" variant="navy" status="VIGENTE">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  {UMBRALES_LICITACION_2026.map((u) => (
                    <div key={u.tipo} className="p-5 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-[1.5rem]">
                      <p className="text-[9px] font-black text-engineering-navy uppercase tracking-[0.2em] mb-1">{u.tipo}</p>
                      <p className="text-[14px] font-black text-engineering-navy">{u.rango_utm}</p>
                      <p className="text-[10px] font-bold text-[var(--text-muted)] mb-2">{u.rango_clp}</p>
                      <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">{u.descripcion}</p>
                    </div>
                  ))}
                </div>
              </EngineeringCard>

              {/* Modelos de contrato */}
              {MODELOS_CONTRATO.map((modelo) => (
                <EngineeringCard
                  key={modelo.id}
                  title={modelo.nombre}
                  subtitle={`Modalidad: ${modelo.modalidad}`}
                  variant="navy"
                  status="CChC 2024"
                >
                  <div className="space-y-6 mt-4">
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{modelo.descripcion}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 bg-green-50/60 border border-green-100 rounded-[1.5rem]">
                        <p className="text-[9px] font-black text-green-700 uppercase tracking-widest mb-2">Cuándo usar</p>
                        <ul className="space-y-1">
                          {modelo.cuando_usar.map((c, i) => (
                            <li key={i} className="flex items-start gap-2 text-[10px] text-[var(--text-secondary)]">
                              <ChevronRight size={10} className="text-green-600 shrink-0 mt-0.5" /> {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 bg-blue-50/40 border border-blue-100 rounded-[1.5rem]">
                        <p className="text-[9px] font-black text-engineering-navy uppercase tracking-widest mb-2">Ventajas</p>
                        <ul className="space-y-1">
                          {modelo.ventajas.map((v, i) => (
                            <li key={i} className="flex items-start gap-2 text-[10px] text-[var(--text-secondary)]">
                              <CheckCircle2 size={10} className="text-engineering-navy shrink-0 mt-0.5" /> {v}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Garantías */}
                    {modelo.garantias.length > 0 && (
                      <div>
                        <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Garantías</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {modelo.garantias.map((g, i) => (
                            <div key={i} className="p-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-sm">
                              <p className="text-[10px] font-black text-engineering-navy">{g.tipo}</p>
                              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">{g.monto_min}</p>
                              <p className="text-[9px] text-[var(--text-muted)] mt-0.5">{g.plazo}</p>
                              <p className="text-[9px] text-[var(--primary)] mt-0.5">{g.referencia}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Cláusulas */}
                    {modelo.clausulas_tipo.length > 0 && (
                      <div>
                        <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-3">Cláusulas Tipo</p>
                        <div className="space-y-2">
                          {modelo.clausulas_tipo.map((c) => (
                            <div key={c.numero} className="p-3 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-[9px] font-black bg-engineering-navy text-[var(--text-primary)] px-2 py-0.5 rounded">{c.numero}</span>
                                <span className="text-[10px] font-black text-engineering-navy">{c.titulo}</span>
                                {c.referencia_legal && (
                                  <span className="text-[8px] text-[var(--text-muted)] ml-auto">{c.referencia_legal}</span>
                                )}
                              </div>
                              <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">{c.contenido}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Multas */}
                    {modelo.multas.length > 0 && (
                      <div className="p-4 bg-red-50/40 border border-red-100 rounded-[1.5rem]">
                        <p className="text-[9px] font-black text-red-700 uppercase tracking-widest mb-2">Multas y Sanciones</p>
                        {modelo.multas.map((m, i) => (
                          <div key={i} className="flex items-start gap-2 text-[10px] text-[var(--text-secondary)] mb-1">
                            <AlertCircle size={10} className="text-red-500 shrink-0 mt-0.5" />
                            <span><strong>{m.tipo}:</strong> {m.valor} — Tope máximo: {m.tope_maximo}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </EngineeringCard>
              ))}

              {/* EDP estructura */}
              <EngineeringCard title="Estado de Pago (EDP) — Estructura Estándar" subtitle="Control financiero mensual // CChC §4 · DS 250/2004 Art.60" variant="navy" status="ESTÁNDAR">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                  {CAMPOS_EDP.map((c) => (
                    <div key={c.orden} className="flex items-start gap-3 p-3 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl">
                      <span className="text-[10px] font-black bg-engineering-navy text-[var(--text-primary)] w-5 h-5 rounded flex items-center justify-center shrink-0">{c.orden}</span>
                      <div>
                        <p className="text-[10px] font-black text-engineering-navy">{c.campo}</p>
                        <p className="text-[9px] text-[var(--text-muted)]">{c.descripcion}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </EngineeringCard>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
