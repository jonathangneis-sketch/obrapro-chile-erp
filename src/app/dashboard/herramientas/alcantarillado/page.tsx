"use client";

/**
 * ALCANTARILLADO DOMICILIARIO — RIDDA DS MOP N°50 / NCh 2702
 * Terminal Financiero UI — Manning velocity alerts, flash, persistence.
 * PRESERVAR LÓGICA: SewerEngine, UEH_TABLE, Manning, fosa séptica.
 */

import React, { useState, useMemo, useCallback, startTransition } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, AlertTriangle, CheckCircle2,
  FileDown, Activity, ChevronDown, ChevronUp, Settings, Droplets,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { SewerEngine, type CamaraSewer, type SewerTramo } from "@/lib/engines/sewer";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";

// ─── Tipografía ─────────────────────────────────────────────────────────────
const MONO = "'JetBrains Mono', ui-monospace, monospace";

// ─── Tipos ──────────────────────────────────────────────────────────────────
interface ArtefactoSewer {
  id: string;
  tipo: keyof typeof UEH_TABLE;
  cantidad: number;
  uehUnit: number;
  uehTotal: number;
}

// UEH por artefacto — RIDDA Anexo N°5 / NCh 2702
const UEH_TABLE = {
  "Inodoro (WC)":    { ueh: 6 },
  "Ducha":           { ueh: 2 },
  "Lavatorio":       { ueh: 1 },
  "Tina de Baño":    { ueh: 3 },
  "Lavaplatos":      { ueh: 3 },
  "Lavadero":        { ueh: 3 },
  "Bidet":           { ueh: 1 },
  "Urinario":        { ueh: 3 },
  "Lavarropa":       { ueh: 3 },
  "Sumidero Patio":  { ueh: 1 },
} as const;

// Diámetros disponibles colector (mm)
const DIAMS_COLECTOR = [50, 75, 110, 160, 200];

const CLASES_SEWER = [
  "Clase 1: Domiciliaria Unifamiliar",
  "Clase 2: Comercial / Oficinas",
  "Clase 3: Hospital / Industria",
];

let _sewUidCtr = 0;
function uid(): string { return `sew_${++_sewUidCtr}`; }

function crearArtefactoBase(tipo: keyof typeof UEH_TABLE, cantidad = 1): ArtefactoSewer {
  const data = UEH_TABLE[tipo];
  return { id: uid(), tipo, cantidad, uehUnit: data.ueh, uehTotal: data.ueh * cantidad };
}

// ─── Estilos compartidos ─────────────────────────────────────────────────────
const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "var(--text-primary)",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right" as const,
  width: "100%",
};

const darkThead: React.CSSProperties = {
  background: "#0F172A",
};

const darkTh: React.CSSProperties = {
  padding: "8px 10px",
  fontSize: "7.5px",
  fontWeight: 900,
  textTransform: "uppercase" as const,
  letterSpacing: "0.12em",
  color: "var(--text-secondary)",
  whiteSpace: "nowrap" as const,
  textAlign: "left" as const,
};

// ─── Estado persistido ────────────────────────────────────────────────────────
interface AlcantarilladoEstado {
  nombre: string;
  personas: number;
  claseEdif: string;
  cotaInicial: number;
  conFosaSeptica: boolean;
  artefactos: ArtefactoSewer[];
  camaras: CamaraSewer[];
}
const ESTADO_INICIAL_ALCAN: AlcantarilladoEstado = {
  nombre: "Proyecto Alcantarillado",
  personas: 4,
  claseEdif: CLASES_SEWER[0],
  cotaInicial: 98.50,
  conFosaSeptica: false,
  artefactos: [
    crearArtefactoBase("Inodoro (WC)", 2),
    crearArtefactoBase("Ducha", 1),
    crearArtefactoBase("Lavatorio", 2),
    crearArtefactoBase("Lavaplatos", 1),
  ],
  camaras: [
    { id: uid(), nombre: "CI-1", longitudM: 12, pendientePercent: 2, cotaTerreno: 98.50, diametroMm: 110 },
    { id: uid(), nombre: "CI-2", longitudM: 8,  pendientePercent: 2, cotaTerreno: 98.30, diametroMm: 110 },
  ],
};

