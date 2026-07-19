"use client";

/**
 * ANÁLISIS ESTRUCTURAL — Planilla Profesional Refactorizada
 * Conectada al EngineeringPageShell y Firebase (useEstadoHerramienta)
 */

import React, { useMemo } from "react";
import { useParams } from "next/navigation";
import { FlaskConical } from "lucide-react";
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

import Link from "next/link";
import { Boxes } from "lucide-react";
import { MotorNCh433_2026, type ZonaSismica, type SistemaEstructural } from "@/lib/engines/motor-nch433-2026";
import { StructuralEngine } from "@/lib/engines/structural";
import { BuscadorVarillas } from "@/lib/engines/buscadorVarillas";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

// ── Tipos y Estado Inicial ────────────────────────────────────────────────────

interface EstructuralState {
  tab: "sismica" | "viga" | "losa" | "pilar" | "varillas";
  // Sismica
  vs30: number;
  zona: ZonaSismica;
  sistema: SistemaEstructural;
  pisos: number;
  pesoW: number;
  importI: number;
  // Viga
  vigaL: number;
  vigaW: number;
  // Losa
  losaL: number;
  losaW: number;
  // Pilar
  pilB: number;
  pilH: number;
  pilHm: number;
  pilP: number;
  // Zapata
  zapP: number;
  zapSig: number;
  // Buscador de varillas
  varAsCm2: number;
  varAnchoCm: number;
  varDiametroSel: number;
  // Memoria UI local
  previewOpen: boolean;
}

const INITIAL_STATE: EstructuralState = {
  tab: "sismica",
  vs30: 320,
  zona: "Z2",
  sistema: "hormigon_muros",
  pisos: 5,
  pesoW: 5000,
  importI: 1.0,
  vigaL: 6.0,
  vigaW: 25,
  losaL: 5.0,
  losaW: 6.0,
  pilB: 40,
  pilH: 40,
  pilHm: 3.0,
  pilP: 800,
  zapP: 800,
  zapSig: 120,
  varAsCm2: 8,
  varAnchoCm: 30,
  varDiametroSel: 16,
  previewOpen: false,
};

