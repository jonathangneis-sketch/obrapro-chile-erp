"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Box,
  Users,
  Cpu,
  Layers,
  FileOutput,
  Check,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Info,
  Download,
  Building2,
  RefreshCw,
  Grid3x3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PanelBIM5D } from "./PanelBIM5D";

type ActiveBIMTab = "peb" | "visor";

// ─── TYPES ──────────────────────────────────────────────────────────────────
interface PEBData {
  // Sección 1 — Identificación del Proyecto
  nombreProyecto: string;
  mandante: string;
  codigoProyecto: string;
  region: string;
  tipoObra: string;
  superficieM2: number;
  presupuestoUF: number;
  fechaInicio: string;
  fechaTermino: string;
  licitacionId: string;

  // Sección 2 — Equipo BIM
  coordinadorBIM: string;
  modeladorArq: string;
  modeladorEst: string;
  modeladorMep: string;
  gerenteBIM: string;
  ito: string;

  // Sección 3 — Usos BIM declarados
  usosBIM: string[];

  // Sección 4 — Software
  softwareArq: string;
  softwareEst: string;
  softwareMep: string;
  softwareCDE: string;
  softwareCoord: string;

  // Sección 5 — LOD por disciplina
  lodArquitectura: string;
  lodEstructura: string;
  lodElectrico: string;
  lodSanitario: string;
  lodGas: string;
  lodClimatizacion: string;

  // Sección 6 — CDE
  nombreCDE: string;
  urlCDE: string;
  convNaming: string;
  estandarISO: boolean;
}

const USOS_BIM_DISPONIBLES = [
  { id: "disenio", label: "Diseño con modelo BIM", norma: "Uso 01" },
  {
    id: "coordinacion",
    label: "Coordinación y detección de interferencias (Clash)",
    norma: "Uso 02",
  },
  {
    id: "cubicacion",
    label: "Cubicación y toma de cantidades (BIM 5D)",
    norma: "Uso 03",
  },
  {
    id: "planificacion",
    label: "Planificación 4D (vinculación Gantt-Modelo)",
    norma: "Uso 04",
  },
  {
    id: "sustentabilidad",
    label: "Análisis de sustentabilidad (BIM 6D)",
    norma: "Uso 05",
  },
  {
    id: "constructibilidad",
    label: "Análisis de constructibilidad",
    norma: "Uso 06",
  },
  {
    id: "registro",
    label: "Modelo As-Built (registro final)",
    norma: "Uso 07",
  },
  {
    id: "facility",
    label: "Gestión de activos (Facility Management / BIM 7D)",
    norma: "Uso 08",
  },
];

const LOD_OPTIONS = [
  "LOD 100",
  "LOD 200",
  "LOD 300",
  "LOD 350",
  "LOD 400",
  "LOD 500",
];