// ─── Página ──────────────────────────────────────────────────────────────────
export default function AlcantarilladoPage() {
  const { proyectoId } = useProyectoActivo();
  const { requirePro } = useProGate();
  const [memoriaVisible, setMemoriaVisible] = useState(false);

  // Flash IDs: vel_ID → velocidad, crs_ID → cota radier salida, ueh_ID → UEH total
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());

  // ── Persistencia — Firestore via estadoHerramientaService ─────────────────
  const { estado, setEstado } =
    useEstadoHerramienta<AlcantarilladoEstado>(proyectoId, "alcantarillado", ESTADO_INICIAL_ALCAN);
  const { nombre, personas, claseEdif, cotaInicial, conFosaSeptica, artefactos, camaras } = estado;

  const setNombre       = useCallback((v: string)  => setEstado(p => ({ ...p, nombre: v })), [setEstado]);
  const setPersonas     = useCallback((v: number)  => setEstado(p => ({ ...p, personas: v })), [setEstado]);
  const setClaseEdif    = useCallback((v: string)  => setEstado(p => ({ ...p, claseEdif: v })), [setEstado]);
  const setCotaInicial  = useCallback((v: number)  => setEstado(p => ({ ...p, cotaInicial: v })), [setEstado]);
  const setConFosaSeptica = useCallback((v: boolean) => setEstado(p => ({ ...p, conFosaSeptica: v })), [setEstado]);
  const setArtefactos   = useCallback(
    (fn: ArtefactoSewer[] | ((p: ArtefactoSewer[]) => ArtefactoSewer[])) =>
      setEstado(p => ({ ...p, artefactos: typeof fn === "function" ? fn(p.artefactos) : fn })),
    [setEstado]
  );
  const setCamaras      = useCallback(
    (fn: CamaraSewer[] | ((p: CamaraSewer[]) => CamaraSewer[])) =>
      setEstado(p => ({ ...p, camaras: typeof fn === "function" ? fn(p.camaras) : fn })),
    [setEstado]
  );

  const flash = useCallback((id: string) => {
    setFlashIds(prev => new Set(prev).add(id));
    setTimeout(() => setFlashIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    }), 420);
  }, []);

  // ─── Cálculos ─────────────────────────────────────────────────────────────
  const resultados = useMemo(() => {
    const uehTotal = artefactos.reduce((s, a) => s + a.uehTotal, 0);
    const connectedIds = artefactos.map(a => a.tipo === "Inodoro (WC)" ? "wc" : a.tipo.toLowerCase().replace(/\s/g, "_"));

    const camarasResult = SewerEngine.auditChamberChain(
      camaras, cotaInicial, "downstream", uehTotal, claseEdif, connectedIds
    );

    const tramos: SewerTramo[] = camaras.map((c, i) => ({
      id: c.id,
      nudoOrigen: c.nombre,
      nudoDestino: camaras[i + 1]?.nombre ?? "Descarga",
      longitudM: c.longitudM,
      pendientePercent: c.pendientePercent,
      diametroMm: c.diametroMm ?? 110,
      uehAcumuladas: uehTotal,
      cotaTerrenoOrigen: c.cotaTerreno,
      cotaTerrenoDestino: camaras[i + 1]?.cotaTerreno ?? c.cotaTerreno - (c.longitudM * c.pendientePercent / 100),
    }));

    const tramosResult = SewerEngine.auditTramos(tramos);

    const fosaSeptica = conFosaSeptica
      ? SewerEngine.calculateSepticTank(personas, 150)
      : null;

    const totalWarnings = camarasResult.flatMap(r => r.warnings).length
      + tramosResult.flatMap(r => r.warnings).length;

    // Métricas resumen
    const velocidades = tramosResult.map(r => r.velocidadEstimada).filter(v => v > 0);
    const velocidadPromedio = velocidades.length > 0
      ? velocidades.reduce((s, v) => s + v, 0) / velocidades.length
      : 0;
    const dnColector = camaras.length > 0 ? (camaras[0].diametroMm ?? 110) : 110;

    return { uehTotal, camarasResult, tramosResult, fosaSeptica, totalWarnings, velocidadPromedio, dnColector };
  }, [artefactos, camaras, cotaInicial, claseEdif, personas, conFosaSeptica]);

  // ─── Handlers artefactos ──────────────────────────────────────────────────
  const addArtefacto = () => startTransition(() => setArtefactos(prev => [...prev, crearArtefactoBase("Lavatorio")]));
  const removeArtefacto = (id: string) => startTransition(() => setArtefactos(prev => prev.filter(a => a.id !== id)));

  const updateArtefacto = (id: string, patch: Partial<ArtefactoSewer>) => {
    startTransition(() => setArtefactos(prev => prev.map(a => {
      if (a.id !== id) return a;
      const merged = { ...a, ...patch };
      if (patch.tipo) {
        const data = UEH_TABLE[patch.tipo];
        flash(`ueh_${id}`);
        return { ...merged, uehUnit: data.ueh, uehTotal: data.ueh * merged.cantidad };
      }
      if (patch.cantidad !== undefined) {
        flash(`ueh_${id}`);
        return { ...merged, uehTotal: merged.uehUnit * patch.cantidad };
      }
      return merged;
    })));
  };

  // ─── Handlers cámaras ─────────────────────────────────────────────────────
  const addCamara = () => {
    const last = camaras[camaras.length - 1];
    const newCota = last ? last.cotaTerreno - 0.2 : cotaInicial - 0.2;
    startTransition(() => setCamaras(prev => [...prev, {
      id: uid(),
      nombre: `CI-${prev.length + 1}`,
      longitudM: 10,
      pendientePercent: 2,
      cotaTerreno: Number(newCota.toFixed(2)),
      diametroMm: 110,
    }]));
  };

  const removeCamara = (id: string) => startTransition(() => setCamaras(prev => prev.filter(c => c.id !== id)));

  const updateCamara = (id: string, patch: Partial<CamaraSewer>) => {
    if (patch.pendientePercent !== undefined || patch.longitudM !== undefined) {
      flash(`vel_${id}`);
      flash(`crs_${id}`);
    }
    if (patch.diametroMm !== undefined) {
      flash(`vel_${id}`);
    }
    startTransition(() => setCamaras(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c)));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(30, 58, 95); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("MEMORIA CÁLCULO — ALCANTARILLADO", 105, 30, { align: "center" });
    doc.setFontSize(10); doc.setFont("helvetica", "normal");
    doc.text(`Proyecto: ${nombre}`, 105, 42, { align: "center" });
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text("Normativa: RIDDA DS MOP N°50 / DS N°70 / NCh 2702 / Anexo N°5", 105, 50, { align: "center" });
    doc.text(`UEH Total: ${resultados.uehTotal} | Edificación: ${claseEdif}`, 105, 57, { align: "center" });

    autoTable(doc, {
      startY: 68,
      head: [["Artefacto", "Cant.", "UEH Unit.", "UEH Total"]],
      body: artefactos.map(a => [a.tipo, a.cantidad, a.uehUnit, a.uehTotal]),
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [15, 23, 42], textColor: [100, 116, 139] },
    });

    let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130) + 10;
    doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
    doc.text("TABLA DE CÁMARAS Y COTAS", 14, y);

    autoTable(doc, {
      startY: y + 5,
      head: [["Cámara", "L(m)", "Pend.%", "Ø(mm)", "Cota Terreno", "CRE (m)", "CRS (m)", "Altura (mm)", "V (m/s)", "Estado"]],
      body: resultados.camarasResult.map((r, i) => {
        const tr = resultados.tramosResult[i];
        return [
          r.camara.nombre,
          r.camara.longitudM,
          r.camara.pendientePercent,
          r.camara.diametroMm ?? 110,
          r.camara.cotaTerreno.toFixed(3),
          r.cotaRadierEntrada.toFixed(3),
          r.cotaRadierSalida.toFixed(3),
          r.alturaMm,
          tr?.velocidadEstimada.toFixed(2) ?? "—",
          r.isValid ? "✓ OK" : "✗ VER ADV.",
        ];
      }),
      styles: { fontSize: 7.5, textColor: [30, 30, 40] },
      headStyles: { fillColor: [15, 23, 42], textColor: [100, 116, 139] },
    });

    if (resultados.fosaSeptica) {
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200) + 10;
      doc.setFontSize(9); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text("FOSA SÉPTICA", 14, y);
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(200, 200, 200);
      doc.text(`Volumen: ${resultados.fosaSeptica.volumenLiters} L`, 14, y + 8);
      doc.text(`Dimensiones: ${resultados.fosaSeptica.largoM}×${resultados.fosaSeptica.anchoM}×${resultados.fosaSeptica.profundidadUtilM} m`, 14, y + 15);
    }

    doc.save(`Alcantarillado_${nombre.replace(/\s/g, "_")}.pdf`);
  };

  // ─── Helper color flash ───────────────────────────────────────────────────
  const flashColor = (id: string): React.CSSProperties => ({
    color: flashIds.has(id) ? "#16A34A" : undefined,
    transition: "color 350ms ease",
  });

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <div style={{ minHeight: "100vh", background: "#F4F6F9", fontFamily: "'DM Sans', sans-serif" }}>

      {/* ══════════════════════════════════════════════════════════════════════
          TOPBAR STICKY — Terminal Financiero
      ══════════════════════════════════════════════════════════════════════ */}
      <div style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        height: 52,
        background: "var(--bg-surface)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(226,232,240,0.9)",
        display: "flex",
        alignItems: "center",
        paddingLeft: 16,
        paddingRight: 16,
        gap: 12,
      }}>
        {/* Volver */}
        <Link href="/dashboard/herramientas" style={{
          display: "flex", alignItems: "center", gap: 5,
          padding: "5px 10px", borderRadius: 8,
          border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
          fontSize: 9, fontWeight: 900, color: "var(--text-secondary)",
          textDecoration: "none", letterSpacing: "0.12em", textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}>
          <ChevronLeft size={12} /> Volver
        </Link>

        {/* Icono + Título */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: "rgba(45,107,228,0.1)",
            border: "1px solid rgba(45,107,228,0.2)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Droplets size={14} style={{ color: "var(--primary)" }} />
          </div>
          <span style={{ fontSize: 13, fontWeight: 900, color: "var(--text-primary)", whiteSpace: "nowrap" }}>
            Alcantarillado
          </span>
        </div>

        {/* Badge normativa */}
        <div style={{
          padding: "3px 10px", borderRadius: 6,
          background: "rgba(30,58,95,0.07)",
          border: "1px solid rgba(30,58,95,0.15)",
          fontSize: 9, fontWeight: 900, color: "var(--text-primary)",
          letterSpacing: "0.08em", textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}>
          RIDDA DS MOP N°50 · NCh 2702
        </div>

        {/* Clase edificación */}
        <select
          value={claseEdif}
          onChange={e => setClaseEdif(e.target.value)}
          style={{
            fontSize: 10, fontWeight: 700, color: "var(--text-primary)",
            border: "1px solid var(--border-default)", borderRadius: 6,
            padding: "3px 8px", background: "var(--bg-elevated)", outline: "none",
          }}
        >
          {CLASES_SEWER.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        {/* Cota inicial */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <span style={{ fontSize: 9, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
            Cota radier
          </span>
          <input
            type="number" step="0.01" value={cotaInicial}
            onChange={e => setCotaInicial(Number(e.target.value))}
            style={{
              width: 72, fontSize: 11, fontWeight: 700, color: "var(--text-primary)",
              fontFamily: MONO,
              border: "1px solid var(--border-default)", borderRadius: 6,
              padding: "3px 6px", background: "var(--bg-elevated)", outline: "none", textAlign: "right",
            }}
          />
          <span style={{ fontSize: 9, color: "var(--text-muted)" }}>m</span>
        </div>

        <div style={{ flex: 1 }} />

        {/* Estado general */}
        <div style={{
          padding: "4px 10px", borderRadius: 6,
          background: resultados.totalWarnings === 0 ? "rgba(22,163,74,0.1)" : "rgba(220,38,38,0.08)",
          border: `1px solid ${resultados.totalWarnings === 0 ? "rgba(22,163,74,0.3)" : "rgba(220,38,38,0.25)"}`,
          fontSize: 9, fontWeight: 900,
          color: resultados.totalWarnings === 0 ? "#16A34A" : "#DC2626",
          letterSpacing: "0.08em", whiteSpace: "nowrap",
        }}>
          {resultados.totalWarnings === 0 ? "✓ CUMPLE RIDDA" : `⚠ ${resultados.totalWarnings} ADVERT.`}
        </div>

        {/* Export PDF */}
        <button
          onClick={() => requirePro(exportarPDF, "pdfExport")}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            padding: "6px 14px", borderRadius: 8,
            background: "linear-gradient(135deg, #2D6BE4, #1E3A5F)",
            color: "#fff", fontSize: 9, fontWeight: 900,
            letterSpacing: "0.1em", textTransform: "uppercase",
            border: "none", cursor: "pointer", whiteSpace: "nowrap",
          }}
        >
          <FileDown size={12} /> PDF
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          CONTENIDO
      ══════════════════════════════════════════════════════════════════════ */}
      <div style={{ padding: "20px 20px 160px" }}>

        {/* Parámetros generales */}
        <div style={{
          background: "var(--bg-surface)",
          border: "1px solid rgba(226,232,240,0.8)",
          borderRadius: 12,
          padding: "16px 20px",
          marginBottom: 12,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <Settings size={12} style={{ color: "var(--text-muted)" }} />
            <span style={{ fontSize: 9, fontWeight: 900, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.14em" }}>
              Parámetros del Proyecto
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
            <div>
              <div style={{ fontSize: 8, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 4 }}>Nombre</div>
              <input
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                style={{
                  width: "100%", fontSize: 12, fontWeight: 700, color: "var(--text-primary)",
                  border: "none", borderBottom: "1px solid var(--border-default)",
                  background: "transparent", outline: "none", padding: "2px 0",
                }}
              />
            </div>
            <div>
              <div style={{ fontSize: 8, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 4 }}>Personas (fosa)</div>
              <input
                type="number" min={1} value={personas}
                onChange={e => setPersonas(Number(e.target.value))}
                style={{
                  width: "100%", fontSize: 12, fontWeight: 700, color: "var(--text-primary)",
                  fontFamily: MONO,
                  border: "none", borderBottom: "1px solid var(--border-default)",
                  background: "transparent", outline: "none", padding: "2px 0",
                }}
              />
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <button
              onClick={() => setConFosaSeptica(!conFosaSeptica)}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "6px 14px", borderRadius: 8,
                border: `1px solid ${conFosaSeptica ? "rgba(217,119,6,0.4)" : "#E2E8F0"}`,
                background: conFosaSeptica ? "rgba(217,119,6,0.08)" : "#F8FAFC",
                color: conFosaSeptica ? "#D97706" : "#94A3B8",
                fontSize: 9, fontWeight: 900,
                textTransform: "uppercase", letterSpacing: "0.1em",
                cursor: "pointer",
              }}
            >
              {conFosaSeptica ? <CheckCircle2 size={11} /> : <Plus size={11} />}
              {conFosaSeptica ? "Con Fosa Séptica" : "Sin Red Pública (Fosa)"}
            </button>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            TABLA ARTEFACTOS UEH
        ══════════════════════════════════════════════════════════════════ */}
        <div style={{
          background: "var(--bg-surface)",
          border: "1px solid rgba(226,232,240,0.8)",
          borderRadius: 12,
          overflow: "hidden",
          marginBottom: 12,
        }}>
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "12px 16px",
            borderBottom: "1px solid var(--border-subtle)",
          }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                Artefactos — UEH
              </div>
              <div style={{ fontSize: 8, color: "var(--text-muted)", marginTop: 2 }}>
                RIDDA Anexo N°5 / NCh 2702 · WC=6 · Ducha=2 · Lavatorio=1
              </div>
            </div>
            <button
              onClick={addArtefacto}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "6px 12px", borderRadius: 8,
                background: "#2D6BE4", color: "#fff",
                fontSize: 9, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase",
                border: "none", cursor: "pointer",
              }}
            >
              <Plus size={11} /> Agregar
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={darkThead}>
                  {["Artefacto", "Cantidad", "UEH Unit.", "UEH Total", ""].map(h => (
                    <th key={h} style={darkTh}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {artefactos.map((a, idx) => (
                  <tr
                    key={a.id}
                    style={{
                      background: idx % 2 === 0 ? "#FAFBFC" : "#FFFFFF",
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    <td style={{ padding: "6px 10px" }}>
                      <select
                        value={a.tipo}
                        onChange={e => updateArtefacto(a.id, { tipo: e.target.value as keyof typeof UEH_TABLE })}
                        style={{
                          fontSize: 10, fontWeight: 600, color: "var(--text-primary)",
                          border: "none", borderBottom: "1px solid transparent",
                          background: "transparent", outline: "none", cursor: "pointer",
                        }}
                      >
                        {Object.keys(UEH_TABLE).map(k => <option key={k} value={k}>{k}</option>)}
                      </select>
                    </td>
                    <td style={{ padding: "6px 10px" }}>
                      <input
                        type="number" min={1} value={a.cantidad}
                        onChange={e => updateArtefacto(a.id, { cantidad: Number(e.target.value) })}
                        style={{ ...cellInput, width: 48 }}
                        onFocus={e => (e.target.style.borderBottom = "1px solid #2D6BE4")}
                        onBlur={e => (e.target.style.borderBottom = "1px solid transparent")}
                      />
                    </td>
                    <td style={{ padding: "6px 10px", fontFamily: MONO, fontSize: 11, color: "#16A34A", fontWeight: 700 }}>
                      {a.uehUnit}
                    </td>
                    <td style={{ padding: "6px 10px", fontFamily: MONO, fontSize: 12, fontWeight: 900, ...flashColor(`ueh_${a.id}`) }}>
                      {a.uehTotal}
                    </td>
                    <td style={{ padding: "6px 10px" }}>
                      <button onClick={() => removeArtefacto(a.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#CBD5E1" }}>
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
                {/* Totales */}
                <tr style={{ background: "var(--bg-elevated)", borderTop: "2px solid #E2E8F0" }}>
                  <td style={{ padding: "8px 10px", fontSize: 9, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                    TOTALES
                  </td>
                  <td style={{ padding: "8px 10px", fontFamily: MONO, fontSize: 11, fontWeight: 700, color: "var(--text-primary)" }}>
                    {artefactos.reduce((s, a) => s + a.cantidad, 0)}
                  </td>
                  <td style={{ padding: "8px 10px", color: "var(--text-muted)" }}>—</td>
                  <td style={{ padding: "8px 10px", fontFamily: MONO, fontSize: 14, fontWeight: 900, color: "var(--text-primary)" }}>
                    {resultados.uehTotal}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            TABLA CÁMARAS — Manning velocity alerts
        ══════════════════════════════════════════════════════════════════ */}
        <div style={{
          background: "var(--bg-surface)",
          border: "1px solid rgba(226,232,240,0.8)",
          borderRadius: 12,
          overflow: "hidden",
          marginBottom: 12,
        }}>
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "12px 16px",
            borderBottom: "1px solid var(--border-subtle)",
          }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                Cámaras de Inspección y Cotas Radier
              </div>
              <div style={{ fontSize: 8, color: "var(--text-muted)", marginTop: 2 }}>
                Manning: V=(1/n)×R²⁄³×S½ · n=0.009 PVC · Rango válido 0.6–5.0 m/s
              </div>
            </div>
            <button
              onClick={addCamara}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "6px 12px", borderRadius: 8,
                background: "#2D6BE4", color: "#fff",
                fontSize: 9, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase",
                border: "none", cursor: "pointer",
              }}
            >
              <Plus size={11} /> Agregar CI
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={darkThead}>
                  {[
                    "CI", "L Tramo (m)", "Pend. (%)", "Diám. (mm)",
                    "Cota Terreno", "CRE (m)", "CRS (m)",
                    "Alt. CI (mm)", "V Manning (m/s)", "Estado", "",
                  ].map(h => (
                    <th key={h} style={darkTh}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resultados.camarasResult.map((r, i) => {
                  const tramoR = resultados.tramosResult[i];
                  const vel = tramoR?.velocidadEstimada ?? 0;

                  // Manning velocity row coloring — RIDDA rango 0.6–5.0 m/s
                  let rowBg = i % 2 === 0 ? "#FAFBFC" : "#FFFFFF";
                  if (vel > 0 && vel < 0.6)  rowBg = "#FFFBEB"; // amber — sedimentación
                  if (vel > 5.0)              rowBg = "#FFF8F8"; // red — erosión PVC

                  const velColor = vel < 0.6 && vel > 0
                    ? "#D97706"
                    : vel > 5.0
                    ? "#DC2626"
                    : vel >= 0.6
                    ? "#16A34A"
                    : "#94A3B8";

                  return (
                    <tr
                      key={r.camara.id}
                      style={{ background: rowBg, borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      {/* CI nombre */}
                      <td style={{ padding: "6px 10px", fontFamily: MONO, fontSize: 11, fontWeight: 900, color: "var(--text-primary)" }}>
                        {r.camara.nombre}
                      </td>

                      {/* Longitud */}
                      <td style={{ padding: "6px 10px" }}>
                        <input
                          type="number" min={1} step={0.5} value={r.camara.longitudM}
                          onChange={e => updateCamara(r.camara.id, { longitudM: Number(e.target.value) })}
                          style={{ ...cellInput, width: 54 }}
                          onFocus={e => (e.target.style.borderBottom = "1px solid #2D6BE4")}
                          onBlur={e => (e.target.style.borderBottom = "1px solid transparent")}
                        />
                      </td>

                      {/* Pendiente */}
                      <td style={{ padding: "6px 10px" }}>
                        <input
                          type="number" min={1} max={15} step={0.5} value={r.camara.pendientePercent}
                          onChange={e => updateCamara(r.camara.id, { pendientePercent: Number(e.target.value) })}
                          style={{ ...cellInput, width: 44 }}
                          onFocus={e => (e.target.style.borderBottom = "1px solid #2D6BE4")}
                          onBlur={e => (e.target.style.borderBottom = "1px solid transparent")}
                        />
                      </td>

                      {/* Diámetro */}
                      <td style={{ padding: "6px 10px" }}>
                        <select
                          value={r.camara.diametroMm ?? 110}
                          onChange={e => updateCamara(r.camara.id, { diametroMm: Number(e.target.value) })}
                          style={{
                            fontSize: 10, fontWeight: 600, color: "var(--text-primary)", fontFamily: MONO,
                            border: "none", borderBottom: "1px solid transparent",
                            background: "transparent", outline: "none", cursor: "pointer",
                          }}
                        >
                          {DIAMS_COLECTOR.map(d => <option key={d} value={d}>{d} mm</option>)}
                        </select>
                      </td>

                      {/* Cota terreno */}
                      <td style={{ padding: "6px 10px" }}>
                        <input
                          type="number" step={0.01} value={r.camara.cotaTerreno}
                          onChange={e => updateCamara(r.camara.id, { cotaTerreno: Number(e.target.value) })}
                          style={{ ...cellInput, width: 64 }}
                          onFocus={e => (e.target.style.borderBottom = "1px solid #2D6BE4")}
                          onBlur={e => (e.target.style.borderBottom = "1px solid transparent")}
                        />
                      </td>

                      {/* CRE */}
                      <td style={{ padding: "6px 10px", fontFamily: MONO, fontSize: 11, color: "#0EA5E9", fontWeight: 700 }}>
                        {r.cotaRadierEntrada.toFixed(3)}
                      </td>

                      {/* CRS — flashes on pendiente/longitud change */}
                      <td style={{ padding: "6px 10px", fontFamily: MONO, fontSize: 11, fontWeight: 700, ...flashColor(`crs_${r.camara.id}`) }}>
                        {r.cotaRadierSalida.toFixed(3)}
                      </td>

                      {/* Altura CI */}
                      <td style={{
                        padding: "6px 10px", fontFamily: MONO, fontSize: 11, fontWeight: 700,
                        color: r.alturaMm < 600 ? "#DC2626" : "#475569",
                      }}>
                        {r.alturaMm}
                      </td>

                      {/* V Manning — flashes on pendiente/DN change + color coding */}
                      <td style={{ padding: "6px 10px" }}>
                        <span style={{
                          fontFamily: MONO, fontSize: 12, fontWeight: 900,
                          color: flashIds.has(`vel_${r.camara.id}`) ? "#16A34A" : velColor,
                          transition: "color 350ms ease",
                          display: "flex", alignItems: "center", gap: 4,
                        }}>
                          {tramoR?.velocidadEstimada.toFixed(2) ?? "—"}
                          {vel > 0 && vel < 0.6 && (
                            <span title="V < 0.6 m/s — sedimentación"><AlertTriangle size={9} style={{ color: "#D97706" }} /></span>
                          )}
                          {vel > 5.0 && (
                            <span title="V > 5.0 m/s — erosión PVC"><AlertTriangle size={9} style={{ color: "#DC2626" }} /></span>
                          )}
                        </span>
                      </td>

                      {/* Estado */}
                      <td style={{ padding: "6px 10px" }}>
                        {r.isValid && (!tramoR || tramoR.isValid) ? (
                          <span style={{
                            display: "inline-block", padding: "2px 8px", borderRadius: 20,
                            background: "rgba(22,163,74,0.1)", border: "1px solid rgba(22,163,74,0.3)",
                            fontSize: 8, fontWeight: 900, color: "#16A34A",
                          }}>✓ OK</span>
                        ) : (
                          <span style={{
                            display: "inline-block", padding: "2px 8px", borderRadius: 20,
                            background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)",
                            fontSize: 8, fontWeight: 900, color: "#DC2626",
                          }}>✗ VER</span>
                        )}
                      </td>

                      {/* Delete */}
                      <td style={{ padding: "6px 10px" }}>
                        <button onClick={() => removeCamara(r.camara.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#CBD5E1" }}>
                          <Trash2 size={11} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Leyenda velocidades */}
          <div style={{ padding: "10px 16px", borderTop: "1px solid #F1F5F9", display: "flex", gap: 16, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <div style={{ width: 12, height: 12, borderRadius: 2, background: "#FFFBEB", border: "1px solid #D97706" }} />
              <span style={{ fontSize: 8, color: "#D97706", fontWeight: 700 }}>V &lt; 0.6 m/s — sedimentación</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <div style={{ width: 12, height: 12, borderRadius: 2, background: "#FFF8F8", border: "1px solid #DC2626" }} />
              <span style={{ fontSize: 8, color: "#DC2626", fontWeight: 700 }}>V &gt; 5.0 m/s — erosión PVC</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <div style={{ width: 12, height: 12, borderRadius: 2, background: "#F0FDF4", border: "1px solid #16A34A" }} />
              <span style={{ fontSize: 8, color: "#16A34A", fontWeight: 700 }}>0.6–5.0 m/s — RIDDA conforme</span>
            </div>
          </div>

          {/* Advertencias normativas */}
          {resultados.totalWarnings > 0 && (
            <div style={{
              padding: "12px 16px",
              borderTop: "1px solid rgba(220,38,38,0.2)",
              background: "rgba(220,38,38,0.04)",
            }}>
              <div style={{ fontSize: 8, fontWeight: 900, color: "#DC2626", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
                Advertencias Normativas
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {resultados.camarasResult.flatMap(r =>
                  r.warnings.map((w, wi) => (
                    <div key={`${r.camara.id}-${wi}`} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 9, color: "#DC2626" }}>
                      <AlertTriangle size={9} style={{ flexShrink: 0 }} />
                      {r.camara.nombre}: {w}
                    </div>
                  ))
                )}
                {resultados.tramosResult.flatMap(r =>
                  r.warnings.map((w, wi) => (
                    <div key={`${r.tramo.id}-${wi}`} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 9, color: "#D97706" }}>
                      <AlertTriangle size={9} style={{ flexShrink: 0 }} />
                      Tramo {r.tramo.nudoOrigen}→{r.tramo.nudoDestino}: {w}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Fosa Séptica */}
        {resultados.fosaSeptica && (
          <div style={{
            background: "rgba(255,251,235,0.95)",
            border: "1px solid rgba(217,119,6,0.3)",
            borderRadius: 12,
            padding: "16px 20px",
            marginBottom: 12,
          }}>
            <div style={{ fontSize: 9, fontWeight: 900, color: "#D97706", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 12 }}>
              Fosa Séptica — Sin Red Pública · DS MOP N°70
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 16 }}>
              {[
                { label: "Volumen Total", value: `${resultados.fosaSeptica.volumenLiters} L`,          sub: `${personas} pers × 150 L/día` },
                { label: "Largo",         value: `${resultados.fosaSeptica.largoM} m`,                 sub: "L = 2 × Ancho" },
                { label: "Ancho",         value: `${resultados.fosaSeptica.anchoM} m`,                 sub: "RIDDA DS N°70" },
                { label: "Prof. Útil",    value: `${resultados.fosaSeptica.profundidadUtilM} m`,       sub: "mín. 1.50 m" },
              ].map(item => (
                <div key={item.label}>
                  <div style={{ fontSize: 8, fontWeight: 700, color: "#92400E", textTransform: "uppercase", marginBottom: 4 }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: "#D97706", fontFamily: MONO }}>
                    {item.value}
                  </div>
                  <div style={{ fontSize: 8, color: "#A16207", marginTop: 2 }}>{item.sub}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Memoria de cálculo (acordeón) */}
        <button
          onClick={() => setMemoriaVisible(v => !v)}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "12px 16px",
            background: "var(--bg-surface)",
            border: "1px solid rgba(226,232,240,0.8)",
            borderRadius: 12,
            cursor: "pointer",
            marginBottom: 8,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 9, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.12em" }}>
            <Activity size={13} style={{ color: "var(--primary)" }} />
            Memoria de Cálculo — Paso a Paso
          </span>
          {memoriaVisible ? <ChevronUp size={14} style={{ color: "var(--text-muted)" }} /> : <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />}
        </button>

        <AnimatePresence>
          {memoriaVisible && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              style={{ overflow: "hidden" }}
            >
              <div style={{
                background: "var(--bg-surface)",
                border: "1px solid rgba(226,232,240,0.8)",
                borderRadius: 12,
                padding: "20px",
                fontFamily: MONO,
                fontSize: 11,
                marginBottom: 8,
              }}>
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 900, color: "var(--primary)", textTransform: "uppercase", marginBottom: 6 }}>
                    ══ PASO 1 — Unidades Equivalentes de Descarga (UEH) ══
                  </div>
                  <div style={{ color: "var(--text-muted)", marginBottom: 4 }}>Ref: RIDDA Anexo N°5 / NCh 2702 Art. 5 — UEH por artefacto</div>
                  <div style={{ color: "var(--text-secondary)" }}>
                    UEH total = {resultados.uehTotal} | Factor clase = ×{SewerEngine.getSewerClassFactor(claseEdif).toFixed(2)}
                  </div>
                  <div style={{ color: "#16A34A", fontWeight: 900 }}>
                    UEH mayorado = {resultados.uehTotal} × {SewerEngine.getSewerClassFactor(claseEdif).toFixed(2)} = {(resultados.uehTotal * SewerEngine.getSewerClassFactor(claseEdif)).toFixed(1)}
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 900, color: "#0EA5E9", textTransform: "uppercase", marginBottom: 6 }}>
                    ══ PASO 2 — Cálculo Topográfico de Cotas ══
                  </div>
                  <div style={{ color: "var(--text-muted)", marginBottom: 4 }}>
                    Algoritmo secuencial downstream: CRE → Salto 2cm → CRS → Caída = L × (pend/100) → CRE siguiente
                  </div>
                  {resultados.camarasResult.map(r => (
                    <div key={r.camara.id} style={{ color: "var(--text-secondary)", marginBottom: 2 }}>
                      {r.camara.nombre}: CRE={r.cotaRadierEntrada.toFixed(3)} | CRS={r.cotaRadierSalida.toFixed(3)} | H={r.alturaMm}mm
                    </div>
                  ))}
                </div>

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 10, fontWeight: 900, color: "#D97706", textTransform: "uppercase", marginBottom: 6 }}>
                    ══ PASO 3 — Velocidad Manning (colector PVC) ══
                  </div>
                  <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>
                    V = (1/n) × R^(2/3) × S^(1/2) | n=0.009 (PVC) | R = D/4 (tubería llena)
                  </div>
                  {resultados.tramosResult.map(r => {
                    const vel = r.velocidadEstimada;
                    const vc = vel < 0.6 && vel > 0 ? "#D97706" : vel > 5.0 ? "#DC2626" : r.isValid ? "#16A34A" : "#94A3B8";
                    return (
                      <div key={r.tramo.id} style={{ color: vc, marginBottom: 2 }}>
                        Tramo {r.tramo.nudoOrigen}→{r.tramo.nudoDestino}: Ø{r.tramo.diametroMm}mm S={r.tramo.pendientePercent}% → V={r.velocidadEstimada.toFixed(2)} m/s {r.isValid ? "✓" : "⚠"}
                      </div>
                    );
                  })}
                </div>

                <div style={{
                  borderTop: "1px solid var(--border-default)",
                  paddingTop: 10,
                  fontSize: 8, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em",
                }}>
                  Normativa: RIDDA DS MOP N°50 / DS N°70 / NCh 2702 / NCh 2485 Anexo N°5 —
                  Velocidades 0.6–5.0 m/s · Pendiente mín. 1% · Altura CI mín. 600mm
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          BOTTOM-LINE AUTORITARIO — Terminal Financiero
      ══════════════════════════════════════════════════════════════════════ */}
      <div style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 40,
        background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
        padding: "14px 24px",
        display: "flex",
        alignItems: "center",
        gap: 24,
        flexWrap: "wrap",
      }}>
        {/* UEH Total */}
        <div>
          <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>
            UEH Total
          </div>
          <div style={{ fontFamily: MONO, fontSize: "clamp(20px,2.5vw,28px)", fontWeight: 900, color: "#F8FAFC", lineHeight: 1 }}>
            {resultados.uehTotal}
          </div>
          <div style={{ fontSize: 8, color: "var(--text-secondary)", marginTop: 2 }}>Unid. Equiv. Descarga</div>
        </div>

        <div style={{ width: 1, height: 40, background: "rgba(255,255,255,0.1)" }} />

        {/* DN Colector */}
        <div>
          <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>
            DN Colector
          </div>
          <div style={{ fontFamily: MONO, fontSize: "clamp(20px,2.5vw,28px)", fontWeight: 900, color: "var(--primary)", lineHeight: 1 }}>
            {resultados.dnColector} mm
          </div>
          <div style={{ fontSize: 8, color: "var(--text-secondary)", marginTop: 2 }}>Diámetro nominal PVC</div>
        </div>

        <div style={{ width: 1, height: 40, background: "rgba(255,255,255,0.1)" }} />

        {/* Velocidad promedio Manning */}
        <div>
          <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>
            V Prom. Manning
          </div>
          <div style={{
            fontFamily: MONO,
            fontSize: "clamp(20px,2.5vw,28px)",
            fontWeight: 900,
            lineHeight: 1,
            color: resultados.velocidadPromedio < 0.6 && resultados.velocidadPromedio > 0
              ? "#D97706"
              : resultados.velocidadPromedio > 5.0
              ? "#DC2626"
              : "#16A34A",
          }}>
            {resultados.velocidadPromedio.toFixed(2)} m/s
          </div>
          <div style={{ fontSize: 8, color: "var(--text-secondary)", marginTop: 2 }}>
            {resultados.velocidadPromedio >= 0.6 && resultados.velocidadPromedio <= 5.0
              ? "✓ Rango RIDDA 0.6–5.0"
              : resultados.velocidadPromedio < 0.6 && resultados.velocidadPromedio > 0
              ? "⚠ V < 0.6 — sedimentación"
              : "⚠ V > 5.0 — erosión PVC"}
          </div>
        </div>

        <div style={{ width: 1, height: 40, background: "rgba(255,255,255,0.1)" }} />

        {/* Cámaras */}
        <div>
          <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>
            Cámaras CI
          </div>
          <div style={{ fontFamily: MONO, fontSize: "clamp(20px,2.5vw,28px)", fontWeight: 900, color: "#F8FAFC", lineHeight: 1 }}>
            {camaras.length}
          </div>
          <div style={{ fontSize: 8, color: "var(--text-secondary)", marginTop: 2 }}>Cámaras de inspección</div>
        </div>

        <div style={{ width: 1, height: 40, background: "rgba(255,255,255,0.1)" }} />

        {/* Fosa séptica / Descarga */}
        {resultados.fosaSeptica ? (
          <div>
            <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>
              Fosa Séptica
            </div>
            <div style={{ fontFamily: MONO, fontSize: "clamp(20px,2.5vw,28px)", fontWeight: 900, color: "#D97706", lineHeight: 1 }}>
              {resultados.fosaSeptica.volumenLiters} L
            </div>
            <div style={{ fontSize: 8, color: "var(--text-secondary)", marginTop: 2 }}>
              {resultados.fosaSeptica.largoM}×{resultados.fosaSeptica.anchoM}×{resultados.fosaSeptica.profundidadUtilM} m
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.16em", marginBottom: 2 }}>
              Descarga
            </div>
            <div style={{ fontSize: 13, fontWeight: 900, color: "#0EA5E9" }}>Red Pública</div>
            <div style={{ fontSize: 8, color: "var(--text-secondary)" }}>Sin fosa séptica</div>
          </div>
        )}

        <div style={{ flex: 1 }} />

        {/* Estado final */}
        <div style={{
          padding: "8px 20px",
          borderRadius: 10,
          border: `1px solid ${resultados.totalWarnings === 0 ? "rgba(22,163,74,0.4)" : "rgba(220,38,38,0.4)"}`,
          background: resultados.totalWarnings === 0 ? "rgba(22,163,74,0.15)" : "rgba(220,38,38,0.12)",
          textAlign: "center",
        }}>
          <div style={{ fontSize: 7.5, fontWeight: 900, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 4 }}>
            Estado RIDDA
          </div>
          <div style={{
            fontSize: 13, fontWeight: 900,
            color: resultados.totalWarnings === 0 ? "#16A34A" : "#DC2626",
          }}>
            {resultados.totalWarnings === 0 ? "✓ CUMPLE" : `✗ ${resultados.totalWarnings} ADVERT.`}
          </div>
          <div style={{ fontSize: 8, color: "var(--text-secondary)", marginTop: 2 }}>DS MOP N°50 · NCh 2702</div>
        </div>
      </div>
    </div>
  );
}