const TABS: EngineeringTab[] = [
  { id: "sismica", label: "🌍 Sísmica NCh433" },
  { id: "viga", label: "📏 Viga HA" },
  { id: "losa", label: "⬜ Losa HA" },
  { id: "pilar", label: "🏛️ Pilar / Zapata" },
  { id: "varillas", label: "🔩 Varillas" },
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

export default function EstructuralPage() {
  const { proyecto, proyectoId } = useProyectoActivo();

  const { estado, setEstado, guardando, version, cargando } = useEstadoHerramienta<EstructuralState>(
    proyectoId,
    "estructural",
    INITIAL_STATE
  );

  const update = <K extends keyof EstructuralState>(k: K, v: EstructuralState[K]) => {
    setEstado((prev) => ({ ...prev, [k]: v }));
  };

  // ── Cálculos ─────────────────────────────────────────────────────────────
  const nch = useMemo(() => MotorNCh433_2026.calcular({
    vs30_ms: estado.vs30,
    zona: estado.zona,
    sistema: estado.sistema,
    pisos: estado.pisos,
    peso_W_kN: estado.pesoW,
    importancia_I: estado.importI,
  }), [estado.vs30, estado.zona, estado.sistema, estado.pisos, estado.pesoW, estado.importI]);

  const viga = useMemo(() => StructuralEngine.calcViga(estado.vigaL, estado.vigaW), [estado.vigaL, estado.vigaW]);
  const losa = useMemo(() => StructuralEngine.calcLosa(estado.losaL, estado.losaW), [estado.losaL, estado.losaW]);
  const pilar = useMemo(() => StructuralEngine.calcPilar(estado.pilB, estado.pilH, estado.pilHm, estado.pilP), [estado.pilB, estado.pilH, estado.pilHm, estado.pilP]);
  const zapata = useMemo(() => StructuralEngine.calcZapata(estado.zapP, estado.zapSig), [estado.zapP, estado.zapSig]);
  const opcionesVarillas = useMemo(() => BuscadorVarillas.buscar(estado.varAsCm2), [estado.varAsCm2]);
  const espaciamiento = useMemo(
    () => BuscadorVarillas.verificarEspaciamiento(
      opcionesVarillas.find((o) => o.diametroMm === estado.varDiametroSel)?.cantidad ?? 2,
      estado.varDiametroSel,
      estado.varAnchoCm,
    ),
    [opcionesVarillas, estado.varDiametroSel, estado.varAnchoCm],
  );

  if (cargando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4">
        <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] text-[var(--text-muted)] font-bold">Cargando análisis estructural...</p>
      </div>
    );
  }

  return (
    <EngineeringPageShell
      proyectoId={proyectoId!}
      titulo="Análisis Estructural"
      normativa="NCh 433 · NCh 430 · NCh 427 · NCh 2369 · DS N°61"
      icon={FlaskConical}
      accent="#64748b"
      nombreProyecto={proyecto?.nombre}
      tabs={TABS}
      activeTab={estado.tab}
      onTabChange={(t) => update("tab", t as EstructuralState["tab"])}
      guardando={guardando}
      version={version}
      actions={
        <>
          <div className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[10px] font-bold uppercase text-amber-600">
            ⚠ Pre-dimensionamiento (Firma IES req.)
          </div>
          <Link
            href={`/dashboard/proyectos/${proyectoId}/ingenieria/estructural/matricial`}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)] rounded-xl text-xs font-bold hover:bg-[var(--primary)]/20 transition-colors"
          >
            <Boxes size={14} /> Análisis Matricial 2D
          </Link>
          <button
            onClick={() => update("previewOpen", true)}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] rounded-xl text-xs font-bold hover:bg-[var(--bg-elevated)] transition-colors"
          >
            Previsualizar Memoria
          </button>
        </>
      }
    >
      <div className="mt-4">
        {/* ══════════════════ TAB 1: SÍSMICA NCh433 ════════════════════ */}
        {estado.tab === "sismica" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <KPI label="Suelo" value={nch.claseSuelo} status="warning" sub={nch.descripcion_suelo.split("(")[0]} />
              <KPI label="Cortante V" value={nch.cortante_base_V_kN.toFixed(0)} unit="kN" status="info" sub="NCh 433 Art. 6" />
              <KPI label="Cs usado" value={nch.Cs_usado.toFixed(4)} status={nch.gobernadoPor === "formula" ? "ok" : "warning"} sub={nch.gobernadoPor === "formula" ? "Rige fórmula (6-2)" : nch.gobernadoPor === "minimo" ? "Rige Cmín" : "Rige Cmáx (Tabla 6.4)"} />
              <KPI label="Periodo T*" value={nch.periodo_T_s.toFixed(2)} unit="s" status="info" sub={`0.1 × ${estado.pisos} pisos (estimado)`} />
              <KPI label="Drift límite" value={(nch.drift_limite * 100).toFixed(2)} unit="%" status="info" sub="Art. 5.9" />
              <KPI label="Factor R" value={nch.factor_R} status="error" sub={nch.descripcion_sistema.split(" ")[0]} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="flex flex-col gap-6">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem]">
                  <h3 className="text-sm font-bold mb-6">Parámetros sísmicos</h3>
                  <div className="flex flex-col gap-4">
                    <EngInput label="VS30 — Velocidad onda corte" value={estado.vs30} onChange={(v) => update("vs30", +v)} unit="m/s" step="10" />
                    <EngSelect
                      label="Zona sísmica"
                      value={estado.zona}
                      onChange={(v) => update("zona", v as ZonaSismica)}
                      options={[
                        { value: "Z1", label: "Z1 — Ao = 0.20g (La Araucanía, Sur)" },
                        { value: "Z2", label: "Z2 — Ao = 0.30g (RM, Valparaíso)" },
                        { value: "Z3", label: "Z3 — Ao = 0.40g (Norte)" },
                      ]}
                    />
                    <EngSelect
                      label="Sistema estructural"
                      value={estado.sistema}
                      onChange={(v) => update("sistema", v as SistemaEstructural)}
                      options={[
                        { value: "albanileria", label: "Albañilería confinada (R=2.5)" },
                        { value: "hormigon_muros", label: "Muros HA (R=4.0)" },
                        { value: "hormigon_porticos", label: "Pórticos HA (R=5.0)" },
                        { value: "acero", label: "Acero (R=6.0)" },
                      ]}
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <EngInput label="N° Pisos" value={estado.pisos} onChange={(v) => update("pisos", +v)} />
                      <EngInput label="Peso W" value={estado.pesoW} onChange={(v) => update("pesoW", +v)} unit="kN" />
                    </div>
                    <EngSelect
                      label="Factor de Importancia I"
                      value={String(estado.importI)}
                      onChange={(v) => update("importI", +v)}
                      options={[
                        { value: "1", label: "I = 1.0 — Uso normal" },
                        { value: "1.2", label: "I = 1.2 — Especial" },
                        { value: "1.5", label: "I = 1.5 — Crítica" },
                      ]}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-6">
                <ResultTable
                  title="Resultados NCh 433:2009 — DS N°61/2011"
                  rows={[
                    { label: "Clase de suelo", value: `${nch.claseSuelo} (S=${nch.factor_S})` },
                    { label: "Aceleración efectiva Ao", value: `${nch.aceleracion_ag}g` },
                    { label: "Factor modificación R", value: nch.factor_R },
                    { label: "C fórmula (6-2)", value: nch.Cs_formula.toFixed(4) },
                    { label: "Cmín (Art. 6.2.3.1.1)", value: nch.Cs_min.toFixed(4) },
                    { label: "Cmáx (Tabla 6.4)", value: nch.Cs_max.toFixed(4) },
                    { label: "Cs usado", value: nch.Cs_usado.toFixed(4), highlight: true },
                    { label: "Cortante basal V", value: nch.cortante_base_V_kN.toFixed(1), unit: "kN", status: "info", highlight: true },
                  ]}
                />
                
                {nch.advertencias.length > 0 && (
                  <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-[1.5rem]">
                    <p className="text-[10px] font-bold text-amber-600 uppercase mb-2">Advertencias</p>
                    <ul className="text-xs text-amber-700/80 space-y-1">
                      {nch.advertencias.map((w, i) => <li key={i}>• {w}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 2: VIGA HA ═══════════════════════════ */}
        {estado.tab === "viga" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <KPI label="h mínimo" value={viga.alturaMinMm} unit="mm" status="info" sub="h ≥ L/12" />
              <KPI label="Momento máx." value={viga.momentoKNm} unit="kN·m" status="warning" />
              <KPI label="Cortante máx." value={viga.cortanteKN} unit="kN" status="error" />
              <KPI label="As⁺ positivo" value={viga.armaduraPositiva_cm2} unit="cm²" status="ok" />
              <KPI label="As⁻ negativo" value={viga.armaduraNeg_cm2} unit="cm²" status="ok" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Datos de la viga</h3>
                <EngInput label="Luz libre L" value={estado.vigaL} onChange={(v) => update("vigaL", +v)} unit="m" step="0.5" />
                <EngInput label="Carga distribuida w" value={estado.vigaW} onChange={(v) => update("vigaW", +v)} unit="kN/m" />
              </div>
              
              <ResultTable
                title="Resultados pre-dimensionamiento"
                rows={[
                  { label: "Altura h mínima (L/12)", value: viga.alturaMinMm, unit: "mm" },
                  { label: "Base recomendada (h/2)", value: viga.baseRecomMm, unit: "mm" },
                  { label: "Momento máximo M", value: viga.momentoKNm, unit: "kN·m", status: "info", highlight: true },
                  { label: "Armadura Positiva (As⁺)", value: viga.armaduraPositiva_cm2, unit: "cm²", status: "ok", highlight: true },
                  { label: "Armadura Negativa (As⁻)", value: viga.armaduraNeg_cm2, unit: "cm²", status: "warning" },
                ]}
              />
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 3: LOSA HA ═══════════════════════════ */}
        {estado.tab === "losa" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <KPI label="Espesor mín" value={losa.espesorMinMm} unit="mm" status="info" sub="e ≥ L/30" />
              <KPI label="Momento máx." value={losa.momentoKNm} unit="kN·m/m" status="warning" />
              <KPI label="Cortante máx." value={losa.cortanteKN} unit="kN/m" status="error" />
              <div className="flex flex-col justify-center gap-2 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <ComplianceBadge cumple={losa.cumpleFlechaMin} label="Verificación Flecha" detail={`Flecha máx: ${losa.flechaMaxMm.toFixed(1)} mm`} />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Datos de la losa</h3>
                <EngInput label="Luz libre (dirección corta) L" value={estado.losaL} onChange={(v) => update("losaL", +v)} unit="m" step="0.5" />
                <EngInput label="Carga total w" value={estado.losaW} onChange={(v) => update("losaW", +v)} unit="kN/m²" />
              </div>

              <ResultTable
                title="Resultados NCh 430"
                rows={[
                  { label: "Espesor mínimo", value: losa.espesorMinMm, unit: "mm", highlight: true },
                  { label: "Momento máximo M", value: losa.momentoKNm, unit: "kN·m/m", status: "info" },
                  { label: "Cortante máximo V", value: losa.cortanteKN, unit: "kN/m" },
                ]}
              />
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 4: PILAR / ZAPATA ════════════════════ */}
        {estado.tab === "pilar" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="flex flex-col gap-4">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                  <h3 className="text-sm font-bold">Pilar HA</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <EngInput label="Largo b" value={estado.pilB} onChange={(v) => update("pilB", +v)} unit="cm" />
                    <EngInput label="Ancho h" value={estado.pilH} onChange={(v) => update("pilH", +v)} unit="cm" />
                  </div>
                  <EngInput label="Altura libre H" value={estado.pilHm} onChange={(v) => update("pilHm", +v)} unit="m" />
                  <EngInput label="Carga axial P" value={estado.pilP} onChange={(v) => update("pilP", +v)} unit="kN" />
                </div>
                
                <ComplianceBadge cumple={pilar.cumpleEsbeltez} label="Esbeltez Pilar" detail={`λ = ${pilar.esbeltez} (límite 22)`} />
                
                  <ResultTable
                    title="Resultados Pilar"
                    rows={[
                      { label: "Área mínima hormigón", value: pilar.pAreaMinCm2.toFixed(1), unit: "cm²" },
                      { label: "Carga crítica Euler", value: pilar.cargaCriticaEulerKN.toFixed(0), unit: "kN" },
                    ]}
                  />
              </div>

              <div className="flex flex-col gap-4">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                  <h3 className="text-sm font-bold">Zapata Aislada</h3>
                  <EngInput label="Carga P" value={estado.zapP} onChange={(v) => update("zapP", +v)} unit="kN" />
                  <EngInput label="Capacidad admisible suelo" value={estado.zapSig} onChange={(v) => update("zapSig", +v)} unit="kN/m²" />
                </div>

                <ResultTable
                  title="Resultados Zapata"
                  rows={[
                    { label: "Área mínima de zapata", value: zapata.areaMinM2.toFixed(2), unit: "m²", highlight: true, status: "info" },
                    { label: "Lado B (zapata cuadrada)", value: (zapata.ladoMm / 1000).toFixed(2), unit: "m", status: "ok" },
                  ]}
                />
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════ TAB 5: BUSCADOR DE VARILLAS ═══════════════ */}
        {estado.tab === "varillas" && (
          <div className="flex flex-col gap-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 rounded-[2rem] flex flex-col gap-4">
                <h3 className="text-sm font-bold">Área de acero requerida</h3>
                <EngInput
                  label="As requerido"
                  value={estado.varAsCm2}
                  onChange={(v) => update("varAsCm2", +v)}
                  unit="cm²"
                  step="0.1"
                />
                <EngInput
                  label="Ancho disponible de la sección (b)"
                  value={estado.varAnchoCm}
                  onChange={(v) => update("varAnchoCm", +v)}
                  unit="cm"
                  step="1"
                />
                {opcionesVarillas.length > 0 && (
                  <EngSelect
                    label="Verificar espaciamiento para diámetro"
                    value={String(estado.varDiametroSel)}
                    onChange={(v) => update("varDiametroSel", +v)}
                    options={opcionesVarillas.map((o) => ({
                      value: String(o.diametroMm),
                      label: `Ø${o.diametroMm} — ${o.descripcion}`,
                    }))}
                  />
                )}
                <ComplianceBadge
                  cumple={espaciamiento.cabe}
                  label="Espaciamiento en 1 capa"
                  detail={espaciamiento.observacion}
                />
              </div>

              <ResultTable
                title="Combinaciones ordenadas por menor exceso de acero"
                rows={opcionesVarillas.map((o) => ({
                  label: o.descripcion,
                  value: `${o.asProvistoCm2} cm² (+${o.excesoPct}%)`,
                  unit: `${o.pesoKgM} kg/m`,
                  status: o.excesoPct < 10 ? "ok" : o.excesoPct < 25 ? "info" : "warning",
                  highlight: o.diametroMm === estado.varDiametroSel,
                }))}
              />
            </div>
            <p className="text-[10px] text-[var(--text-muted)]">
              Diámetros comerciales A630-420H (NCh 204). Espaciamiento mínimo según NCh 430: mayor entre 25mm y el diámetro de la barra.
            </p>
          </div>
        )}
      </div>

      <MemoriaPreview
        isOpen={estado.previewOpen}
        onClose={() => update("previewOpen", false)}
        especialidad="Análisis Estructural"
        normativa="NCh 433, NCh 430, NCh 427"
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
            titulo: "1. Espectro Sísmico NCh433",
            contenido: `Zona Sísmica: ${estado.zona}\nClase Suelo: ${nch.claseSuelo}\nCortante Basal V: ${nch.cortante_base_V_kN.toFixed(1)} kN\nCs: ${nch.Cs_usado.toFixed(4)}`,
          },
        ]}
      />
    </EngineeringPageShell>
  );
}