const INITIAL_PEB: PEBData = {
  nombreProyecto: "",
  mandante: "",
  codigoProyecto: "",
  region: "",
  tipoObra: "Edificación Pública",
  superficieM2: 0,
  presupuestoUF: 0,
  fechaInicio: "",
  fechaTermino: "",
  licitacionId: "",
  coordinadorBIM: "",
  modeladorArq: "",
  modeladorEst: "",
  modeladorMep: "",
  gerenteBIM: "",
  ito: "",
  usosBIM: ["disenio", "coordinacion", "cubicacion"],
  softwareArq: "Autodesk Revit",
  softwareEst: "Autodesk Revit",
  softwareMep: "Autodesk Revit",
  softwareCDE: "ObraPro CDE",
  softwareCoord: "Autodesk Navisworks",
  lodArquitectura: "LOD 300",
  lodEstructura: "LOD 300",
  lodElectrico: "LOD 200",
  lodSanitario: "LOD 200",
  lodGas: "LOD 200",
  lodClimatizacion: "LOD 200",
  nombreCDE: "ObraPro CDE",
  urlCDE: "https://app.obrapro.cl/cde",
  convNaming: "ISO 19650",
  estandarISO: true,
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function SectionHeader({
  icon: Icon,
  title,
  subtitle,
  open,
  onToggle,
}: {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center justify-between p-6 text-left group"
    >
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
          <Icon
            size={18}
            className="text-blue-500 dark:text-blue-400"
            strokeWidth={1.5}
          />
        </div>
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--text-primary)] dark:text-zinc-100">
            {title}
          </h3>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>
      <div className="text-[var(--text-secondary)] group-hover:text-zinc-300 transition-colors">
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </div>
    </button>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)] dark:text-[var(--text-muted)] block">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-11 bg-[var(--bg-surface)] dark:bg-zinc-800 border border-[var(--border-subtle)] dark:border-zinc-700 rounded-xl px-4 text-sm font-medium text-[var(--text-primary)] dark:text-zinc-100 outline-none focus:border-blue-500 transition-all placeholder-zinc-400 dark:placeholder-zinc-600"
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)] dark:text-[var(--text-muted)] block">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 bg-[var(--bg-surface)] dark:bg-zinc-800 border border-[var(--border-subtle)] dark:border-zinc-700 rounded-xl px-4 text-sm font-medium text-[var(--text-primary)] dark:text-zinc-100 outline-none focus:border-blue-500 transition-all appearance-none"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── PDF EXPORT ───────────────────────────────────────────────────────────────
function exportPEB(peb: PEBData) {
  const usosStr = USOS_BIM_DISPONIBLES.filter((u) => peb.usosBIM.includes(u.id))
    .map((u) => `• ${u.norma}: ${u.label}`)
    .join("\n");

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: Arial, sans-serif; font-size: 10pt; color: #1a1a2e; background: white; padding: 20mm; }
    .header { border-bottom: 3px solid #2D6BE4; padding-bottom: 12px; margin-bottom: 20px; display:flex; justify-content:space-between; align-items:flex-end; }
    .header h1 { font-size: 18pt; font-weight: 900; color: #2D6BE4; text-transform: uppercase; letter-spacing: -0.5px; }
    .header .meta { font-size: 8pt; color: #64748B; text-align: right; }
    .badge { display: inline-block; padding: 2px 8px; background: #EFF6FF; color: #2D6BE4; border-radius: 4px; font-size: 7pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
    h2 { font-size: 11pt; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; color: #2D6BE4; border-left: 3px solid #2D6BE4; padding-left: 8px; margin: 16px 0 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 8px; }
    .field { border: 1px solid #E2E8F0; border-radius: 6px; padding: 8px 10px; }
    .field label { font-size: 7pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #94A3B8; display:block; margin-bottom:3px; }
    .field span { font-size: 9pt; font-weight: 700; color: #1E293B; }
    .usos { list-style: none; }
    .usos li { padding: 5px 8px; border-radius: 4px; background: #F0F9FF; color: #0369A1; font-size: 8pt; font-weight: 700; margin-bottom: 4px; }
    .lod-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .lod-item { border: 1px solid #E2E8F0; border-radius: 6px; padding: 8px; text-align:center; }
    .lod-item label { font-size: 7pt; font-weight: 700; text-transform: uppercase; color: #94A3B8; display:block; margin-bottom: 4px; }
    .lod-item .val { font-size: 11pt; font-weight: 900; color: #2D6BE4; }
    .footer { margin-top: 24px; padding-top: 12px; border-top: 1px solid #E2E8F0; font-size: 7pt; color: #94A3B8; display:flex; justify-content:space-between; }
    .iso-badge { background: #16A34A; color: white; padding: 2px 8px; border-radius: 4px; font-size: 7pt; font-weight: 700; }
    .warning { background: #FFF7ED; border: 1px solid #F59E0B; border-radius: 6px; padding: 8px 12px; font-size: 8pt; color: #92400E; margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div style="font-size:7pt;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#64748B;margin-bottom:4px;">Plan de Ejecución BIM</div>
      <h1>ObraPro <span style="color:#1E293B;">BIM</span></h1>
      <div style="margin-top:4px;">
        <span class="badge">ISO 19650</span>
        <span class="badge" style="margin-left:4px;">Estándar BIM-MOP Chile 2025</span>
      </div>
    </div>
    <div class="meta">
      <div><strong>Código Proyecto:</strong> ${peb.codigoProyecto || "—"}</div>
      <div><strong>ID Licitación:</strong> ${peb.licitacionId || "—"}</div>
      <div><strong>Generado:</strong> ${new Date().toLocaleDateString("es-CL")}</div>
      <div><strong>CDE:</strong> ObraPro Chile</div>
    </div>
  </div>

  ${!peb.nombreProyecto ? '<div class="warning">⚠️ Este PEB es preliminar. Complete todos los campos antes de su presentación oficial.</div>' : ""}

  <h2>1. Identificación del Proyecto</h2>
  <div class="grid">
    <div class="field"><label>Nombre del Proyecto</label><span>${peb.nombreProyecto || "—"}</span></div>
    <div class="field"><label>Mandante / Propietario</label><span>${peb.mandante || "—"}</span></div>
    <div class="field"><label>Tipo de Obra</label><span>${peb.tipoObra}</span></div>
    <div class="field"><label>Región</label><span>${peb.region || "—"}</span></div>
    <div class="field"><label>Superficie Total</label><span>${peb.superficieM2 || 0} m²</span></div>
    <div class="field"><label>Presupuesto (UF)</label><span>${peb.presupuestoUF ? `UF ${peb.presupuestoUF.toLocaleString("es-CL")}` : "—"}</span></div>
    <div class="field"><label>Fecha Inicio</label><span>${peb.fechaInicio || "—"}</span></div>
    <div class="field"><label>Fecha Término</label><span>${peb.fechaTermino || "—"}</span></div>
  </div>

  <h2>2. Equipo BIM del Proyecto</h2>
  <div class="grid">
    <div class="field"><label>Coordinador BIM</label><span>${peb.coordinadorBIM || "—"}</span></div>
    <div class="field"><label>Gerente BIM / BIM Manager</label><span>${peb.gerenteBIM || "—"}</span></div>
    <div class="field"><label>Modelador Arquitectura</label><span>${peb.modeladorArq || "—"}</span></div>
    <div class="field"><label>Modelador Estructura</label><span>${peb.modeladorEst || "—"}</span></div>
    <div class="field"><label>Modelador MEP</label><span>${peb.modeladorMep || "—"}</span></div>
    <div class="field"><label>ITO / Inspector</label><span>${peb.ito || "—"}</span></div>
  </div>

  <h2>3. Usos BIM Declarados</h2>
  <ul class="usos">
    ${USOS_BIM_DISPONIBLES.filter((u) => peb.usosBIM.includes(u.id))
      .map((u) => `<li>${u.norma} — ${u.label}</li>`)
      .join("")}
  </ul>

  <h2>4. Software BIM Autorizado</h2>
  <div class="grid">
    <div class="field"><label>Software Arquitectura</label><span>${peb.softwareArq}</span></div>
    <div class="field"><label>Software Estructura</label><span>${peb.softwareEst}</span></div>
    <div class="field"><label>Software MEP</label><span>${peb.softwareMep}</span></div>
    <div class="field"><label>Software Coordinación</label><span>${peb.softwareCoord}</span></div>
    <div class="field"><label>CDE (Entorno Datos Común)</label><span>${peb.softwareCDE}</span></div>
    <div class="field"><label>Convención Nombres</label><span>${peb.convNaming}</span></div>
  </div>

  <h2>5. Niveles de Desarrollo (LOD)</h2>
  <div class="lod-grid">
    <div class="lod-item"><label>Arquitectura</label><div class="val">${peb.lodArquitectura}</div></div>
    <div class="lod-item"><label>Estructura</label><div class="val">${peb.lodEstructura}</div></div>
    <div class="lod-item"><label>Eléctrico</label><div class="val">${peb.lodElectrico}</div></div>
    <div class="lod-item"><label>Sanitario</label><div class="val">${peb.lodSanitario}</div></div>
    <div class="lod-item"><label>Gas</label><div class="val">${peb.lodGas}</div></div>
    <div class="lod-item"><label>Climatización</label><div class="val">${peb.lodClimatizacion}</div></div>
  </div>

  <h2>6. Entorno de Datos Común (CDE)</h2>
  <div class="grid">
    <div class="field"><label>Nombre CDE</label><span>${peb.nombreCDE}</span></div>
    <div class="field"><label>URL de acceso</label><span>${peb.urlCDE}</span></div>
    <div class="field"><label>Estándar de nomenclatura</label><span>${peb.convNaming}</span></div>
    <div class="field"><label>Cumplimiento ISO 19650</label><span class="iso-badge">${peb.estandarISO ? "✓ Conforme" : "No declarado"}</span></div>
  </div>

  <div class="footer">
    <div>Generado por ObraPro Chile · Plan BIM MOP 2025–2028 · ISO 19650</div>
    <div>${new Date().toLocaleString("es-CL")}</div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (win) {
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 500);
  }
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
interface Props {
  proyectoId: string | null;
  proyectoNombre?: string;
  mandante?: string;
  region?: string;
  superficie?: number;
  tipo?: string;
}

export function PanelBIM({
  proyectoId,
  proyectoNombre,
  mandante,
  region,
  superficie,
  tipo,
}: Props) {
  const storageKey = `bim_peb_${proyectoId}`;
  const [peb, setPeb] = useState<PEBData>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return { ...INITIAL_PEB, ...JSON.parse(saved) };
    } catch {
      /* silent */
    }
    return {
      ...INITIAL_PEB,
      nombreProyecto: proyectoNombre || "",
      mandante: mandante || "",
      region: region || "",
      superficieM2: superficie || 0,
      tipoObra: tipo || "Edificación Pública",
    };
  });

  const [activeTab, setActiveTab] = useState<ActiveBIMTab>("visor");
  const [sections, setSections] = useState({
    proyecto: true,
    equipo: false,
    usos: false,
    software: false,
    lod: false,
    cde: false,
  });
  const [saved, setSaved] = useState(false);

  const update = useCallback(
    <K extends keyof PEBData>(key: K, val: PEBData[K]) => {
      setPeb((prev) => ({ ...prev, [key]: val }));
      setSaved(false);
    },
    [],
  );

  const save = () => {
    localStorage.setItem(storageKey, JSON.stringify(peb));
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const toggleSection = (s: keyof typeof sections) =>
    setSections((prev) => ({ ...prev, [s]: !prev[s] }));

  const toggleUso = (id: string) =>
    update(
      "usosBIM",
      peb.usosBIM.includes(id)
        ? peb.usosBIM.filter((u) => u !== id)
        : [...peb.usosBIM, id],
    );

  const completeness = (() => {
    const fields = [
      peb.nombreProyecto,
      peb.mandante,
      peb.region,
      peb.coordinadorBIM,
      peb.gerenteBIM,
    ];
    const filled = fields.filter(Boolean).length;
    return Math.round((filled / fields.length) * 100);
  })();

  const sectionClass =
    "border border-[var(--border-default)] rounded-2xl overflow-hidden bg-[var(--bg-surface)] mb-4 shadow-sm dark:shadow-none";
  const bodyClass = "px-6 pb-6 pt-2";

  return (
    <div className="space-y-6">
      {/* Tabs Menu */}
      <div className="flex items-center gap-1 p-1 bg-[var(--bg-elevated)]/50 rounded-xl w-fit border border-[var(--border-default)]">
        <button
          onClick={() => setActiveTab("visor")}
          className={cn(
            "px-6 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all",
            activeTab === "visor"
              ? "bg-[var(--bg-surface)] dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:hover:text-zinc-300",
          )}
        >
          Visor 5D
        </button>
        <button
          onClick={() => setActiveTab("peb")}
          className={cn(
            "px-6 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all",
            activeTab === "peb"
              ? "bg-[var(--bg-surface)] dark:bg-zinc-800 text-blue-600 dark:text-blue-400 shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:hover:text-zinc-300",
          )}
        >
          Plan de Ejecución (PEB)
        </button>
      </div>

      {activeTab === "visor" && proyectoId ? (
        <PanelBIM5D proyectoId={proyectoId} />
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center">
                  <Box
                    size={16}
                    className="text-blue-500 dark:text-blue-400"
                    strokeWidth={1.5}
                  />
                </div>
                <h2 className="text-lg font-black uppercase tracking-tighter text-[var(--text-primary)] dark:text-zinc-100">
                  Plan de Ejecución BIM
                </h2>
                <span className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full bg-blue-600/10 text-blue-400 border border-blue-500/20">
                  ISO 19650
                </span>
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                Requerido para licitaciones MOP · Plan BIM-MOP 2025–2028
              </p>
            </div>
            <div className="flex items-center gap-3">
              {/* Completeness */}
              <div className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-elevated)] dark:bg-zinc-800 rounded-xl border border-[var(--border-subtle)] dark:border-zinc-700">
                <div className="w-16 h-1.5 rounded-full bg-[var(--bg-elevated)] dark:bg-zinc-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-500"
                    style={{ width: `${completeness}%` }}
                  />
                </div>
                <span className="text-[10px] font-black text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
                  {completeness}% completo
                </span>
              </div>
              <button
                onClick={save}
                className={cn(
                  "flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                  saved
                    ? "bg-emerald-50 dark:bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                    : "bg-[var(--bg-surface)] dark:bg-zinc-800 text-[var(--text-secondary)] dark:text-zinc-300 border border-[var(--border-subtle)] dark:border-zinc-700 hover:border-blue-500",
                )}
              >
                {saved ? (
                  <>
                    <Check size={14} /> Guardado
                  </>
                ) : (
                  <>
                    <RefreshCw size={14} /> Guardar
                  </>
                )}
              </button>
              <button
                onClick={() => exportPEB(peb)}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/30"
              >
                <Download size={14} /> Exportar PDF
              </button>
            </div>
          </div>

          {/* Alert MOP */}
          <div className="flex items-start gap-3 px-5 py-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
            <Info
              size={16}
              className="text-amber-400 shrink-0 mt-0.5"
              strokeWidth={2}
            />
            <p className="text-[11px] font-bold text-amber-300">
              Este documento genera el{" "}
              <strong>PEB (Plan de Ejecución BIM)</strong> exigido por las bases
              de licitación MOP/SERVIU. Complete todos los campos y exporte el
              PDF para incluirlo en su propuesta técnica.
            </p>
          </div>

          {/* ── SECCIÓN 1: Proyecto ── */}
          <div className={sectionClass}>
            <SectionHeader
              icon={Building2}
              title="1. Identificación del Proyecto"
              subtitle="Datos generales e identificadores"
              open={sections.proyecto}
              onToggle={() => toggleSection("proyecto")}
            />
            <AnimatePresence initial={false}>
              {sections.proyecto && (
                <motion.div
                  key="s1"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className={bodyClass}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <InputField
                        label="Nombre del Proyecto"
                        value={peb.nombreProyecto}
                        onChange={(v) => update("nombreProyecto", v)}
                        placeholder="Ej: Mejoramiento Establecimiento Educacional"
                      />
                      <InputField
                        label="Mandante / Propietario"
                        value={peb.mandante}
                        onChange={(v) => update("mandante", v)}
                        placeholder="Ej: MINVU Región Metropolitana"
                      />
                      <InputField
                        label="Código del Proyecto"
                        value={peb.codigoProyecto}
                        onChange={(v) => update("codigoProyecto", v)}
                        placeholder="Ej: MOP-2026-001"
                      />
                      <InputField
                        label="ID Licitación (Mercado Público)"
                        value={peb.licitacionId}
                        onChange={(v) => update("licitacionId", v)}
                        placeholder="Ej: 1234-5-LE26"
                      />
                      <InputField
                        label="Región"
                        value={peb.region}
                        onChange={(v) => update("region", v)}
                        placeholder="Ej: Metropolitana"
                      />
                      <InputField
                        label="Tipo de Obra"
                        value={peb.tipoObra}
                        onChange={(v) => update("tipoObra", v)}
                        placeholder="Ej: Edificación Pública"
                      />
                      <InputField
                        label="Superficie Total (m²)"
                        value={peb.superficieM2}
                        onChange={(v) => update("superficieM2", Number(v))}
                        type="number"
                      />
                      <InputField
                        label="Presupuesto (UF)"
                        value={peb.presupuestoUF}
                        onChange={(v) => update("presupuestoUF", Number(v))}
                        type="number"
                      />
                      <InputField
                        label="Fecha Inicio"
                        value={peb.fechaInicio}
                        onChange={(v) => update("fechaInicio", v)}
                        type="date"
                      />
                      <InputField
                        label="Fecha Término Proyectada"
                        value={peb.fechaTermino}
                        onChange={(v) => update("fechaTermino", v)}
                        type="date"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── SECCIÓN 2: Equipo ── */}
          <div className={sectionClass}>
            <SectionHeader
              icon={Users}
              title="2. Equipo BIM del Proyecto"
              subtitle="Roles y responsabilidades (ISO 19650-2)"
              open={sections.equipo}
              onToggle={() => toggleSection("equipo")}
            />
            <AnimatePresence initial={false}>
              {sections.equipo && (
                <motion.div
                  key="s2"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className={bodyClass}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <InputField
                        label="Coordinador BIM"
                        value={peb.coordinadorBIM}
                        onChange={(v) => update("coordinadorBIM", v)}
                        placeholder="Nombre completo"
                      />
                      <InputField
                        label="BIM Manager / Gerente BIM"
                        value={peb.gerenteBIM}
                        onChange={(v) => update("gerenteBIM", v)}
                        placeholder="Nombre completo"
                      />
                      <InputField
                        label="Modelador — Arquitectura"
                        value={peb.modeladorArq}
                        onChange={(v) => update("modeladorArq", v)}
                        placeholder="Nombre completo"
                      />
                      <InputField
                        label="Modelador — Estructura"
                        value={peb.modeladorEst}
                        onChange={(v) => update("modeladorEst", v)}
                        placeholder="Nombre completo"
                      />
                      <InputField
                        label="Modelador — MEP (Instalaciones)"
                        value={peb.modeladorMep}
                        onChange={(v) => update("modeladorMep", v)}
                        placeholder="Nombre completo"
                      />
                      <InputField
                        label="ITO / Inspector Técnico"
                        value={peb.ito}
                        onChange={(v) => update("ito", v)}
                        placeholder="Nombre completo"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── SECCIÓN 3: Usos BIM ── */}
          <div className={sectionClass}>
            <SectionHeader
              icon={Cpu}
              title="3. Usos BIM Declarados"
              subtitle={`${peb.usosBIM.length} uso(s) seleccionado(s) · Estándar BIM-MOP`}
              open={sections.usos}
              onToggle={() => toggleSection("usos")}
            />
            <AnimatePresence initial={false}>
              {sections.usos && (
                <motion.div
                  key="s3"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className={bodyClass}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {USOS_BIM_DISPONIBLES.map((uso) => {
                        const active = peb.usosBIM.includes(uso.id);
                        return (
                          <button
                            key={uso.id}
                            onClick={() => toggleUso(uso.id)}
                            className={cn(
                              "flex items-start gap-3 p-4 rounded-xl border text-left transition-all",
                              active
                                ? "border-blue-500/40 bg-blue-50 dark:bg-blue-600/10"
                                : "border-[var(--border-subtle)] dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600",
                            )}
                          >
                            <div
                              className={cn(
                                "w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all",
                                active
                                  ? "border-blue-500 bg-blue-500"
                                  : "border-zinc-300 dark:border-zinc-600",
                              )}
                            >
                              {active && (
                                <Check
                                  size={10}
                                  className="text-white"
                                  strokeWidth={3}
                                />
                              )}
                            </div>
                            <div>
                              <p
                                className={cn(
                                  "text-[10px] font-black uppercase tracking-widest",
                                  active
                                    ? "text-blue-500 dark:text-blue-300"
                                    : "text-[var(--text-secondary)]",
                                )}
                              >
                                {uso.norma}
                              </p>
                              <p
                                className={cn(
                                  "text-sm font-medium mt-0.5",
                                  active
                                    ? "text-[var(--text-primary)] dark:text-zinc-100"
                                    : "text-[var(--text-secondary)] dark:text-[var(--text-muted)]",
                                )}
                              >
                                {uso.label}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── SECCIÓN 4: Software ── */}
          <div className={sectionClass}>
            <SectionHeader
              icon={Grid3x3}
              title="4. Software BIM Autorizado"
              subtitle="Herramientas de producción y coordinación"
              open={sections.software}
              onToggle={() => toggleSection("software")}
            />
            <AnimatePresence initial={false}>
              {sections.software && (
                <motion.div
                  key="s4"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className={bodyClass}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {[
                        {
                          label: "Software Arquitectura",
                          key: "softwareArq" as const,
                          opts: [
                            "Autodesk Revit",
                            "Archicad",
                            "Vectorworks",
                            "Allplan",
                          ],
                        },
                        {
                          label: "Software Estructura",
                          key: "softwareEst" as const,
                          opts: [
                            "Autodesk Revit",
                            "Tekla Structures",
                            "Advance Steel",
                            "Allplan Engineering",
                          ],
                        },
                        {
                          label: "Software MEP (Instalaciones)",
                          key: "softwareMep" as const,
                          opts: [
                            "Autodesk Revit MEP",
                            "MagiCAD",
                            "Plancal Nova",
                            "AutoCAD MEP",
                          ],
                        },
                        {
                          label: "Software Coordinación / Clash",
                          key: "softwareCoord" as const,
                          opts: [
                            "Autodesk Navisworks",
                            "Solibri",
                            "BIM Collab",
                            "Trimble Connect",
                          ],
                        },
                        {
                          label: "CDE (Entorno Datos Común)",
                          key: "softwareCDE" as const,
                          opts: [
                            "ObraPro CDE",
                            "Autodesk Construction Cloud",
                            "Procore",
                            "Trimble Connect",
                            "BIM 360",
                          ],
                        },
                      ].map((sf) => (
                        <SelectField
                          key={sf.key}
                          label={sf.label}
                          value={peb[sf.key]}
                          onChange={(v) => update(sf.key, v)}
                          options={sf.opts}
                        />
                      ))}
                      <InputField
                        label="Convención de Nomenclatura"
                        value={peb.convNaming}
                        onChange={(v) => update("convNaming", v)}
                        placeholder="Ej: ISO 19650"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── SECCIÓN 5: LOD ── */}
          <div className={sectionClass}>
            <SectionHeader
              icon={Layers}
              title="5. Niveles de Desarrollo (LOD)"
              subtitle="Level of Development por disciplina · BIM Forum 2023"
              open={sections.lod}
              onToggle={() => toggleSection("lod")}
            />
            <AnimatePresence initial={false}>
              {sections.lod && (
                <motion.div
                  key="s5"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className={bodyClass}>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
                      {[
                        {
                          label: "Arquitectura",
                          key: "lodArquitectura" as const,
                        },
                        { label: "Estructura", key: "lodEstructura" as const },
                        { label: "Eléctrico", key: "lodElectrico" as const },
                        { label: "Sanitario", key: "lodSanitario" as const },
                        { label: "Gas", key: "lodGas" as const },
                        {
                          label: "Climatización",
                          key: "lodClimatizacion" as const,
                        },
                      ].map((disc) => (
                        <div key={disc.key} className="space-y-1.5">
                          <label className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)] dark:text-[var(--text-muted)] block">
                            {disc.label}
                          </label>
                          <select
                            value={peb[disc.key]}
                            onChange={(e) => update(disc.key, e.target.value)}
                            className="w-full h-11 bg-[var(--bg-surface)] dark:bg-zinc-800 border border-[var(--border-subtle)] dark:border-zinc-700 rounded-xl px-4 text-sm font-black text-blue-600 dark:text-blue-400 outline-none focus:border-blue-500 transition-all appearance-none"
                          >
                            {LOD_OPTIONS.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    <div className="mt-5 p-4 bg-[var(--bg-base)] dark:bg-zinc-800/50 rounded-xl border border-[var(--border-subtle)] dark:border-zinc-700">
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)] dark:text-[var(--text-muted)]">
                          Referencia:
                        </strong>{" "}
                        LOD 100 = Conceptual · LOD 200 = Aproximado · LOD 300 =
                        Preciso para construcción · LOD 350 = Coordinado · LOD
                        400 = Fabricación · LOD 500 = As-Built
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── SECCIÓN 6: CDE ── */}
          <div className={sectionClass}>
            <SectionHeader
              icon={FileOutput}
              title="6. Entorno de Datos Común (CDE)"
              subtitle="Common Data Environment · ISO 19650"
              open={sections.cde}
              onToggle={() => toggleSection("cde")}
            />
            <AnimatePresence initial={false}>
              {sections.cde && (
                <motion.div
                  key="s6"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                >
                  <div className={bodyClass}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <InputField
                        label="Nombre del CDE"
                        value={peb.nombreCDE}
                        onChange={(v) => update("nombreCDE", v)}
                      />
                      <InputField
                        label="URL de acceso al CDE"
                        value={peb.urlCDE}
                        onChange={(v) => update("urlCDE", v)}
                      />
                      <InputField
                        label="Convención de nombres de archivos"
                        value={peb.convNaming}
                        onChange={(v) => update("convNaming", v)}
                      />
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)] dark:text-[var(--text-muted)] block">
                          Cumplimiento ISO 19650
                        </label>
                        <button
                          onClick={() =>
                            update("estandarISO", !peb.estandarISO)
                          }
                          className={cn(
                            "w-full h-11 flex items-center justify-center gap-3 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all",
                            peb.estandarISO
                              ? "bg-emerald-50 dark:bg-emerald-600/20 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                              : "bg-[var(--bg-surface)] dark:bg-zinc-800 border-[var(--border-subtle)] dark:border-zinc-700 text-[var(--text-secondary)]",
                          )}
                        >
                          {peb.estandarISO ? (
                            <>
                              <Check size={14} /> Conforme ISO 19650
                            </>
                          ) : (
                            <>No declarado</>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── PREVIEW FOOTER ── */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-5 rounded-2xl border border-[var(--border-subtle)] dark:border-zinc-700 bg-[var(--bg-base)] dark:bg-zinc-800/50">
            <div className="flex items-center gap-3">
              <AlertTriangle
                size={16}
                className="text-amber-500 dark:text-amber-400 shrink-0"
              />
              <p className="text-[10px] font-bold text-[var(--text-secondary)] dark:text-[var(--text-muted)]">
                El PEB exportado en PDF es el documento oficial que se adjunta
                al sobre técnico en Mercado Público.
              </p>
            </div>
            <button
              onClick={() => exportPEB(peb)}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/30 whitespace-nowrap"
            >
              <Download size={14} /> Exportar PEB como PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
