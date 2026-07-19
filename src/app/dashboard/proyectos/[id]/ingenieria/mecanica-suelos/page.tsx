"use client";

/**
 * MECÁNICA DE SUELOS — Planilla Profesional Refactorizada
 * Conectada al EngineeringPageShell y Firebase (useEstadoHerramienta)
 */

import React, { useMemo } from "react";
import { useParams } from "next/navigation";
import { Mountain } from "lucide-react";
import { motion } from "framer-motion";

import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  EngineeringPageShell,
  EngInput,
  EngSelect,
  ResultTable,
  ComplianceBadge,
  type EngineeringTab,
} from "@/components/engineering/EngineeringPageShell";

import { SoilMechanicsEngine, type TerzaghiInput } from "@/lib/engines/soilMechanics";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

// ── Tipos y Estado Inicial ────────────────────────────────────────────────────

interface MecanicaSuelosState {
  tab: "uscs" | "terzaghi" | "spt" | "compactacion" | "asentamiento";
  // USCS
  ll: number;
  lp: number;
  finos: number;
  suelo: string;
  // Terzaghi
  cohesion: number;
  friccion: number;
  gamma: number;
  Df: number;
  B: number;
  tipoCim: TerzaghiInput["tipo"];
  nf?: number;
  nfActivo: boolean;
  // SPT
  nSPT: number;
  profSPT: number;
  tipoSPT: "arena" | "arcilla";
  gammaSPT: number;
  // Compactacion
  densMax: number;
  humOpt: number;
  densCampo: number;
  humCampo: number;
  proctor: "normal" | "modificado";
  // Asentamiento
  qAse: number;
  bAse: number;
  nu: number;
  E_MPa: number;
  // Global
  previewOpen: boolean;
}

const INITIAL_STATE: MecanicaSuelosState = {
  tab: "uscs",
  ll: 38,
  lp: 20,
  finos: 65,
  suelo: "CL",
  cohesion: 25,
  friccion: 22,
  gamma: 18,
  Df: 1.0,
  B: 1.2,
  tipoCim: "cuadrada",
  nfActivo: false,
  nSPT: 18,
  profSPT: 2.5,
  tipoSPT: "arena",
  gammaSPT: 18,
  densMax: 1850,
  humOpt: 14.0,
  densCampo: 1780,
  humCampo: 13.5,
  proctor: "normal",
  qAse: 100,
  bAse: 1.2,
  nu: 0.3,
  E_MPa: 10,
  previewOpen: false,
};

const TABS: EngineeringTab[] = [
  { id: "uscs", label: "🧱 USCS / Atterberg" },
  { id: "terzaghi", label: "⚖️ Cap. Portante" },
  { id: "spt", label: "🔩 SPT" },
  { id: "compactacion", label: "🏗️ Compactación" },
  { id: "asentamiento", label: "📐 Asentamiento" },
];

const USCS_TABLE = [
  { s: "GW", n: "Grava bien gradada", cbr: 60, cap: 150 },
  { s: "GP", n: "Grava mal gradada", cbr: 35, cap: 100 },
  { s: "GM", n: "Grava limosa", cbr: 25, cap: 80 },
  { s: "GC", n: "Grava arcillosa", cbr: 20, cap: 60 },
  { s: "SW", n: "Arena bien gradada", cbr: 20, cap: 50 },
  { s: "SP", n: "Arena mal gradada", cbr: 10, cap: 40 },
  { s: "SM", n: "Arena limosa", cbr: 8, cap: 30 },
  { s: "SC", n: "Arena arcillosa", cbr: 5, cap: 25 },
  { s: "ML", n: "Limo baja plasticidad", cbr: 3, cap: 15 },
  { s: "CL", n: "Arcilla baja plasticidad", cbr: 2, cap: 10 },
  { s: "MH", n: "Limo alta plasticidad", cbr: 1, cap: 8 },
  { s: "CH", n: "Arcilla alta plasticidad", cbr: 1, cap: 6 },
  { s: "OL", n: "Limo/arcilla org. (baja)", cbr: 1, cap: 5 },
  { s: "OH", n: "Arcilla org. (alta)", cbr: 0, cap: 3 },
  { s: "Pt", n: "Turba / suelo orgánico", cbr: 0, cap: 0 },
];

