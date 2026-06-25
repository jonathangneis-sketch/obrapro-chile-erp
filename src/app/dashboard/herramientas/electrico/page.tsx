"use client";

/**
 * INSTALACIÓN ELÉCTRICA — Planilla de Cálculo Profesional
 * Normativa: RIC N°3, RIC N°4, NCh Elec. 4/2003, DS 594 MINSAL
 *
 * Módulos:
 *  1. Tablero Eléctrico   — dimensionamiento multi-circuito, auditoría RIC completa
 *  2. Conductor Simple    — sección mínima, disjuntor, ducto, ΔV para un circuito
 *  3. Caída de Tensión    — verificación ΔV% con tabla comparativa de secciones
 *  4. Iluminación         — método de lúmenes, DS 594 MINSAL
 */

import React, { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, Zap, Plus, Trash2, AlertTriangle,
  CheckCircle2, Info, ChevronDown, ChevronUp, FileDown,
} from "lucide-react";
import {
  ElectricalEngine,
  RICCircuitInput,
  RICType,
  AlimentadorInput,
  BPCInput,
  BPCConductor,
  TipoEdificio,
} from "@/lib/engines/electric";
import { CONDUCTORES_RIC_4 } from "@/lib/data/electricData";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";
import type {
  ElectricalMemoPayload,
} from "@/lib/services/pdf/generators/ElectricalMemoGenerator";

// ── Constantes ───────────────────────────────────────────────────────────────
const RHO_COPPER = 0.021; // Ω·mm²/m — cobre
const SECCIONES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];
const TIPOS_RIC: RICType[] = ["ALUMBRADO", "ENCHUFES", "FUERZA", "IRVE", "INDUSTRIAL", "EMERGENCIA"];
const MONO = "'JetBrains Mono', ui-monospace, monospace";