// ── Helper UI: KPI Card ───────────────────────────────────────────────────────

function KPI({ label, value, unit, status, sub }: { label: string; value: string | number; unit?: string; status?: "ok"|"warning"|"error"|"info"; sub?: string }) {
  const statusColors = {
    ok: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    warning: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    error: "text-red-500 bg-red-500/10 border-red-500/20",
    info: "text-[var(--primary)] bg-[var(--primary)]/10 border-[var(--primary)]/20",
  };
  const colorClass = status ? statusColors[status] : "text-[var(--text-primary)] bg-[var(--bg-surface)] border-[var(--border-subtle)]";
  
  return (
    <div className={`rounded-2xl p-4 border ${colorClass}`}>
      <p className="text-[10px] font-black uppercase tracking-[0.1em] text-[var(--text-muted)] mb-1">
        {label}
      </p>
      <div className="flex items-baseline gap-1">
        <p className={`text-xl font-black leading-tight font-mono ${status ? colorClass.split(" ")[0] : "text-[var(--text-primary)]"}`}>
          {value}
        </p>
        {unit && <span className="text-[10px] text-[var(--text-muted)] font-bold">{unit}</span>}
      </div>
      {sub && <p className="text-[10px] font-medium text-[var(--text-muted)] mt-1">{sub}</p>}
    </div>
  );
}

// ── Componente Principal ──────────────────────────────────────────────────────

export default function MecanicaSuelosPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  const { estado, setEstado, guardando, version, cargando } = useEstadoHerramienta<MecanicaSuelosState>(
    proyectoId,
    "mecanica-suelos",
    INITIAL_STATE
  );

  const update = <K extends keyof MecanicaSuelosState>(k: K, v: MecanicaSuelosState[K]) => {
    setEstado((prev) => ({ ...prev, [k]: v }));
  };

  // ── Cálculos ─────────────────────────────────────────────────────────────
  
  const ip = useMemo(() => Math.max(0, estado.ll - estado.lp), [estado.ll, estado.lp]);
  const uscsInfo = useMemo(() => USCS_TABLE.find((u) => u.s === estado.suelo) ?? USCS_TABLE[9], [estado.suelo]);
  
  const ipClasif = useMemo(() => {
    if (ip === 0) return "No plástico (NP)";
    if (ip < 7) return "Baja plasticidad";
    if (ip < 17) return "Media plasticidad";
    return "Alta plasticidad";
  }, [ip]);

  const terzaghi = useMemo(() => SoilMechanicsEngine.calcTerzaghi({
    c: estado.cohesion,
    phi: estado.friccion,
    gamma: estado.gamma,
    Df: estado.Df,
    B: estado.B,
    tipo: estado.tipoCim,
    nivelFreatico: estado.nfActivo ? estado.nf : undefined,
  }), [estado.cohesion, estado.friccion, estado.gamma, estado.Df, estado.B, estado.tipoCim, estado.nfActivo, estado.nf]);

  const spt = useMemo(() => SoilMechanicsEngine.calcSPT(estado.nSPT, estado.tipoSPT, estado.profSPT, estado.gammaSPT), [estado.nSPT, estado.tipoSPT, estado.profSPT, estado.gammaSPT]);

  const compactacion = useMemo(() => {
    const pct = (estado.densCampo / estado.densMax) * 100;
    const exigencia = estado.proctor === "normal" ? 95 : 98;
    return { pct: pct.toFixed(1), cumple: pct >= exigencia, exigencia };
  }, [estado.densMax, estado.densCampo, estado.proctor]);

  const asentamiento = useMemo(() => SoilMechanicsEngine.calcAsentamiento(estado.qAse, estado.bAse, estado.nu, estado.E_MPa), [estado.qAse, estado.bAse, estado.nu, estado.E_MPa]);

  if (cargando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4">
        <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] text-[var(--text-muted)] font-bold">Cargando mecánica de suelos...</p>
      </div>
    );
  }

  return (
    <EngineeringPageShell
      proyectoId={proyectoId!}
      titulo="Mecánica de Suelos"
      normativa="NCh 1508 · NCh 1534 · NCh 2369 · DS N°61"
      icon={Mountain}
      accent="#78716c"
      nombreProyecto={proyecto?.nombre}
      tabs={TABS}
      activeTab={estado.tab}
      onTabChange={(t) => update("tab", t as MecanicaSuelosState["tab"])}
      guardando={guardando}
      version={version}
      actions={
        <button
          onClick={() => update("previewOpen", true)}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] rounded-xl text-xs font-bold hover:bg-[var(--bg-elevated)] transition-colors"
        >
          Previsualizar Memoria
        </button>
      }
    >
      <div className="mt-4">
        {/* ══════════════════ TAB 1: USCS / ATTERBERG ══════════════════ */}
        {estado.tab === "uscs" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <KPI label="Índice Plasticidad" value={ip} unit="%" status={ip > 17 ? "error" : ip > 7 ? "warning" : "ok"} sub={ipClasif} />
              <KPI label="Clasificación" value={estado.suelo} status="warning" sub={uscsInfo.n} />
              <KPI label="Cap. Referencial" value={uscsInfo.cap} unit="kN/m²" status="info" sub="USCS" />
              <KPI label="CBR Mínimo" value={uscsInfo.cbr} unit="%" status="info" sub="MOP Vol.5" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Límites de Atterberg</h3>
                <div className="grid grid-cols-2 gap-4">
                  <EngInput label="Límite Líquido LL (%)" value={estado.ll} onChange={(v) => update("ll", +v)} />
                  <EngInput label="Límite Plástico LP (%)" value={estado.lp} onChange={(v) => update("lp", +v)} />
                </div>
                <EngInput label="% Finos (malla N°200)" value={estado.finos} onChange={(v) => update("finos", +v)} />
                <EngSelect
                  label="Clasificación Suelo USCS"
                  value={estado.suelo}
                  onChange={(v) => update("suelo", v)}
                  options={USCS_TABLE.map(u => ({ value: u.s, label: `${u.s} - ${u.n}` }))}
                />
              </div>

              <ResultTable
                title="Resultados Clasificación"
                rows={[
                  { label: "Índice de Plasticidad (IP)", value: `${ip}%`, highlight: true, status: "info" },
                  { label: "Clasificación plasticidad", value: ipClasif },
                  { label: "Capacidad de soporte referencial", value: uscsInfo.cap, unit: "kN/m²" },
                ]}
              />
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 2: TERZAGHI ═════════════════════════ */}
        {estado.tab === "terzaghi" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <KPI label="q_ult (Hundimiento)" value={terzaghi.qUltKNm2.toFixed(0)} unit="kPa" status="info" />
              <KPI label="q_adm (Admisible)" value={terzaghi.qAdmKNm2.toFixed(0)} unit="kPa" status="ok" sub="FS = 3.0" />
              <KPI label="Nq" value={terzaghi.Nq.toFixed(1)} status="warning" />
              <KPI label="Nγ" value={terzaghi.Ngamma.toFixed(1)} status="warning" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Parámetros Geotécnicos</h3>
                <div className="grid grid-cols-2 gap-4">
                  <EngInput label="Cohesión c" value={estado.cohesion} onChange={(v) => update("cohesion", +v)} unit="kPa" />
                  <EngInput label="Ángulo Fricción φ" value={estado.friccion} onChange={(v) => update("friccion", +v)} unit="°" />
                </div>
                <EngInput label="Peso específico γ" value={estado.gamma} onChange={(v) => update("gamma", +v)} unit="kN/m³" />
                
                <h3 className="text-sm font-bold mt-4">Fundación</h3>
                <EngSelect
                  label="Tipo de cimiento"
                  value={estado.tipoCim}
                  onChange={(v) => update("tipoCim", v as TerzaghiInput["tipo"])}
                  options={[
                    { value: "cuadrada", label: "Zapata Cuadrada" },
                    { value: "continua", label: "Zapata Continua / Corrida" },
                    { value: "circular", label: "Zapata Circular" },
                  ]}
                />
                <div className="grid grid-cols-2 gap-4">
                  <EngInput label="Profundidad Df" value={estado.Df} onChange={(v) => update("Df", +v)} unit="m" step="0.1" />
                  <EngInput label="Ancho B" value={estado.B} onChange={(v) => update("B", +v)} unit="m" step="0.1" />
                </div>

                <div className="mt-4 p-4 border border-[var(--border-default)] rounded-xl flex flex-col gap-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={estado.nfActivo} 
                      onChange={(e) => update("nfActivo", e.target.checked)} 
                      className="rounded text-[var(--primary)]"
                    />
                    Considerar Nivel Freático
                  </label>
                  {estado.nfActivo && (
                    <EngInput label="Profundidad Nivel Freático (m)" value={estado.nf ?? 0} onChange={(v) => update("nf", +v)} step="0.1" />
                  )}
                </div>
              </div>

              <ResultTable
                title="Capacidad Portante (Terzaghi)"
                rows={[
                  { label: "Capacidad Última q_ult", value: terzaghi.qUltKNm2.toFixed(1), unit: "kPa", highlight: true },
                  { label: "Capacidad Admisible q_adm", value: terzaghi.qAdmKNm2.toFixed(1), unit: "kPa", status: "ok", highlight: true },
                  { label: "Factor Nc", value: terzaghi.Nc.toFixed(2) },
                  { label: "Factor Nq", value: terzaghi.Nq.toFixed(2) },
                  { label: "Factor Nγ", value: terzaghi.Ngamma.toFixed(2) },
                ]}
              />
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 3: SPT ══════════════════════════════ */}
        {estado.tab === "spt" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <KPI label="N SPT Medido" value={estado.nSPT} status="info" />
              <KPI label="N1(60) Corregido" value={spt.N_corregido} status="ok" />
              <KPI label={estado.tipoSPT === "arena" ? "Compacidad" : "Consistencia"} value={spt.clasificacion} status="warning" />
              {estado.tipoSPT === "arena" ? (
                <KPI label="Ángulo fricción" value={spt.phi_grados ?? 0} unit="°" status="info" />
              ) : (
                <KPI label="Resistencia cu" value={spt.qu_kPa ?? 0} unit="kPa" status="info" />
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Ensayo SPT</h3>
                <EngInput label="Golpes N (medido)" value={estado.nSPT} onChange={(v) => update("nSPT", +v)} />
                <EngInput label="Profundidad ensayo" value={estado.profSPT} onChange={(v) => update("profSPT", +v)} unit="m" step="0.5" />
                <EngInput label="Peso específico gamma" value={estado.gammaSPT} onChange={(v) => update("gammaSPT", +v)} unit="kN/m³" />
                <EngSelect
                  label="Tipo de suelo"
                  value={estado.tipoSPT}
                  onChange={(v) => update("tipoSPT", v as "arena" | "arcilla")}
                  options={[
                    { value: "arena", label: "Granular (Arena / Grava)" },
                    { value: "arcilla", label: "Cohesivo (Arcilla / Limo)" },
                  ]}
                />
              </div>

              <ResultTable
                title="Correcciones SPT y Correlaciones"
                rows={[
                  { label: "N1(60) Corregido", value: spt.N_corregido, highlight: true, status: "ok" },
                  { label: "Clasificación estimada", value: spt.clasificacion },
                  ...(estado.tipoSPT === "arena" ? [
                    { label: "Ángulo de fricción interno φ (Peck)", value: spt.phi_grados ?? "-", unit: "°", highlight: true },
                  ] : [
                    { label: "Resistencia al corte no drenado cu", value: spt.qu_kPa ?? "-", unit: "kPa", highlight: true },
                  ])
                ]}
              />
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 4: COMPACTACIÓN ═══════════════════════ */}
        {estado.tab === "compactacion" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <KPI label="Densidad Máx." value={estado.densMax} unit="kg/m³" status="info" />
              <KPI label="Humedad Óptima" value={estado.humOpt} unit="%" status="info" />
              <KPI label="% Compactación" value={compactacion.pct} unit="%" status={compactacion.cumple ? "ok" : "error"} />
              <div className="flex flex-col justify-center gap-2 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <ComplianceBadge cumple={compactacion.cumple} label="Control Compactación" detail={`Exigencia: ≥ ${compactacion.exigencia}%`} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Datos Laboratorio</h3>
                <EngSelect
                  label="Ensayo Proctor"
                  value={estado.proctor}
                  onChange={(v) => update("proctor", v as "normal" | "modificado")}
                  options={[
                    { value: "normal", label: "Proctor Normal (exigencia 95%)" },
                    { value: "modificado", label: "Proctor Modificado (exigencia 98%)" },
                  ]}
                />
                <div className="grid grid-cols-2 gap-4">
                  <EngInput label="Densidad Seca Máx." value={estado.densMax} onChange={(v) => update("densMax", +v)} unit="kg/m³" />
                  <EngInput label="Humedad Óptima (Wop)" value={estado.humOpt} onChange={(v) => update("humOpt", +v)} unit="%" />
                </div>
                
                <h3 className="text-sm font-bold mt-4">Control en Terreno</h3>
                <div className="grid grid-cols-2 gap-4">
                  <EngInput label="Densidad Seca Campo" value={estado.densCampo} onChange={(v) => update("densCampo", +v)} unit="kg/m³" />
                  <EngInput label="Humedad Campo" value={estado.humCampo} onChange={(v) => update("humCampo", +v)} unit="%" />
                </div>
              </div>

              <ResultTable
                title="Evaluación de Compactación"
                rows={[
                  { label: "Porcentaje de Compactación", value: compactacion.pct, unit: "%", highlight: true, status: compactacion.cumple ? "ok" : "error" },
                  { label: "Exigencia según ensayo", value: `≥ ${compactacion.exigencia}%` },
                  { label: "Diferencia de humedad", value: (estado.humCampo - estado.humOpt).toFixed(1), unit: "%" },
                ]}
              />
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 5: ASENTAMIENTO ═══════════════════════ */}
        {estado.tab === "asentamiento" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <KPI label="Carga aplicada" value={estado.qAse} unit="kPa" status="info" />
              <KPI label="Asentamiento Elástico" value={asentamiento.deltasMm.toFixed(1)} unit="mm" status="warning" />
              <KPI label="Módulo Elasticidad" value={estado.E_MPa} unit="MPa" status="info" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Parámetros Asentamiento Elástico</h3>
                <EngInput label="Carga distribuida q" value={estado.qAse} onChange={(v) => update("qAse", +v)} unit="kPa" />
                <EngInput label="Ancho fundación B" value={estado.bAse} onChange={(v) => update("bAse", +v)} unit="m" step="0.1" />
                <EngInput label="Coef. Poisson ν" value={estado.nu} onChange={(v) => update("nu", +v)} step="0.05" />
                <EngInput label="Módulo Elasticidad E" value={estado.E_MPa} onChange={(v) => update("E_MPa", +v)} unit="MPa" />
              </div>

              <ResultTable
                title="Asentamiento Inmediato (Teoría Elástica)"
                rows={[
                  { label: "Asentamiento Estimado (Δe)", value: asentamiento.deltasMm.toFixed(1), unit: "mm", highlight: true, status: "warning" },
                  { label: "Límite sugerido NCh 2369", value: asentamiento.deltaMaxPermMm, unit: "mm" },
                ]}
              />
            </div>
          </div>
        )}
      </div>

      <MemoriaPreview
        isOpen={estado.previewOpen}
        onClose={() => update("previewOpen", false)}
        especialidad="Mecánica de Suelos"
        normativa="NCh 1508, NCh 1534, NCh 2369"
        proyecto={{
          nombre: proyecto?.nombre ?? "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
          {
            titulo: "1. Clasificación de Suelos",
            contenido: `Suelo: ${estado.suelo}\nIP: ${ip}%\nCBR Ref: ${uscsInfo.cbr}%`,
          },
        ]}
      />
    </EngineeringPageShell>
  );
}