const RECINTOS_LUX = [
  { tipo: "Oficinas / Salas trabajo",    luxMin: 500, norma: "DS 594 MINSAL" },
  { tipo: "Salas de reuniones",          luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Aulas / Salas de clases",     luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Recepción / Lobby",           luxMin: 200, norma: "DS 594 MINSAL" },
  { tipo: "Pasillos / Circulaciones",    luxMin: 100, norma: "DS 594 MINSAL" },
  { tipo: "Bodega / Almacenamiento",     luxMin: 150, norma: "DS 594 MINSAL" },
  { tipo: "Taller / Maestranza",         luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Baños / Vestuarios",          luxMin: 150, norma: "DS 594 MINSAL" },
  { tipo: "Sala de máquinas",            luxMin: 200, norma: "DS 594 MINSAL" },
  { tipo: "Estacionamiento cubierto",    luxMin: 75,  norma: "DS 594 MINSAL" },
];

// ── Tipos ────────────────────────────────────────────────────────────────────
type TabActiva = "tablero" | "conductor" | "caida" | "iluminacion" | "alimentador" | "ip_bpc";

interface CircuitRow extends RICCircuitInput {
  _lid: string; // id local estable para React key
}

interface ConductorInput {
  nombre: string;
  tipo: RICType;
  potenciaW: number;
  longitudM: number;
  fases: 1 | 3;
  ubicacion: "INTERIOR" | "EXTERIOR" | "BNUP";
}

interface CaidaInput {
  seccionMm2: number;
  corrienteA: number;
  longitudM: number;
  fases: 1 | 3;
  voltaje: 220 | 380;
}

interface IluminacionInput {
  tipoRecinto: string;
  largo: number;
  ancho: number;
  alturaUtil: number;
  flujoPorArtefactoLm: number;
  factorUtilizacion: number;
  factorMantenimiento: number;
}

interface ElectricoEstado {
  tabActivo: TabActiva;
  nombreTablero: string;
  fasesTablero: 1 | 3;
  circuitos: CircuitRow[];
  conductor: ConductorInput;
  caida: CaidaInput;
  iluminacion: IluminacionInput;
  alimentador: AlimentadorInput;
  bpc: BPCInput;
  ipDust: number;
  ipWater: number;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
let _seq = 1;
const gid = () => `e${_seq++}`;

function clamp(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ── Estado inicial ────────────────────────────────────────────────────────────
const INICIAL: ElectricoEstado = {
  tabActivo: "tablero",
  nombreTablero: "Tablero Distribución Principal",
  fasesTablero: 1,
  circuitos: [
    { _lid: gid(), id: "c1", name: "Alumbrado General",  powerWatts: 800,  lengthMeters: 15, cantidadCentros: 8, type: "ALUMBRADO", location: "INTERIOR", phases: 1 },
    { _lid: gid(), id: "c2", name: "Enchufes Sala",       powerWatts: 1500, lengthMeters: 20, cantidadCentros: 4, type: "ENCHUFES",  location: "INTERIOR", phases: 1 },
    { _lid: gid(), id: "c3", name: "Fuerza Cocina",       powerWatts: 4000, lengthMeters: 8,  cantidadCentros: 1, type: "FUERZA",   location: "INTERIOR", phases: 1 },
  ],
  conductor: { nombre: "Circuito muestra", tipo: "ENCHUFES", potenciaW: 2000, longitudM: 25, fases: 1, ubicacion: "INTERIOR" },
  caida: { seccionMm2: 2.5, corrienteA: 10, longitudM: 20, fases: 1, voltaje: 220 },
  alimentador: { tipoEdificio: "VIVIENDA" as TipoEdificio, potenciaTotalW: 8000, longitudM: 20, fases: 1, temperaturaAmbC: 25, numCondDucto: 2 },
  bpc: { anchoBandejaMm: 150, altoBandejaMm: 50, conductores: [{ seccionMm2: 6, cantidad: 3, descripcion: "Alimentador 3F+N" }, { seccionMm2: 2.5, cantidad: 6, descripcion: "Circuitos terminales" }] as BPCConductor[] },
  ipDust: 4,
  ipWater: 4,
  iluminacion: {
    tipoRecinto: "Oficinas / Salas trabajo",
    largo: 8, ancho: 6, alturaUtil: 2.2,
    flujoPorArtefactoLm: 3200,
    factorUtilizacion: 0.65,
    factorMantenimiento: 0.8,
  },
};

// ── Componente principal ──────────────────────────────────────────────────────
export default function ElectricoPage() {
  const { proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();
  const { estado, setEstado } = useEstadoHerramienta<ElectricoEstado>(
    proyectoId, "electrico", INICIAL
  );

  const {
    tabActivo, nombreTablero, fasesTablero, circuitos,
    conductor, caida, iluminacion, alimentador, bpc,
  } = estado;

  const [memoriaVisible, setMemoriaVisible] = useState(false);

  // ── Setters parciales ─────────────────────────────────────────────────────
  const setTab = useCallback(
    (t: TabActiva) => setEstado(p => ({ ...p, tabActivo: t })),
    [setEstado]
  );
  const setCircuitos = useCallback(
    (fn: CircuitRow[] | ((p: CircuitRow[]) => CircuitRow[])) =>
      setEstado(p => ({ ...p, circuitos: typeof fn === "function" ? fn(p.circuitos) : fn })),
    [setEstado]
  );
  const setC = useCallback(
    (patch: Partial<ConductorInput>) =>
      setEstado(p => ({ ...p, conductor: { ...p.conductor, ...patch } })),
    [setEstado]
  );
  const setD = useCallback(
    (patch: Partial<CaidaInput>) =>
      setEstado(p => ({ ...p, caida: { ...p.caida, ...patch } })),
    [setEstado]
  );
  const setI = useCallback(
    (patch: Partial<IluminacionInput>) =>
      setEstado(p => ({ ...p, iluminacion: { ...p.iluminacion, ...patch } })),
    [setEstado]
  );
  const setA = useCallback(
    (patch: Partial<AlimentadorInput>) =>
      setEstado(p => ({ ...p, alimentador: { ...p.alimentador, ...patch } })),
    [setEstado]
  );
  const setBPC = useCallback(
    (patch: Partial<BPCInput>) =>
      setEstado(p => ({ ...p, bpc: { ...p.bpc, ...patch } })),
    [setEstado]
  );

  // ── Cálculos Tablero ──────────────────────────────────────────────────────
  const tableroResult = useMemo(() => {
    if (!circuitos.length) return null;
    return ElectricalEngine.auditTablero({
      id: "T1",
      name: nombreTablero,
      phases: fasesTablero,
      circuits: circuitos.map(c => ({
        id: c._lid,
        name: c.name,
        powerWatts: c.powerWatts,
        lengthMeters: c.lengthMeters,
        cantidadCentros: c.cantidadCentros,
        type: c.type,
        location: c.location,
        phases: c.phases,
      })),
    });
  }, [circuitos, nombreTablero, fasesTablero]);

  // ── Cálculos Conductor Simple ─────────────────────────────────────────────
  const conductorResult = useMemo(() => {
    if (conductor.potenciaW <= 0) return null;
    return ElectricalEngine.auditTablero({
      id: "TS",
      name: "Simple",
      phases: conductor.fases,
      circuits: [{
        id: "cs",
        name: conductor.nombre,
        powerWatts: conductor.potenciaW,
        lengthMeters: conductor.longitudM,
        cantidadCentros: 1,
        type: conductor.tipo,
        location: conductor.ubicacion,
        phases: conductor.fases,
      }],
    });
  }, [conductor]);

  const cCirc = conductorResult?.computedTablero.circuits[0];
  const cAudit = conductorResult?.circuitResults[0];

  // ── Cálculos Caída de Tensión ─────────────────────────────────────────────
  const caidaResult = useMemo(() => {
    if (caida.seccionMm2 <= 0 || caida.corrienteA <= 0) return null;
    const k = caida.fases === 3 ? Math.sqrt(3) : 2;
    const vDrop = (k * caida.longitudM * caida.corrienteA * RHO_COPPER) / caida.seccionMm2;
    const pct = (vDrop / caida.voltaje) * 100;
    const condData = CONDUCTORES_RIC_4.find(c => c.seccionMm2 === caida.seccionMm2);
    return {
      vDrop,
      pct,
      cumpleTerminal: pct <= 3.0,
      cumpleTotal: pct <= 5.0,
      iz: condData?.capacidadAmp ?? null,
    };
  }, [caida]);

  // ── Cálculos Alimentador ─────────────────────────────────────────────────
  const alimentadorResult = useMemo(() => {
    if (alimentador.potenciaTotalW <= 0) return null;
    return ElectricalEngine.calculateFeeder(alimentador);
  }, [alimentador]);

  // ── Cálculos IP ──────────────────────────────────────────────────────────
  const ipResult = useMemo(
    () => ElectricalEngine.calcIP(estado.ipDust, estado.ipWater),
    [estado.ipDust, estado.ipWater]
  );

  // ── Cálculos BPC ─────────────────────────────────────────────────────────
  const bpcResult = useMemo(() => {
    if (!bpc.conductores.length) return null;
    return ElectricalEngine.calcBPC(bpc);
  }, [bpc]);

  // ── Cálculos Iluminación ─────────────────────────────────────────────────
  const ilumResult = useMemo(() => {
    const area = iluminacion.largo * iluminacion.ancho;
    if (area <= 0 || iluminacion.flujoPorArtefactoLm <= 0) return null;
    const recinto = RECINTOS_LUX.find(r => r.tipo === iluminacion.tipoRecinto) ?? RECINTOS_LUX[0];
    const flujoNec = (recinto.luxMin * area) / (iluminacion.factorUtilizacion * iluminacion.factorMantenimiento);
    const n = Math.ceil(flujoNec / iluminacion.flujoPorArtefactoLm);
    const luxReal = (n * iluminacion.flujoPorArtefactoLm * iluminacion.factorUtilizacion * iluminacion.factorMantenimiento) / area;
    return {
      area, n, luxReal, flujoNec,
      luxMin: recinto.luxMin,
      norma: recinto.norma,
      cumple: luxReal >= recinto.luxMin,
      densidad: (n * 40) / area,
    };
  }, [iluminacion]);

  // ── Acciones circuitos ────────────────────────────────────────────────────
  const addCircuito = () => {
    const lid = gid();
    setCircuitos(p => [...p, {
      _lid: lid, id: lid,
      name: `Circuito ${p.length + 1}`,
      powerWatts: 1500, lengthMeters: 15, cantidadCentros: 4,
      type: "ENCHUFES", location: "INTERIOR", phases: 1,
    }]);
  };

  const removeCircuito = (lid: string) =>
    setCircuitos(p => p.filter(c => c._lid !== lid));

  const updateCircuito = (lid: string, field: keyof CircuitRow, value: unknown) =>
    setCircuitos(p => p.map(c => c._lid === lid ? { ...c, [field]: value } : c));

  // ── Tabs config ───────────────────────────────────────────────────────────
  const TABS: { id: TabActiva; label: string; sub: string }[] = [
    { id: "tablero",     label: "Tablero Eléctrico",  sub: "RIC N°4 · Multi-circuito" },
    { id: "conductor",   label: "Conductor Simple",    sub: "Sección + Protección" },
    { id: "caida",       label: "Caída de Tensión",    sub: "RIC N°3 · ΔV%" },
    { id: "iluminacion", label: "Iluminación",         sub: "Método de Lúmenes" },
    { id: "alimentador", label: "Alimentador",         sub: "Factor Demanda · RIC N°3" },
    { id: "ip_bpc",      label: "IP & BPC",            sub: "Grados IP · Bandejas" },
  ];

  // ── Acciones BPC conductores ──────────────────────────────────────────────
  const addBPCCond = () =>
    setBPC({ conductores: [...bpc.conductores, { seccionMm2: 2.5, cantidad: 1, descripcion: "" }] });

  const removeBPCCond = (idx: number) =>
    setBPC({ conductores: bpc.conductores.filter((_, i) => i !== idx) });

  const updateBPCCond = (idx: number, patch: Partial<BPCConductor>) =>
    setBPC({ conductores: bpc.conductores.map((c, i) => i === idx ? { ...c, ...patch } : c) });

  // ── Estilos compartidos ───────────────────────────────────────────────────
  const inputStyle: React.CSSProperties = {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-default)",
    borderRadius: "8px",
    padding: "7px 12px",
    fontSize: "13px",
    color: "var(--text-primary)",
    outline: "none",
    width: "100%",
  };

  const labelStyle: React.CSSProperties = {
    fontSize: "9px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: "var(--text-muted)",
    display: "block",
    marginBottom: "4px",
  };

  // ── Exportar PDF ─────────────────────────────────────────────────────────
  const handleExportPDF = useCallback(async () => {
    try {
      const { ElectricalMemoGenerator } = await import(
        "@/lib/services/pdf/generators/ElectricalMemoGenerator"
      );

      // Datos del conductor (desde conductorResult)
      const condCirc = conductorResult?.computedTablero.circuits[0];
      const condAudit = conductorResult?.circuitResults[0];

      const payload: ElectricalMemoPayload = {
        projectName:  nombreTablero,
        clientName:   "ObraPro — Herramienta de cálculo",
        location:     { lat: "-33.45", lng: "-70.66", address: "Chile" },
        auditResult:  tableroResult,
        bomData:      [],
        date:         new Date().toLocaleDateString("es-CL"),
        // ── Cálculos complementarios ──────────────────────────────────────
        conductorData: condCirc && condAudit ? {
          nombre:          conductor.nombre,
          tipo:            conductor.tipo,
          potenciaW:       conductor.potenciaW,
          longitudM:       conductor.longitudM,
          fases:           conductor.fases,
          seccionMm2:      condCirc.sectionMm2,
          disyuntorAmp:    condAudit.disyuntorAmpNominal,
          izCorregidaA:    condAudit.cableAmpacityCorregida,
          voltageDropPct:  condAudit.voltageDropPercent,
          cumple:          condAudit.isValid,
          warnings:        condAudit.warnings ?? [],
        } : undefined,
        caidaData: caidaResult ? {
          seccionMm2:     caida.seccionMm2,
          corrienteA:     caida.corrienteA,
          longitudM:      caida.longitudM,
          fases:          caida.fases,
          voltaje:        caida.voltaje,
          vDrop:          caidaResult.vDrop,
          pct:            caidaResult.pct,
          cumpleTerminal: caidaResult.cumpleTerminal,
          cumpleTotal:    caidaResult.cumpleTotal,
        } : undefined,
        ilumData: ilumResult ? {
          tipoRecinto: iluminacion.tipoRecinto,
          area:        ilumResult.area,
          n:           ilumResult.n,
          luxReal:     ilumResult.luxReal,
          luxMin:      ilumResult.luxMin,
          norma:       ilumResult.norma,
          cumple:      ilumResult.cumple,
        } : undefined,
        alimentadorData: alimentadorResult ? {
          ...alimentadorResult,
          tipoEdificio:  alimentador.tipoEdificio,
          potenciaTotalW: alimentador.potenciaTotalW,
        } : undefined,
        bpcData: bpcResult ? {
          ...bpcResult,
          anchoBandejaMm: bpc.anchoBandejaMm,
          altoBandejaMm:  bpc.altoBandejaMm,
          conductores:    bpc.conductores,
        } : undefined,
        ipData: ipResult,
      };

      const gen = new ElectricalMemoGenerator();
      gen.generate(payload);
      gen.save(`Memoria_Electrica_SEC_${nombreTablero.replace(/\s+/g, "_")}.pdf`);
    } catch (err) {
      console.error("[ExportPDF] Error generando memoria eléctrica:", err);
    }
  }, [
    nombreTablero, tableroResult, conductorResult, conductor,
    caidaResult, caida, ilumResult, iluminacion,
    alimentadorResult, alimentador, bpcResult, bpc, ipResult,
  ]);

  // ═════════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen pb-32" style={{ background: "var(--bg-base)" }}>

      {/* ══ TOPBAR sticky ═══════════════════════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-3"
        style={{
          height: "52px",
          background: "var(--bg-surface)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-default)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/herramientas"
            className="flex items-center gap-1.5 transition-opacity hover:opacity-60 flex-shrink-0"
            style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--text-muted)" }}
          >
            <ChevronLeft size={12} /> Herramientas
          </Link>
          <span style={{ color: "var(--border-default)" }}>/</span>
          <div className="flex items-center gap-2">
            <Zap size={12} style={{ color: "#2D6BE4", flexShrink: 0 }} />
            <span style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>
              Instalación Eléctrica
            </span>
            <span
              className="hidden sm:inline"
              style={{
                fontSize: "8px", fontWeight: 900, textTransform: "uppercase",
                letterSpacing: "0.1em", padding: "2px 8px", borderRadius: "999px",
                background: "rgba(45,107,228,0.10)", color: "#2D6BE4",
              }}
            >
              RIC · SEC Chile
            </span>
          </div>
        </div>

        {/* Quick KPIs topbar — solo tablero */}
        {tabActivo === "tablero" && tableroResult && (
          <div className="hidden lg:flex items-center gap-5" style={{ fontSize: "10px", color: "var(--text-muted)" }}>
            <span>
              <b style={{ color: "var(--text-primary)", fontFamily: MONO }}>{circuitos.length}</b> circuitos
            </span>
            <span>
              <b style={{ color: "#2D6BE4", fontFamily: MONO }}>
                {(tableroResult.potenciaDemandadaWatts / 1000).toFixed(1)}
              </b> kW dem.
            </span>
            <span>
              <b style={{ color: "#FF6B2B", fontFamily: MONO }}>{tableroResult.computedTablero.empalmeAmp}A</b> empalme
            </span>
            <span
              style={{
                fontSize: "9px", fontWeight: 900,
                color: tableroResult.isValid ? "#16A34A" : "#DC2626",
              }}
            >
              {tableroResult.isValid ? "✓ CUMPLE RIC" : "✗ INFRACCIONES"}
            </span>
          </div>
        )}

        <button
          style={{
            display: "flex", alignItems: "center", gap: "6px",
            padding: "6px 14px", borderRadius: "8px",
            fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em",
            background: "#2D6BE4", color: "#fff",
            border: "none", cursor: "pointer", flexShrink: 0,
          }}
          onClick={() => requirePro(handleExportPDF, "pdfExport")}
        >
          <FileDown size={11} /> Exportar PDF
        </button>
      </div>

      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════ */}
      <div className="px-5 pt-4">

        {/* ── TABS ─────────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap gap-2 mb-5">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: "8px 16px",
                borderRadius: "12px",
                border: `1px solid ${tabActivo === t.id ? "#2D6BE4" : "var(--border-default)"}`,
                background: tabActivo === t.id ? "rgba(45,107,228,0.10)" : "var(--bg-surface)",
                cursor: "pointer",
                textAlign: "left",
                transition: "all 0.15s",
              }}
            >
              <p style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: tabActivo === t.id ? "#2D6BE4" : "var(--text-primary)", margin: 0 }}>
                {t.label}
              </p>
              <p style={{ fontSize: "9px", color: "var(--text-muted)", margin: 0 }}>{t.sub}</p>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">

          {/* ══════════════ TAB 1: TABLERO ═════════════════════════════════ */}
          {tabActivo === "tablero" && (
            <motion.div key="tablero"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* Config tablero */}
              <div
                className="flex flex-wrap items-end gap-4 rounded-xl border p-4"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}
              >
                <div style={{ flex: "2 1 200px" }}>
                  <label style={labelStyle}>Nombre del tablero</label>
                  <input
                    value={nombreTablero}
                    onChange={e => setEstado(p => ({ ...p, nombreTablero: e.target.value }))}
                    style={inputStyle}
                  />
                </div>
                <div style={{ flex: "0 0 140px" }}>
                  <label style={labelStyle}>Sistema</label>
                  <select
                    value={fasesTablero}
                    onChange={e => setEstado(p => ({ ...p, fasesTablero: Number(e.target.value) as 1 | 3 }))}
                    style={inputStyle}
                  >
                    <option value={1}>Monofásico</option>
                    <option value={3}>Trifásico</option>
                  </select>
                </div>
              </div>

              {/* KPIs */}
              {tableroResult && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {[
                    { label: "P. Instalada",   val: `${(tableroResult.potenciaTotalWatts / 1000).toFixed(1)} kW`,    sub: `${circuitos.length} circuitos`,                    accent: "#2D6BE4", ok: true },
                    { label: "P. Demandada",   val: `${(tableroResult.potenciaDemandadaWatts / 1000).toFixed(1)} kW`, sub: "Factor demanda — RIC N°4 Art. 4.4.1",             accent: "#7C3AED", ok: true },
                    { label: "Empalme",        val: `${tableroResult.computedTablero.empalmeAmp} A`,             sub: tableroResult.computedTablero.tipoEmpalme,         accent: "#FF6B2B", ok: true },
                    { label: "Estado RIC",     val: tableroResult.isValid ? "CUMPLE" : `${tableroResult.complianceSummary.infractions.length} infr.`, sub: `${tableroResult.complianceSummary.compliantCircuits}/${tableroResult.complianceSummary.totalCircuits} circuitos OK`, accent: tableroResult.isValid ? "#16A34A" : "#DC2626", ok: tableroResult.isValid },
                  ].map((k, i) => (
                    <motion.div key={k.label}
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                      className="rounded-xl border p-3"
                      style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)", borderTop: `2px solid ${k.accent}` }}
                    >
                      <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{k.label}</p>
                      <p style={{ fontSize: "15px", fontWeight: 900, color: k.accent, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{k.val}</p>
                      <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{k.sub}</p>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Tabla de circuitos */}
              <div className="rounded-xl overflow-hidden border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                <div
                  className="flex items-center justify-between px-4 py-2.5 border-b"
                  style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}
                >
                  <div>
                    <p style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>Circuitos del Tablero</p>
                    <p style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      Selección automática de sección, disjuntor y ducto — RIC N°4
                    </p>
                  </div>
                  <button
                    onClick={addCircuito}
                    style={{
                      display: "flex", alignItems: "center", gap: "5px",
                      padding: "5px 12px", borderRadius: "8px",
                      fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em",
                      background: "rgba(45,107,228,0.10)", border: "1px solid rgba(45,107,228,0.25)", color: "#2D6BE4",
                      cursor: "pointer",
                    }}
                  >
                    <Plus size={11} /> Añadir
                  </button>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table className="w-full border-collapse" style={{ minWidth: "900px" }}>
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Nombre",      w: "auto",  a: "left"   },
                          { h: "Tipo",        w: "110px", a: "left"   },
                          { h: "P (W)",       w: "72px",  a: "right"  },
                          { h: "L (m)",       w: "60px",  a: "right"  },
                          { h: "Fases",       w: "60px",  a: "center" },
                          { h: "→ Secc.",     w: "72px",  a: "right"  },
                          { h: "→ Disjuntor", w: "76px",  a: "right"  },
                          { h: "→ Ducto",     w: "76px",  a: "right"  },
                          { h: "→ ΔV%",       w: "64px",  a: "right"  },
                          { h: "OK",          w: "44px",  a: "center" },
                          { h: "",            w: "36px",  a: "center" },
                        ].map(({ h, w, a }) => (
                          <th key={h || "del"} style={{
                            width: w === "auto" ? undefined : w,
                            minWidth: w === "auto" ? "140px" : w,
                            padding: "5px 8px",
                            textAlign: a as React.CSSProperties["textAlign"],
                            fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em",
                            textTransform: "uppercase", color: "var(--text-secondary)",
                            borderRight: "1px solid rgba(255,255,255,0.04)",
                          }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence>
                        {circuitos.map((c, i) => {
                          const audit = tableroResult?.circuitResults.find(r => r.circuitId === c._lid);
                          const comp  = tableroResult?.computedTablero.circuits.find(r => r.id === c._lid);
                          const rowBase = audit && !audit.isValid
                            ? "rgba(220,38,38,0.04)"
                            : i % 2 === 0 ? "var(--bg-elevated)" : "var(--bg-surface)";

                          const cellInput: React.CSSProperties = {
                            background: "transparent", border: "none", outline: "none",
                            fontFamily: MONO, fontSize: "11px", color: "var(--text-primary)",
                            width: "100%", padding: "1px 2px",
                          };

                          return (
                            <motion.tr key={c._lid}
                              initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 4 }}
                              transition={{ duration: 0.12 }}
                              style={{ borderBottom: "1px solid var(--border-subtle)", background: rowBase, height: "38px" }}
                            >
                              {/* Nombre */}
                              <td style={{ padding: "3px 8px", borderRight: "1px solid var(--border-subtle)" }}>
                                <input
                                  value={c.name}
                                  onChange={e => updateCircuito(c._lid, "name", e.target.value)}
                                  style={{ ...cellInput, fontFamily: "'DM Sans', sans-serif", fontSize: "11px" }}
                                />
                              </td>
                              {/* Tipo */}
                              <td style={{ padding: "3px 6px", borderRight: "1px solid var(--border-subtle)" }}>
                                <select
                                  value={c.type}
                                  onChange={e => updateCircuito(c._lid, "type", e.target.value as RICType)}
                                  style={{ ...cellInput, cursor: "pointer", fontSize: "10px" }}
                                >
                                  {TIPOS_RIC.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                              </td>
                              {/* Potencia */}
                              <td style={{ padding: "3px 6px", borderRight: "1px solid var(--border-subtle)" }}>
                                <input type="number" value={c.powerWatts} min={1}
                                  onChange={e => updateCircuito(c._lid, "powerWatts", clamp(e.target.value))}
                                  style={{ ...cellInput, textAlign: "right" }}
                                />
                              </td>
                              {/* Longitud */}
                              <td style={{ padding: "3px 6px", borderRight: "1px solid var(--border-subtle)" }}>
                                <input type="number" value={c.lengthMeters} min={1}
                                  onChange={e => updateCircuito(c._lid, "lengthMeters", clamp(e.target.value))}
                                  style={{ ...cellInput, textAlign: "right" }}
                                />
                              </td>
                              {/* Fases */}
                              <td style={{ padding: "3px 6px", borderRight: "1px solid var(--border-subtle)", textAlign: "center" }}>
                                <select value={c.phases}
                                  onChange={e => updateCircuito(c._lid, "phases", Number(e.target.value) as 1 | 3)}
                                  style={{ ...cellInput, cursor: "pointer", textAlign: "center" }}
                                >
                                  <option value={1}>1φ</option>
                                  <option value={3}>3φ</option>
                                </select>
                              </td>
                              {/* Resultados auto */}
                              <td style={{ padding: "3px 8px", textAlign: "right", borderRight: "1px solid var(--border-subtle)" }}>
                                {comp && <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: "#2D6BE4" }}>{comp.sectionMm2} mm²</span>}
                              </td>
                              <td style={{ padding: "3px 8px", textAlign: "right", borderRight: "1px solid var(--border-subtle)" }}>
                                {comp && <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: "#7C3AED" }}>{comp.disyuntorAmp} A</span>}
                              </td>
                              <td style={{ padding: "3px 8px", textAlign: "right", borderRight: "1px solid var(--border-subtle)" }}>
                                {comp && <span style={{ fontFamily: MONO, fontSize: "10px", color: "var(--text-secondary)" }}>{comp.canalizacionId.toUpperCase()}</span>}
                              </td>
                              <td style={{ padding: "3px 8px", textAlign: "right", borderRight: "1px solid var(--border-subtle)" }}>
                                {audit && (
                                  <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: audit.voltageDropPercent <= 3 ? "#16A34A" : "#DC2626" }}>
                                    {audit.voltageDropPercent.toFixed(2)}%
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: "3px 8px", textAlign: "center", borderRight: "1px solid var(--border-subtle)" }}>
                                {audit && (
                                  audit.isValid
                                    ? <CheckCircle2 size={14} style={{ color: "#16A34A", margin: "0 auto" }} />
                                    : <AlertTriangle size={14} style={{ color: "#DC2626", margin: "0 auto" }} />
                                )}
                              </td>
                              <td style={{ padding: "3px 6px", textAlign: "center" }}>
                                <button
                                  onClick={() => removeCircuito(c._lid)}
                                  style={{ color: "var(--text-muted)", display: "flex", margin: "0 auto", background: "none", border: "none", cursor: "pointer" }}
                                  onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                                  onMouseLeave={e => (e.currentTarget.style.color = "var(--text-muted)")}
                                >
                                  <Trash2 size={11} />
                                </button>
                              </td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>

                      {circuitos.length === 0 && (
                        <tr>
                          <td colSpan={11} style={{ padding: "48px 16px", textAlign: "center" }}>
                            <Zap size={24} style={{ color: "var(--border-default)", margin: "0 auto 8px" }} />
                            <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                              Sin circuitos — presiona &ldquo;Añadir&rdquo; para comenzar.
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Infracciones */}
              {tableroResult && tableroResult.complianceSummary.infractions.length > 0 && (
                <div className="rounded-xl border p-4 space-y-2"
                  style={{ background: "rgba(220,38,38,0.04)", borderColor: "rgba(220,38,38,0.3)" }}>
                  <p style={{ fontSize: "9px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "#DC2626" }}>
                    Infracciones Normativas Detectadas
                  </p>
                  {tableroResult.complianceSummary.infractions.map((inf, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AlertTriangle size={10} style={{ color: "#DC2626", flexShrink: 0, marginTop: 1 }} />
                      <p style={{ fontSize: "9px", color: "#DC2626" }}>
                        <b>{inf.circuitName}</b>: {inf.infraction}
                        <span style={{ marginLeft: "6px", fontSize: "8px", opacity: 0.7 }}>[{inf.ref}]</span>
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Diferenciales */}
              {tableroResult && tableroResult.computedTablero.diferenciales.length > 0 && (
                <div className="rounded-xl border p-4"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                  <p style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-secondary)", marginBottom: "10px" }}>
                    Diferenciales — máx. 3 circuitos/dif. · capacidad ≥ Σ disyuntores (RIC N°5)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {tableroResult.computedTablero.diferenciales.map(dif => (
                      <div key={dif.id} className="rounded-lg border px-3 py-2"
                        style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                        <p style={{ fontSize: "9px", fontWeight: 900, color: "var(--text-primary)", fontFamily: MONO }}>
                          {dif.id} — {dif.capacidadAmp}A / {dif.sensibilidadMa}mA
                        </p>
                        <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>
                          {dif.circuitIds.join(" · ")}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Omnipolar + advertencias de diferenciales */}
              {tableroResult && (tableroResult.requiresOmnipolar || tableroResult.diferentialWarnings.length > 0) && (
                <div className="rounded-xl border p-4 space-y-2"
                  style={{ background: "rgba(255,107,43,0.06)", borderColor: "rgba(255,107,43,0.4)" }}>
                  {tableroResult.diferentialWarnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AlertTriangle size={12} style={{ color: "#FF6B2B", flexShrink: 0, marginTop: 1 }} />
                      <p style={{ fontSize: "9px", color: "#FF6B2B" }}>{w}</p>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 2: CONDUCTOR SIMPLE ═══════════════════════ */}
          {tabActivo === "conductor" && (
            <motion.div key="conductor"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* Inputs */}
              <div className="rounded-xl border p-5"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                <p style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)", marginBottom: "16px" }}>
                  Datos del Circuito — RIC N°4
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label style={labelStyle}>Nombre</label>
                    <input value={conductor.nombre} onChange={e => setC({ nombre: e.target.value })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Tipo circuito</label>
                    <select value={conductor.tipo} onChange={e => setC({ tipo: e.target.value as RICType })} style={inputStyle}>
                      {TIPOS_RIC.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Potencia (W)</label>
                    <input type="number" value={conductor.potenciaW} min={1} onChange={e => setC({ potenciaW: clamp(e.target.value) })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Longitud (m)</label>
                    <input type="number" value={conductor.longitudM} min={1} onChange={e => setC({ longitudM: clamp(e.target.value) })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Sistema</label>
                    <select value={conductor.fases} onChange={e => setC({ fases: Number(e.target.value) as 1 | 3 })} style={inputStyle}>
                      <option value={1}>Monofásico 220V</option>
                      <option value={3}>Trifásico 380V</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Ubicación</label>
                    <select value={conductor.ubicacion} onChange={e => setC({ ubicacion: e.target.value as "INTERIOR" | "EXTERIOR" | "BNUP" })} style={inputStyle}>
                      <option value="INTERIOR">Interior</option>
                      <option value="EXTERIOR">Exterior</option>
                      <option value="BNUP">BNUP</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Resultados */}
              {cCirc && cAudit && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      { label: "Sección mínima",  val: `${cCirc.sectionMm2} mm²`,                   sub: `H07Z1-K · RIC N°4`,                  accent: "#2D6BE4", ok: true },
                      { label: "Disjuntor",        val: `${cCirc.disyuntorAmp} A`,                   sub: `Id=${cAudit.currentIn.toFixed(1)}A — Regla de Oro`, accent: "#7C3AED", ok: cAudit.reglaOroOk },
                      { label: "Ducto PVC",        val: cCirc.canalizacionId.toUpperCase(),           sub: `Ocup. ${cAudit.ocupacionDuctoPct.toFixed(0)}% ≤40%`, accent: "#FF6B2B", ok: cAudit.ocupacionDuctoPct <= 40 },
                      { label: "Caída tensión",    val: `${cAudit.voltageDropPercent.toFixed(2)} %`,  sub: "Total acum. ≤ 5.0% — RIC N°3 Art. 5.1.3",  accent: cAudit.voltageDropPercent <= 5 ? "#16A34A" : "#DC2626", ok: cAudit.voltageDropPercent <= 5 },
                    ].map((k, i) => (
                      <motion.div key={k.label}
                        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{ background: "var(--bg-surface)", borderColor: k.ok ? "var(--border-default)" : "rgba(220,38,38,0.4)", borderTop: `2px solid ${k.accent}` }}
                      >
                        <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{k.label}</p>
                        <p style={{ fontSize: "22px", fontWeight: 900, color: k.accent, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{k.val}</p>
                        <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{k.sub}</p>
                      </motion.div>
                    ))}
                  </div>

                  {/* Detalles adicionales */}
                  <div className="rounded-xl border p-5"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
                      {[
                        { label: "Tierra (PE)",     val: `${cAudit.groundWireMm2} mm²` },
                        { label: "Ampacidad Iz",    val: `${cAudit.cableAmpacityCorregida.toFixed(0)} A` },
                        { label: "Corriente Id",    val: `${cAudit.currentIn.toFixed(1)} A` },
                        { label: "Ocup. ducto",     val: `${cAudit.ocupacionDuctoPct.toFixed(0)}%` },
                        { label: "IP",              val: cAudit.ipRating },
                        { label: "Regla de Oro",    val: cAudit.reglaOroOk ? "✓ OK" : "✗ Falla" },
                      ].map(({ label, val }) => (
                        <div key={label}>
                          <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>{label}</p>
                          <p style={{ fontSize: "13px", fontWeight: 900, color: "var(--text-primary)", fontFamily: MONO, marginTop: "2px" }}>{val}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {cAudit.warnings.length > 0 && (
                    <div className="rounded-xl border p-4 space-y-1.5"
                      style={{ background: "rgba(220,38,38,0.04)", borderColor: "rgba(220,38,38,0.3)" }}>
                      {cAudit.warnings.map((w, i) => (
                        <p key={i} className="flex items-start gap-2" style={{ fontSize: "9px", color: "#DC2626" }}>
                          <AlertTriangle size={10} style={{ flexShrink: 0, marginTop: 1 }} />{w}
                        </p>
                      ))}
                    </div>
                  )}

                  {cAudit.warnings.length === 0 && (
                    <div className="rounded-xl border p-4 flex items-center gap-3"
                      style={{ background: "rgba(22,163,74,0.05)", borderColor: "rgba(22,163,74,0.3)" }}>
                      <CheckCircle2 size={16} style={{ color: "#16A34A", flexShrink: 0 }} />
                      <p style={{ fontSize: "10px", fontWeight: 900, color: "#16A34A" }}>
                        Circuito conforme — Regla de Oro, ΔV y ocupación ducto dentro de límites RIC N°4.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 3: CAÍDA DE TENSIÓN ═══════════════════════ */}
          {tabActivo === "caida" && (
            <motion.div key="caida"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* Inputs */}
              <div className="rounded-xl border p-5"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                <p style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)", marginBottom: "16px" }}>
                  Verificación ΔV — RIC N°3 Art. 5.1.3
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label style={labelStyle}>Sección conductor (mm²)</label>
                    <select value={caida.seccionMm2} onChange={e => setD({ seccionMm2: Number(e.target.value) })} style={inputStyle}>
                      {SECCIONES.map(s => <option key={s} value={s}>{s} mm²</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Corriente Id (A)</label>
                    <input type="number" value={caida.corrienteA} min={0.1} step={0.5}
                      onChange={e => setD({ corrienteA: clamp(e.target.value) })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Longitud (m)</label>
                    <input type="number" value={caida.longitudM} min={1}
                      onChange={e => setD({ longitudM: clamp(e.target.value) })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Sistema</label>
                    <select value={caida.fases} onChange={e => setD({ fases: Number(e.target.value) as 1 | 3 })} style={inputStyle}>
                      <option value={1}>Monofásico (k=2)</option>
                      <option value={3}>Trifásico (k=√3)</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Tensión nominal (V)</label>
                    <select value={caida.voltaje} onChange={e => setD({ voltaje: Number(e.target.value) as 220 | 380 })} style={inputStyle}>
                      <option value={220}>220 V</option>
                      <option value={380}>380 V</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* KPI resultado */}
              {caidaResult && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      { label: "ΔV absoluta",   val: `${caidaResult.vDrop.toFixed(3)} V`,   sub: "ΔV = ρ·L·I·k / S",               accent: "#2D6BE4",                                        ok: true },
                      { label: "ΔV% circuito",  val: `${caidaResult.pct.toFixed(2)} %`,      sub: "Alimentador ≤ 3.0% · Terminal: total ≤ 5.0%",  accent: caidaResult.cumpleTerminal ? "#16A34A" : caidaResult.cumpleTotal ? "#EAB308" : "#DC2626", ok: caidaResult.cumpleTotal },
                      { label: "Margen restante", val: `${Math.max(0, 5 - caidaResult.pct).toFixed(2)} %`, sub: "Disponible para terminal si este es alimentador", accent: caidaResult.cumpleTerminal ? "#16A34A" : "#EAB308", ok: caidaResult.cumpleTotal },
                      { label: "Ampacidad Iz",  val: caidaResult.iz ? `${caidaResult.iz} A` : "—", sub: "RIC N°4 Tabla 4.1 · 30°C", accent: "#7C3AED",                                        ok: true },
                    ].map((k, i) => (
                      <motion.div key={k.label}
                        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{ background: "var(--bg-surface)", borderColor: k.ok ? "var(--border-default)" : "rgba(220,38,38,0.4)", borderTop: `2px solid ${k.accent}` }}
                      >
                        <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{k.label}</p>
                        <p style={{ fontSize: "24px", fontWeight: 900, color: k.accent, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{k.val}</p>
                        <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{k.sub}</p>
                      </motion.div>
                    ))}
                  </div>

                  {/* Diagnóstico */}
                  <div
                    className="rounded-xl border p-4 flex items-start gap-3"
                    style={{
                      background: caidaResult.cumpleTerminal ? "rgba(22,163,74,0.05)" : "rgba(220,38,38,0.05)",
                      borderColor: caidaResult.cumpleTerminal ? "rgba(22,163,74,0.3)" : "rgba(220,38,38,0.3)",
                    }}
                  >
                    {caidaResult.cumpleTerminal
                      ? <CheckCircle2 size={16} style={{ color: "#16A34A", flexShrink: 0, marginTop: 1 }} />
                      : <AlertTriangle size={16} style={{ color: "#DC2626", flexShrink: 0, marginTop: 1 }} />
                    }
                    <div>
                      <p style={{ fontSize: "10px", fontWeight: 900, color: caidaResult.cumpleTerminal ? "#16A34A" : "#DC2626" }}>
                        {caidaResult.cumpleTerminal ? "Cumple límite alimentador ≤3%" : caidaResult.cumpleTotal ? "Supera ≤3% — válido solo como circuito terminal (≤5% acum.)" : "Infracción — supera ≤5% acumulado máximo"}
                      </p>
                      <p style={{ fontSize: "9px", color: "var(--text-secondary)", marginTop: "2px" }}>
                        {caidaResult.cumpleTerminal
                          ? `ΔV = ${caidaResult.pct.toFixed(2)}% ≤ 3.0% — Alimentador conforme RIC N°3 Art. 5.1.3. Margen restante para circuito terminal: ${(5 - caidaResult.pct).toFixed(2)}%.`
                          : caidaResult.cumpleTotal
                            ? `ΔV = ${caidaResult.pct.toFixed(2)}% — Supera ≤3% del alimentador. Válido solo si este es el circuito terminal y el alimentador tiene ΔV ≤ ${(5 - caidaResult.pct).toFixed(2)}%.`
                            : `ΔV = ${caidaResult.pct.toFixed(2)}% > 5.0% — Infracción RIC N°3 Art. 5.1.3. Aumentar sección o reducir longitud.`
                        }
                      </p>
                      <p style={{ fontSize: "9px", color: "var(--text-muted)", marginTop: "6px", fontFamily: MONO }}>
                        ΔV = 0.021 × {caida.longitudM} × {caida.corrienteA} × {caida.fases === 1 ? "2" : "√3"} / {caida.seccionMm2} = {caidaResult.vDrop.toFixed(4)} V → {caidaResult.pct.toFixed(2)}%
                      </p>
                    </div>
                  </div>

                  {/* Tabla comparativa secciones */}
                  <div className="rounded-xl overflow-hidden border"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <div className="px-4 py-2.5 border-b"
                      style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                      <p style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>
                        Comparativa de secciones — Id = {caida.corrienteA} A · L = {caida.longitudM} m
                      </p>
                    </div>
                    <div style={{ overflowX: "auto" }}>
                      <table className="w-full border-collapse">
                        <thead>
                          <tr style={{ background: "#0F172A" }}>
                            {["Sección", "Ampacidad", "ΔV (V)", "ΔV%", "Terminal ≤3%", "Total ≤5%"].map(h => (
                              <th key={h} style={{
                                padding: "5px 12px", fontSize: "7.5px", fontWeight: 900,
                                letterSpacing: "0.1em", textTransform: "uppercase",
                                color: "var(--text-secondary)", textAlign: "right",
                                borderRight: "1px solid rgba(255,255,255,0.04)",
                              }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {SECCIONES.map((s, i) => {
                            const k = caida.fases === 3 ? Math.sqrt(3) : 2;
                            const vd = (k * caida.longitudM * caida.corrienteA * RHO_COPPER) / s;
                            const p  = (vd / caida.voltaje) * 100;
                            const okT = p <= 3;
                            const ok5 = p <= 5;
                            const isSel = s === caida.seccionMm2;
                            const cond = CONDUCTORES_RIC_4.find(c => c.seccionMm2 === s);
                            const rowBase = isSel ? "rgba(45,107,228,0.08)" : i % 2 === 0 ? "var(--bg-elevated)" : "var(--bg-surface)";

                            return (
                              <tr key={s} style={{
                                borderBottom: "1px solid var(--border-subtle)", background: rowBase,
                                outline: isSel ? "1px solid #2D6BE4" : "none", outlineOffset: "-1px",
                              }}>
                                <td style={{ padding: "5px 12px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "10px", fontWeight: isSel ? 900 : 600, color: isSel ? "#2D6BE4" : "var(--text-primary)" }}>
                                    {s} mm²{isSel ? " ◀" : ""}
                                  </span>
                                </td>
                                <td style={{ padding: "5px 12px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "10px", color: "var(--text-secondary)" }}>{cond?.capacidadAmp ?? "—"} A</span>
                                </td>
                                <td style={{ padding: "5px 12px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "10px", color: "var(--text-secondary)" }}>{vd.toFixed(3)}</span>
                                </td>
                                <td style={{ padding: "5px 12px", textAlign: "right" }}>
                                  <span style={{ fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: okT ? "#16A34A" : ok5 ? "#EAB308" : "#DC2626" }}>
                                    {p.toFixed(2)}%
                                  </span>
                                </td>
                                <td style={{ padding: "5px 12px", textAlign: "right" }}>
                                  {okT
                                    ? <CheckCircle2 size={12} style={{ color: "#16A34A", marginLeft: "auto" }} />
                                    : <AlertTriangle size={12} style={{ color: "#DC2626", marginLeft: "auto" }} />
                                  }
                                </td>
                                <td style={{ padding: "5px 12px", textAlign: "right" }}>
                                  {ok5
                                    ? <CheckCircle2 size={12} style={{ color: "#16A34A", marginLeft: "auto" }} />
                                    : <AlertTriangle size={12} style={{ color: "#DC2626", marginLeft: "auto" }} />
                                  }
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 4: ILUMINACIÓN ════════════════════════════ */}
          {tabActivo === "iluminacion" && (
            <motion.div key="iluminacion"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              <div className="rounded-xl border p-5"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                <p style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)", marginBottom: "16px" }}>
                  Método de Lúmenes — DS 594 MINSAL / NCh Elec
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label style={labelStyle}>Tipo de recinto</label>
                    <select value={iluminacion.tipoRecinto} onChange={e => setI({ tipoRecinto: e.target.value })} style={inputStyle}>
                      {RECINTOS_LUX.map(r => (
                        <option key={r.tipo} value={r.tipo}>{r.tipo} — mín. {r.luxMin} lux</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Largo del recinto (m)</label>
                    <input type="number" value={iluminacion.largo} min={0.5} step={0.5}
                      onChange={e => setI({ largo: clamp(e.target.value) })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Ancho del recinto (m)</label>
                    <input type="number" value={iluminacion.ancho} min={0.5} step={0.5}
                      onChange={e => setI({ ancho: clamp(e.target.value) })} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Altura útil (m)</label>
                    <input type="number" value={iluminacion.alturaUtil} min={0.5} step={0.1}
                      onChange={e => setI({ alturaUtil: clamp(e.target.value) })} style={inputStyle} />
                    <p style={{ fontSize: "8px", color: "var(--text-muted)", marginTop: "2px" }}>H entre luminaria y plano de trabajo</p>
                  </div>
                  <div>
                    <label style={labelStyle}>Flujo por artefacto (lm)</label>
                    <input type="number" value={iluminacion.flujoPorArtefactoLm} min={100}
                      onChange={e => setI({ flujoPorArtefactoLm: clamp(e.target.value) })} style={inputStyle} />
                    <p style={{ fontSize: "8px", color: "var(--text-muted)", marginTop: "2px" }}>Panel 60W ≈ 4800 lm · Downlight 15W ≈ 1200 lm</p>
                  </div>
                  <div>
                    <label style={labelStyle}>Factor utilización η</label>
                    <input type="number" value={iluminacion.factorUtilizacion} min={0.1} max={1} step={0.05}
                      onChange={e => setI({ factorUtilizacion: clamp(e.target.value) })} style={inputStyle} />
                    <p style={{ fontSize: "8px", color: "var(--text-muted)", marginTop: "2px" }}>0.5–0.8 según geometría y reflectancias</p>
                  </div>
                  <div>
                    <label style={labelStyle}>Factor mantenimiento fm</label>
                    <input type="number" value={iluminacion.factorMantenimiento} min={0.5} max={1} step={0.05}
                      onChange={e => setI({ factorMantenimiento: clamp(e.target.value) })} style={inputStyle} />
                    <p style={{ fontSize: "8px", color: "var(--text-muted)", marginTop: "2px" }}>0.7–0.9 · depreciación lúmenes y suciedad</p>
                  </div>
                </div>
              </div>

              {ilumResult && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      { label: "N° artefactos",  val: String(ilumResult.n),                   sub: `Flujo total: ${(ilumResult.n * iluminacion.flujoPorArtefactoLm).toLocaleString("es-CL")} lm`, accent: "#2D6BE4" },
                      { label: "Lux real",        val: `${ilumResult.luxReal.toFixed(0)} lx`,  sub: `Mínimo ${ilumResult.luxMin} lux — ${ilumResult.norma}`,                                        accent: ilumResult.cumple ? "#16A34A" : "#DC2626" },
                      { label: "Área",            val: `${ilumResult.area.toFixed(1)} m²`,     sub: `${iluminacion.largo}m × ${iluminacion.ancho}m`,                                                 accent: "#7C3AED" },
                      { label: "Densidad",        val: `${ilumResult.densidad.toFixed(1)} W/m²`, sub: "Estimado ~40W/artefacto",                                                                      accent: "#FF6B2B" },
                    ].map((k, i) => (
                      <motion.div key={k.label}
                        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)", borderTop: `2px solid ${k.accent}` }}
                      >
                        <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{k.label}</p>
                        <p style={{ fontSize: "24px", fontWeight: 900, color: k.accent, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{k.val}</p>
                        <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{k.sub}</p>
                      </motion.div>
                    ))}
                  </div>

                  {/* Memoria de cálculo */}
                  <div className="rounded-xl border p-5"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <p style={{ fontSize: "10px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-secondary)", marginBottom: "12px" }}>
                      Memoria de Cálculo — Método de Lúmenes
                    </p>
                    <div className="space-y-1.5" style={{ fontFamily: MONO, fontSize: "10px" }}>
                      {[
                        `E_mín = ${ilumResult.luxMin} lux  [${iluminacion.tipoRecinto} — ${ilumResult.norma}]`,
                        `A = ${iluminacion.largo} × ${iluminacion.ancho} = ${ilumResult.area.toFixed(1)} m²`,
                        `Φ_nec = (E × A) / (η × fm) = (${ilumResult.luxMin} × ${ilumResult.area.toFixed(1)}) / (${iluminacion.factorUtilizacion} × ${iluminacion.factorMantenimiento}) = ${ilumResult.flujoNec.toFixed(0)} lm`,
                        `N = ⌈ Φ_nec / Φ_artefacto ⌉ = ⌈ ${ilumResult.flujoNec.toFixed(0)} / ${iluminacion.flujoPorArtefactoLm} ⌉ = ${ilumResult.n} artefactos`,
                        `E_real = (N × Φ × η × fm) / A = (${ilumResult.n} × ${iluminacion.flujoPorArtefactoLm} × ${iluminacion.factorUtilizacion} × ${iluminacion.factorMantenimiento}) / ${ilumResult.area.toFixed(1)} = ${ilumResult.luxReal.toFixed(0)} lux`,
                      ].map((line, i) => (
                        <p key={i} style={{ color: i === 4 ? (ilumResult.cumple ? "#16A34A" : "#DC2626") : "var(--text-secondary)" }}>
                          {line}
                        </p>
                      ))}
                    </div>
                    <div
                      className="mt-4 flex items-center gap-2"
                      style={{ fontSize: "9px", fontWeight: 900, color: ilumResult.cumple ? "#16A34A" : "#DC2626" }}
                    >
                      {ilumResult.cumple
                        ? <><CheckCircle2 size={12} /> Cumple nivel mínimo de iluminación DS 594 MINSAL</>
                        : <><AlertTriangle size={12} /> No cumple — aumentar artefactos o flujo luminoso</>
                      }
                    </div>
                  </div>

                  {/* Tabla niveles de referencia */}
                  <div className="rounded-xl overflow-hidden border"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <div className="px-4 py-2.5 border-b"
                      style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                      <p style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>
                        Niveles de iluminación — DS 594 MINSAL
                      </p>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr style={{ background: "#0F172A" }}>
                          {["Tipo de recinto", "Lux mínimo", "Norma"].map(h => (
                            <th key={h} style={{ padding: "5px 12px", fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", textAlign: "left", borderRight: "1px solid rgba(255,255,255,0.04)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {RECINTOS_LUX.map((r, i) => {
                          const isSel = r.tipo === iluminacion.tipoRecinto;
                          return (
                            <tr key={r.tipo} style={{
                              borderBottom: "1px solid var(--border-subtle)",
                              background: isSel ? "rgba(45,107,228,0.08)" : i % 2 === 0 ? "var(--bg-elevated)" : "var(--bg-surface)",
                              outline: isSel ? "1px solid #2D6BE4" : "none", outlineOffset: "-1px",
                            }}>
                              <td style={{ padding: "5px 12px", fontSize: "10px", fontWeight: isSel ? 700 : 400, color: isSel ? "#2D6BE4" : "var(--text-primary)" }}>{r.tipo}{isSel ? " ◀" : ""}</td>
                              <td style={{ padding: "5px 12px", fontFamily: MONO, fontSize: "11px", fontWeight: 700, color: "#EAB308" }}>{r.luxMin} lux</td>
                              <td style={{ padding: "5px 12px", fontSize: "9px", color: "var(--text-muted)" }}>{r.norma}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 5: ALIMENTADOR ═══════════════════════════ */}
          {tabActivo === "alimentador" && (
            <motion.div key="alimentador"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              <div className="rounded-xl border p-5"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                <p style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)", marginBottom: "16px" }}>
                  Alimentador Principal — RIC N°3 Tabla 3.1 · Factor de Demanda
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label style={labelStyle}>Tipo de edificio</label>
                    <select value={alimentador.tipoEdificio}
                      onChange={e => setA({ tipoEdificio: e.target.value as TipoEdificio })}
                      style={inputStyle}>
                      <option value="VIVIENDA">Vivienda (100% + 35%)</option>
                      <option value="COMERCIO">Comercio (100%/75%/50%)</option>
                      <option value="INDUSTRIAL">Industrial (100% — sin reducción)</option>
                      <option value="LUGAR_REUNION">Lugar de Reunión (100% + LH obligatorio)</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Potencia instalada total (W)</label>
                    <input type="number" value={alimentador.potenciaTotalW} min={100}
                      onChange={e => setA({ potenciaTotalW: clamp(e.target.value) })}
                      style={inputStyle} />
                    {tableroResult && (
                      <button
                        onClick={() => setA({ potenciaTotalW: tableroResult.potenciaTotalWatts })}
                        style={{ fontSize: "8px", color: "#2D6BE4", background: "none", border: "none", cursor: "pointer", marginTop: "2px", padding: 0 }}>
                        ↑ Importar del tablero ({tableroResult.potenciaTotalWatts} W)
                      </button>
                    )}
                  </div>
                  <div>
                    <label style={labelStyle}>Longitud alimentador (m)</label>
                    <input type="number" value={alimentador.longitudM} min={1}
                      onChange={e => setA({ longitudM: clamp(e.target.value) })}
                      style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Sistema</label>
                    <select value={alimentador.fases} onChange={e => setA({ fases: Number(e.target.value) as 1 | 3 })} style={inputStyle}>
                      <option value={1}>Monofásico 220V</option>
                      <option value={3}>Trifásico 380V</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Temperatura ambiente (°C)</label>
                    <input type="number" value={alimentador.temperaturaAmbC} min={10} max={60}
                      onChange={e => setA({ temperaturaAmbC: clamp(e.target.value) })}
                      style={inputStyle} />
                    <p style={{ fontSize: "8px", color: "var(--text-muted)", marginTop: "2px" }}>f_t aplicado si &gt; 30°C — RIC N°4 Tabla 4.2</p>
                  </div>
                  <div>
                    <label style={labelStyle}>N° conductores en ducto</label>
                    <input type="number" value={alimentador.numCondDucto} min={1} max={20}
                      onChange={e => setA({ numCondDucto: clamp(e.target.value) })}
                      style={inputStyle} />
                    <p style={{ fontSize: "8px", color: "var(--text-muted)", marginTop: "2px" }}>f_n aplicado si ≥4 conductores — RIC N°4 Tabla 4.3</p>
                  </div>
                </div>
              </div>

              {alimentadorResult && (
                <div className="space-y-3">
                  {/* Factor demanda display */}
                  <div className="rounded-xl border p-4 flex items-center gap-6"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <div>
                      <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>P. Instalada</p>
                      <p style={{ fontSize: "18px", fontWeight: 900, color: "var(--text-primary)", fontFamily: MONO }}>{(alimentador.potenciaTotalW / 1000).toFixed(2)} kW</p>
                    </div>
                    <div style={{ fontSize: "22px", color: "var(--text-muted)" }}>×</div>
                    <div>
                      <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>Factor Demanda</p>
                      <p style={{ fontSize: "18px", fontWeight: 900, color: "#7C3AED", fontFamily: MONO }}>{(alimentadorResult.factorDemanda * 100).toFixed(0)}%</p>
                    </div>
                    <div style={{ fontSize: "22px", color: "var(--text-muted)" }}>=</div>
                    <div>
                      <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)" }}>P. Demandada</p>
                      <p style={{ fontSize: "18px", fontWeight: 900, color: "#2D6BE4", fontFamily: MONO }}>{(alimentadorResult.potenciaDemandadaW / 1000).toFixed(2)} kW</p>
                    </div>
                    <div style={{ marginLeft: "auto", textAlign: "right" }}>
                      <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{alimentadorResult.normRef}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      { label: "Corriente Id",    val: `${alimentadorResult.corrienteA.toFixed(1)} A`,  sub: "Corriente de diseño demandada",       accent: "#2D6BE4",  ok: true },
                      { label: "Sección RZ1-K",   val: `${alimentadorResult.seccionMm2} mm²`,           sub: "Obligatorio RZ1-K — sin empalmes",    accent: "#7C3AED",  ok: true },
                      { label: "Disjuntor gral.", val: `${alimentadorResult.disyuntorAmp} A`,           sub: `Iz_corr = ${alimentadorResult.izCorregidaA.toFixed(0)}A`, accent: "#FF6B2B", ok: true },
                      { label: "ΔV alimentador",  val: `${alimentadorResult.voltageDropPct.toFixed(2)}%`, sub: "Límite ≤ 3.0% — RIC N°3 Art. 5.1.3", accent: alimentadorResult.cumpleVDrop ? "#16A34A" : "#DC2626", ok: alimentadorResult.cumpleVDrop },
                    ].map((k, i) => (
                      <motion.div key={k.label}
                        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{ background: "var(--bg-surface)", borderColor: k.ok ? "var(--border-default)" : "rgba(220,38,38,0.4)", borderTop: `2px solid ${k.accent}` }}
                      >
                        <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{k.label}</p>
                        <p style={{ fontSize: "22px", fontWeight: 900, color: k.accent, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{k.val}</p>
                        <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{k.sub}</p>
                      </motion.div>
                    ))}
                  </div>

                  {alimentadorResult.warnings.length > 0 && (
                    <div className="rounded-xl border p-4 space-y-1.5"
                      style={{ background: alimentador.tipoEdificio === "LUGAR_REUNION" ? "rgba(220,38,38,0.05)" : "rgba(234,179,8,0.05)", borderColor: alimentador.tipoEdificio === "LUGAR_REUNION" ? "rgba(220,38,38,0.3)" : "rgba(234,179,8,0.3)" }}>
                      {alimentadorResult.warnings.map((w, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <AlertTriangle size={11} style={{ color: alimentador.tipoEdificio === "LUGAR_REUNION" ? "#DC2626" : "#EAB308", flexShrink: 0, marginTop: 1 }} />
                          <p style={{ fontSize: "9px", color: alimentador.tipoEdificio === "LUGAR_REUNION" ? "#DC2626" : "#92400E" }}>{w}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tabla de factores de demanda por tipo */}
                  <div className="rounded-xl overflow-hidden border"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <div className="px-4 py-2.5 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                      <p style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>Tabla de Factores de Demanda — RIC N°3 Tabla 3.1</p>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr style={{ background: "#0F172A" }}>
                          {["Tipo edificio", "Tramo 1", "Tramo 2", "Tramo 3", "Material"].map(h => (
                            <th key={h} style={{ padding: "5px 12px", fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", textAlign: "left", borderRight: "1px solid rgba(255,255,255,0.04)" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { tipo: "VIVIENDA",       t1: "100% ≤3 kW",  t2: "35% excedente",     t3: "—",           mat: "RZ1-K / H07Z1-K",    sel: alimentador.tipoEdificio === "VIVIENDA" },
                          { tipo: "COMERCIO",       t1: "100% ≤3 kW",  t2: "75% 3–10 kW",       t3: "50% >10 kW",  mat: "RZ1-K / H07Z1-K",    sel: alimentador.tipoEdificio === "COMERCIO" },
                          { tipo: "INDUSTRIAL",     t1: "100%",        t2: "—",                  t3: "—",           mat: "RZ1-K recomendado",   sel: alimentador.tipoEdificio === "INDUSTRIAL" },
                          { tipo: "LUGAR REUNIÓN",  t1: "100%",        t2: "—",                  t3: "—",           mat: "RZ1-K / H07Z1-K OBLIGATORIO", sel: alimentador.tipoEdificio === "LUGAR_REUNION" },
                        ].map((r, i) => (
                          <tr key={r.tipo} style={{
                            borderBottom: "1px solid var(--border-subtle)",
                            background: r.sel ? "rgba(45,107,228,0.08)" : i % 2 === 0 ? "var(--bg-elevated)" : "var(--bg-surface)",
                            outline: r.sel ? "1px solid #2D6BE4" : "none", outlineOffset: "-1px",
                          }}>
                            <td style={{ padding: "5px 12px", fontSize: "10px", fontWeight: r.sel ? 700 : 400, color: r.sel ? "#2D6BE4" : "var(--text-primary)" }}>{r.tipo}{r.sel ? " ◀" : ""}</td>
                            <td style={{ padding: "5px 12px", fontFamily: MONO, fontSize: "10px", color: "#16A34A" }}>{r.t1}</td>
                            <td style={{ padding: "5px 12px", fontFamily: MONO, fontSize: "10px", color: "var(--text-secondary)" }}>{r.t2}</td>
                            <td style={{ padding: "5px 12px", fontFamily: MONO, fontSize: "10px", color: "var(--text-muted)" }}>{r.t3}</td>
                            <td style={{ padding: "5px 12px", fontSize: "9px", color: r.tipo === "LUGAR REUNIÓN" ? "#DC2626" : "var(--text-secondary)", fontWeight: r.tipo === "LUGAR REUNIÓN" ? 700 : 400 }}>{r.mat}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 6: IP & BPC ════════════════════════════════ */}
          {tabActivo === "ip_bpc" && (
            <motion.div key="ip_bpc"
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-6"
            >
              {/* ── IP CALCULATOR ── */}
              <div className="space-y-3">
                <p style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)" }}>
                  Calculadora Grado IP — IEC 60529
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border p-5 space-y-4"
                    style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                    <div>
                      <label style={labelStyle}>Primera cifra — Protección contra sólidos (0–6)</label>
                      <div className="flex items-center gap-3 mt-1">
                        <input type="range" min={0} max={6} value={estado.ipDust}
                          onChange={e => setEstado(p => ({ ...p, ipDust: Number(e.target.value) }))}
                          style={{ flex: 1, accentColor: "#2D6BE4" }} />
                        <span style={{ fontSize: "22px", fontWeight: 900, color: "#2D6BE4", fontFamily: MONO, minWidth: "28px" }}>{estado.ipDust}</span>
                      </div>
                      <div className="flex justify-between mt-1">
                        {[0,1,2,3,4,5,6].map(n => (
                          <span key={n} style={{ fontSize: "7px", color: n === estado.ipDust ? "#2D6BE4" : "var(--text-muted)", fontFamily: MONO, fontWeight: n === estado.ipDust ? 900 : 400 }}>{n}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>Segunda cifra — Protección contra agua (0–8)</label>
                      <div className="flex items-center gap-3 mt-1">
                        <input type="range" min={0} max={8} value={estado.ipWater}
                          onChange={e => setEstado(p => ({ ...p, ipWater: Number(e.target.value) }))}
                          style={{ flex: 1, accentColor: "#2D6BE4" }} />
                        <span style={{ fontSize: "22px", fontWeight: 900, color: "#7C3AED", fontFamily: MONO, minWidth: "28px" }}>{estado.ipWater}</span>
                      </div>
                      <div className="flex justify-between mt-1">
                        {[0,1,2,3,4,5,6,7,8].map(n => (
                          <span key={n} style={{ fontSize: "7px", color: n === estado.ipWater ? "#7C3AED" : "var(--text-muted)", fontFamily: MONO, fontWeight: n === estado.ipWater ? 900 : 400 }}>{n}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Resultado IP */}
                  <div className="rounded-xl border p-5 flex flex-col justify-center items-center"
                    style={{ background: "rgba(45,107,228,0.06)", borderColor: "#2D6BE4" }}>
                    <p style={{ fontSize: "9px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.2em", color: "var(--text-muted)", marginBottom: "8px" }}>
                      Grado de Protección
                    </p>
                    <p style={{ fontSize: "52px", fontWeight: 900, color: "#2D6BE4", fontFamily: MONO, lineHeight: 1, marginBottom: "8px", letterSpacing: "-0.02em" }}>
                      {ipResult.codigo}
                    </p>
                    <p style={{ fontSize: "10px", color: "var(--text-secondary)", textAlign: "center", marginBottom: "12px" }}>
                      {ipResult.descripcion}
                    </p>
                    <div style={{ background: "var(--bg-elevated)", borderRadius: "8px", padding: "8px 14px", width: "100%" }}>
                      <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "4px" }}>Aplicaciones típicas</p>
                      {ipResult.aplicaciones.map((a, i) => (
                        <p key={i} style={{ fontSize: "9px", color: "var(--text-secondary)" }}>• {a}</p>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Tabla referencia IP */}
                <div className="rounded-xl overflow-hidden border"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                  <div className="px-4 py-2.5 border-b" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                    <p style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>Referencia rápida — Grados IP habituales en instalaciones</p>
                  </div>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {["IP", "Sólidos", "Agua", "Uso típico"].map(h => (
                          <th key={h} style={{ padding: "5px 12px", fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", textAlign: "left", borderRight: "1px solid rgba(255,255,255,0.04)" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { ip: "IP20", s: "0 — sin prot.", a: "0 — sin prot.", uso: "Tableros interiores secos" },
                        { ip: "IP44", s: "4 — alambre fino", a: "4 — proyección", uso: "Interior general, talleres" },
                        { ip: "IP54", s: "5 — polvo", a: "4 — proyección", uso: "Zonas húmedas, exteriores cubiertos" },
                        { ip: "IP55", s: "5 — polvo", a: "5 — chorro bajo presión", uso: "Lavados industriales" },
                        { ip: "IP65", s: "6 — estanco", a: "5 — chorro bajo presión", uso: "Exterior, polvo fino, luminarias viales" },
                        { ip: "IP67", s: "6 — estanco", a: "7 — inmersión 1m/30min", uso: "Sótanos inundables, fosas" },
                        { ip: "IP68", s: "6 — estanco", a: "8 — inmersión continua", uso: "Piscinas, pozos, marina" },
                      ].map((r, i) => {
                        const isSel = r.ip === ipResult.codigo;
                        return (
                          <tr key={r.ip} style={{
                            borderBottom: "1px solid var(--border-subtle)",
                            background: isSel ? "rgba(45,107,228,0.08)" : i % 2 === 0 ? "var(--bg-elevated)" : "var(--bg-surface)",
                            outline: isSel ? "1px solid #2D6BE4" : "none", outlineOffset: "-1px",
                          }}>
                            <td style={{ padding: "5px 12px", fontFamily: MONO, fontSize: "11px", fontWeight: 900, color: isSel ? "#2D6BE4" : "var(--text-primary)" }}>{r.ip}</td>
                            <td style={{ padding: "5px 12px", fontSize: "9px", color: "var(--text-secondary)" }}>{r.s}</td>
                            <td style={{ padding: "5px 12px", fontSize: "9px", color: "var(--text-secondary)" }}>{r.a}</td>
                            <td style={{ padding: "5px 12px", fontSize: "9px", color: "var(--text-secondary)" }}>{r.uso}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── BPC CALCULATOR ── */}
              <div className="space-y-3">
                <p style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)" }}>
                  Bandeja Portaconductores — RIC N°4 Art. 6.3 · Ocupación ≤ 40%
                </p>

                <div className="rounded-xl border p-5"
                  style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label style={labelStyle}>Ancho bandeja (mm)</label>
                      <select value={bpc.anchoBandejaMm}
                        onChange={e => setBPC({ anchoBandejaMm: Number(e.target.value) })}
                        style={inputStyle}>
                        {[50, 100, 150, 200, 300, 400, 500, 600].map(w => (
                          <option key={w} value={w}>{w} mm</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Alto bandeja (mm)</label>
                      <select value={bpc.altoBandejaMm}
                        onChange={e => setBPC({ altoBandejaMm: Number(e.target.value) })}
                        style={inputStyle}>
                        {[35, 50, 60, 75, 100, 150].map(h => (
                          <option key={h} value={h}>{h} mm</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Tabla conductores BPC */}
                  <div className="rounded-lg overflow-hidden border" style={{ borderColor: "var(--border-default)" }}>
                    <div className="flex items-center justify-between px-3 py-2 border-b"
                      style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                      <p style={{ fontSize: "10px", fontWeight: 900, color: "var(--text-secondary)" }}>Conductores en bandeja</p>
                      <button onClick={addBPCCond}
                        style={{ display: "flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "6px", fontSize: "9px", fontWeight: 900, textTransform: "uppercase", background: "rgba(45,107,228,0.10)", border: "1px solid rgba(45,107,228,0.25)", color: "#2D6BE4", cursor: "pointer" }}>
                        <Plus size={10} /> Añadir
                      </button>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr style={{ background: "#0F172A" }}>
                          {["Descripción", "Sección (mm²)", "Cantidad", "Área total (mm²)", ""].map(h => (
                            <th key={h} style={{ padding: "4px 8px", fontSize: "7.5px", fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-secondary)", textAlign: "left" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {bpc.conductores.map((c, i) => {
                          const od = [1.5,5.5,2.5,6.5,4,7.5,6,9,10,11,16,13.5,25,16.5,35,19,50,22.5].reduce((acc: Record<number,number>, v, idx, arr) => {
                            if (idx % 2 === 0) acc[v] = arr[idx + 1]; return acc;
                          }, {})[c.seccionMm2] ?? (Math.sqrt(c.seccionMm2) * 2.5 + 2);
                          const area = Math.PI * (od / 2) ** 2 * c.cantidad;
                          return (
                            <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)", background: i % 2 === 0 ? "var(--bg-elevated)" : "var(--bg-surface)", height: "34px" }}>
                              <td style={{ padding: "2px 8px" }}>
                                <input value={c.descripcion ?? ""} placeholder="Descripción"
                                  onChange={e => updateBPCCond(i, { descripcion: e.target.value })}
                                  style={{ background: "transparent", border: "none", outline: "none", fontSize: "10px", color: "var(--text-primary)", width: "100%" }} />
                              </td>
                              <td style={{ padding: "2px 6px" }}>
                                <select value={c.seccionMm2} onChange={e => updateBPCCond(i, { seccionMm2: Number(e.target.value) })}
                                  style={{ background: "transparent", border: "none", outline: "none", fontSize: "10px", color: "var(--text-secondary)", cursor: "pointer" }}>
                                  {SECCIONES.map(s => <option key={s} value={s}>{s} mm²</option>)}
                                </select>
                              </td>
                              <td style={{ padding: "2px 6px" }}>
                                <input type="number" min={1} value={c.cantidad}
                                  onChange={e => updateBPCCond(i, { cantidad: Math.max(1, parseInt(e.target.value) || 1) })}
                                  style={{ background: "transparent", border: "none", outline: "none", fontFamily: MONO, fontSize: "11px", color: "var(--text-primary)", width: "50px", textAlign: "right" }} />
                              </td>
                              <td style={{ padding: "2px 8px" }}>
                                <span style={{ fontFamily: MONO, fontSize: "10px", color: "#2D6BE4" }}>{area.toFixed(1)}</span>
                              </td>
                              <td style={{ padding: "2px 6px", textAlign: "center" }}>
                                <button onClick={() => removeBPCCond(i)}
                                  style={{ color: "var(--text-muted)", background: "none", border: "none", cursor: "pointer" }}
                                  onMouseEnter={e => (e.currentTarget.style.color = "#DC2626")}
                                  onMouseLeave={e => (e.currentTarget.style.color = "var(--text-muted)")}>
                                  <Trash2 size={10} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Resultado BPC */}
                {bpcResult && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { label: "Área conductores",     val: `${bpcResult.areaTotalMm2.toFixed(0)} mm²`,           sub: "Suma secciones transversales", accent: "#2D6BE4" },
                      { label: "Área transversal BPC", val: `${bpcResult.areaTransversalMm2.toFixed(0)} mm²`,     sub: `${bpc.anchoBandejaMm} × ${bpc.altoBandejaMm} mm`, accent: "#7C3AED" },
                      { label: "Ocupación",            val: `${bpcResult.ocupacionPct.toFixed(1)} %`,             sub: "Límite ≤ 40% — RIC N°4 Art. 6.3", accent: bpcResult.cumple ? "#16A34A" : "#DC2626" },
                    ].map((k, i) => (
                      <motion.div key={k.label}
                        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)", borderTop: `2px solid ${k.accent}` }}
                      >
                        <p style={{ fontSize: "8px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-muted)", marginBottom: "2px" }}>{k.label}</p>
                        <p style={{ fontSize: "22px", fontWeight: 900, color: k.accent, fontFamily: MONO, lineHeight: 1, marginBottom: "2px" }}>{k.val}</p>
                        <p style={{ fontSize: "8px", color: "var(--text-muted)" }}>{k.sub}</p>
                      </motion.div>
                    ))}
                  </div>
                )}

                {bpcResult && !bpcResult.cumple && (
                  <div className="rounded-xl border p-4 flex items-start gap-3"
                    style={{ background: "rgba(220,38,38,0.05)", borderColor: "rgba(220,38,38,0.3)" }}>
                    <AlertTriangle size={14} style={{ color: "#DC2626", flexShrink: 0, marginTop: 1 }} />
                    <p style={{ fontSize: "9px", color: "#DC2626" }}>{bpcResult.warnings[0]}</p>
                  </div>
                )}
                {bpcResult && bpcResult.cumple && (
                  <div className="rounded-xl border p-4 flex items-center gap-3"
                    style={{ background: "rgba(22,163,74,0.05)", borderColor: "rgba(22,163,74,0.3)" }}>
                    <CheckCircle2 size={14} style={{ color: "#16A34A", flexShrink: 0 }} />
                    <p style={{ fontSize: "9px", color: "#16A34A", fontWeight: 700 }}>
                      Bandeja conforme — {bpcResult.ocupacionPct.toFixed(1)}% ≤ 40% — RIC N°4 Art. 6.3
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

        </AnimatePresence>

        {/* ══ REFERENCIA NORMATIVA ══════════════════════════════════════════ */}
        <button
          onClick={() => setMemoriaVisible(v => !v)}
          className="w-full flex items-center justify-between rounded-2xl hover:opacity-80 transition-opacity mt-6 mb-4"
          style={{ padding: "14px 20px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", cursor: "pointer" }}
        >
          <span className="flex items-center gap-2"
            style={{ fontSize: "11px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--text-secondary)" }}>
            <Info size={14} style={{ color: "#2D6BE4" }} /> Normativa y Fórmulas de Referencia
          </span>
          {memoriaVisible
            ? <ChevronUp size={16} style={{ color: "var(--text-muted)" }} />
            : <ChevronDown size={16} style={{ color: "var(--text-muted)" }} />
          }
        </button>

        <AnimatePresence>
          {memoriaVisible && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-2xl border p-5 space-y-2 mb-6"
                style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
                  {[
                    { ref: "RIC N°4 Art. 4.2",   txt: "Regla de Oro: Id < In ≤ Iz_corr — corriente diseño, nominal disjuntor, ampacidad corregida." },
                    { ref: "RIC N°3 Art. 5.1.3",  txt: "Caída de tensión: ≤ 3% en alimentador/subalimentador · ≤ 5% total acumulado (alimentador + circuito terminal). Si el alimentador consume el 3%, al terminal le queda máximo 2%." },
                    { ref: "RIC N°4 Art. 4.4.1",  txt: "Factor demanda: P_dem = P_inst ≤1000W + 50% del excedente." },
                    { ref: "RIC N°4 Art. 6.3",    txt: "Ocupación ducto: ≤ 40% para ≥3 conductores · ≤ 53% para 1 conductor." },
                    { ref: "RIC N°4 Tabla 4.1",   txt: "Ampacidad: I = Iz_base × f_temp × f_agrup (H07Z1-K, método B1, T_amb=30°C)." },
                    { ref: "NCh Elec. 4/2003",    txt: "Sección mínima: 1.5 mm² alumbrado · 2.5 mm² enchufes y fuerza." },
                    { ref: "DS 594 MINSAL",        txt: "Niveles iluminación: Oficinas 500 lux · Talleres 300 lux · Pasillos 100 lux · Bodegas 150 lux." },
                    { ref: "Fórmula ΔV",           txt: "ΔV = ρ·L·Id·k / S  donde ρ_Cu = 0.021 Ω·mm²/m · k = 2 monof. / √3 trif." },
                  ].map(({ ref, txt }) => (
                    <div key={ref} className="flex gap-2.5">
                      <span style={{ fontSize: "8px", fontWeight: 900, color: "#2D6BE4", fontFamily: MONO, flexShrink: 0, minWidth: "130px", marginTop: "1px" }}>{ref}</span>
                      <span style={{ fontSize: "9px", color: "var(--text-secondary)" }}>{txt}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
