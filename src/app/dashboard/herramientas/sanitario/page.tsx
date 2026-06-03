"use client";
import React, { useState, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { Droplets, Plus, Trash2, Download, Eye, Info, CheckCircle2, AlertTriangle, FileText } from "lucide-react";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";

// ── NCh 2485 — Agua Potable, RIDDA ──────────────────────────────────────────
// Unidades de Equivalencia Hidráulica (UEH) por artefacto
const ARTEFACTOS_DEF = [
  { tipo: "Lavamanos", ueh: 1.0, qiL: 0.10 },
  { tipo: "Ducha", ueh: 2.0, qiL: 0.15 },
  { tipo: "Tina", ueh: 3.0, qiL: 0.20 },
  { tipo: "Inodoro cisterna", ueh: 3.0, qiL: 0.10 },
  { tipo: "Inodoro fluxor", ueh: 6.0, qiL: 1.00 },
  { tipo: "Lavaplatos simple", ueh: 2.0, qiL: 0.15 },
  { tipo: "Lavaplatos doble", ueh: 3.0, qiL: 0.20 },
  { tipo: "Lavadora", ueh: 3.0, qiL: 0.20 },
  { tipo: "Lavarropa", ueh: 2.0, qiL: 0.15 },
  { tipo: "Urinario", ueh: 2.0, qiL: 0.15 },
];
const DIAMETROS = [13, 19, 25, 32, 40, 50, 63, 75, 100]; // mm
const VEL_MAX = 2.0; // m/s (NCh 2485 Art. 5.1.1)
const PRES_MIN = 7.0; // mca residual mínima (RIDDA)

// Curva de Hunter simplificada (NCh 2485 Tabla 4)
function hunterQmp(ueh: number): number {
  if (ueh <= 0) return 0;
  if (ueh <= 1) return 0.06;
  if (ueh <= 2) return 0.10;
  if (ueh <= 4) return 0.15;
  if (ueh <= 6) return 0.20;
  if (ueh <= 10) return 0.25;
  if (ueh <= 15) return 0.32;
  if (ueh <= 20) return 0.38;
  if (ueh <= 30) return 0.48;
  if (ueh <= 40) return 0.56;
  if (ueh <= 60) return 0.70;
  if (ueh <= 80) return 0.82;
  if (ueh <= 100) return 0.95;
  return 0.95 + (ueh - 100) * 0.005;
}

// Hazen-Williams: V = 0.8492 * C * R^0.63 * S^0.54
// Para tubería circular: Q (l/s) = 0.2785 * C * D^2.63 * S^0.54 (D en m)
function calcVelocidad(qLs: number, dMm: number): number {
  const dM = dMm / 1000;
  const area = Math.PI * dM * dM / 4;
  return (qLs / 1000) / area; // m/s
}

interface Artefacto { id: string; tipo: string; ueh: number; qiL: number; cantidad: number; }

let nextId = 1;
const gid = () => `s${nextId++}`;

export default function SanitarioPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [artefactos, setArtefactos] = useState<Artefacto[]>([
    { id: gid(), tipo: "Lavamanos", ueh: 1.0, qiL: 0.10, cantidad: 3 },
    { id: gid(), tipo: "Ducha", ueh: 2.0, qiL: 0.15, cantidad: 2 },
    { id: gid(), tipo: "Inodoro cisterna", ueh: 3.0, qiL: 0.10, cantidad: 2 },
    { id: gid(), tipo: "Lavaplatos simple", ueh: 2.0, qiL: 0.15, cantidad: 1 },
    { id: gid(), tipo: "Lavadora", ueh: 3.0, qiL: 0.20, cantidad: 1 },
  ]);
  const [presionEntrada, setPresionEntrada] = useState(20); // mca

  const totales = useMemo(() => {
    const totalUEH = artefactos.reduce((s, a) => s + a.ueh * a.cantidad, 0);
    const totalQi = artefactos.reduce((s, a) => s + a.qiL * a.cantidad, 0);
    const qmp = hunterQmp(totalUEH); // l/s
    return { totalUEH, totalQi, qmp };
  }, [artefactos]);

  // Selección de diámetro de arranque
  const dArranque = DIAMETROS.find(d => calcVelocidad(totales.qmp, d) <= VEL_MAX) ?? 25;
  const velArranque = calcVelocidad(totales.qmp, dArranque);
  const cumplePresion = presionEntrada >= PRES_MIN;

  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX(
      {
        proyecto: {
          nombre: "Proyecto",
          ubicacion: "Sin especificar",
          propietario: "Propietario",
          proyectista: "Profesional Responsable",
          fecha,
          revision: "0",
          destinoEdificacion: "Edificación",
        },
        especialidad: "sanitario",
        normativaAplicable: ["NCh 2485:2006", "RIDDA — DS N°50"],
        descripcionProyecto:
          `Cálculo hidráulico de instalación de agua potable interior por Método Hunter (UEH). ` +
          `Total artefactos: ${artefactos.length}. UEH totales: ${totales.totalUEH.toFixed(1)}. ` +
          `Caudal simultáneo Hunter: ${totales.qmp.toFixed(3)} l/s. Diámetro arranque: DN ${dArranque} mm.`,
        parametrosDiseno: {
          "Método de cálculo": "Hunter (NCh 2485 Tabla 4)",
          "Velocidad máxima": `${VEL_MAX} m/s`,
          "Presión mínima (RIDDA)": `${PRES_MIN} mca`,
          "Presión de entrada": `${presionEntrada} mca`,
        },
        resultadosCalculo: [
          {
            descripcion: "UEH Totales",
            valor: totales.totalUEH.toFixed(1),
            unidad: "UEH",
            limiteNormativo: "—",
            normativa: "NCh 2485 Tabla 4",
            cumple: true,
          },
          {
            descripcion: "Caudal Simultáneo Hunter (Qmp)",
            valor: totales.qmp.toFixed(3),
            unidad: "l/s",
            limiteNormativo: "—",
            normativa: "NCh 2485 Art. 4.2",
            cumple: true,
          },
          {
            descripcion: `Diámetro arranque mínimo — DN ${dArranque}`,
            valor: `${velArranque.toFixed(3)} m/s`,
            unidad: "m/s",
            limiteNormativo: `≤ ${VEL_MAX} m/s`,
            normativa: "NCh 2485 Art. 5.1.1",
            cumple: velArranque <= VEL_MAX,
          },
          {
            descripcion: "Presión residual en red",
            valor: presionEntrada,
            unidad: "mca",
            limiteNormativo: `≥ ${PRES_MIN} mca`,
            normativa: "RIDDA Art. 3.3",
            cumple: cumplePresion,
          },
          ...artefactos.map(a => ({
            descripcion: `${a.tipo} × ${a.cantidad}`,
            valor: (a.ueh * a.cantidad).toFixed(1),
            unidad: "UEH",
            limiteNormativo: "—",
            normativa: "NCh 2485 Tabla 4",
            cumple: true,
          })),
        ],
        conclusiones: cumplePresion
          ? `La instalación cumple los requisitos normativos. Caudal de diseño: ${totales.qmp.toFixed(3)} l/s. Diámetro de arranque recomendado: DN ${dArranque} mm con velocidad de ${velArranque.toFixed(2)} m/s. Presión de entrada suficiente (${presionEntrada} mca ≥ ${PRES_MIN} mca RIDDA).`
          : `OBSERVACIÓN: La presión de entrada (${presionEntrada} mca) es insuficiente según RIDDA (mín. ${PRES_MIN} mca). Se recomienda verificar la presión de la red pública o instalar grupo de presión.`,
      },
      `MemoriaCalculo_Sanitario_${fecha.replace(/\//g, "-")}`
    );
  }, [artefactos, totales, dArranque, velArranque, presionEntrada, cumplePresion]);

  const addArtefacto = (tipo: string) => {
    const def = ARTEFACTOS_DEF.find(a => a.tipo === tipo) ?? ARTEFACTOS_DEF[0];
    setArtefactos(prev => [...prev, { id: gid(), ...def, cantidad: 1 }]);
  };

  const kpis = [
    {
      label: "Total UEH",
      value: totales.totalUEH.toFixed(0),
      sub: "Unidades equiv. hidráulicas",
      ok: true,
    },
    {
      label: "Q Simultáneo Hunter",
      value: `${totales.qmp.toFixed(3)} l/s`,
      sub: `Qi máx: ${totales.totalQi.toFixed(2)} l/s`,
      ok: true,
    },
    {
      label: "Arranque DN",
      value: `DN ${dArranque} mm`,
      sub: `V = ${velArranque.toFixed(2)} m/s ≤ ${VEL_MAX} m/s`,
      ok: true,
    },
    {
      label: "Presión Entrada",
      value: `${presionEntrada} mca`,
      sub: cumplePresion ? "Cumple RIDDA ≥7 mca" : "¡Insuficiente! Mín. 7 mca",
      ok: cumplePresion,
    },
  ];

  return (
    <div className="space-y-6 pb-20">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div
        className="relative rounded-2xl border overflow-hidden"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        {/* Background gradient decoration */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, transparent 50%, rgba(20,184,166,0.04) 100%)",
          }}
        />
        {/* Decorative circles */}
        <div
          className="absolute -top-12 -right-12 w-48 h-48 rounded-full opacity-10 pointer-events-none"
          style={{ background: "radial-gradient(circle, #06b6d4 0%, transparent 70%)" }}
        />
        <div
          className="absolute bottom-0 left-1/3 w-32 h-32 rounded-full opacity-5 pointer-events-none"
          style={{ background: "radial-gradient(circle, #0891b2 0%, transparent 70%)" }}
        />

        <div
          className="relative flex items-start justify-between gap-4 p-6"
          style={{ background: "var(--bg-surface)" }}
        >
          <div>
            {/* Badge row */}
            <div className="flex items-center gap-2.5 mb-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: "rgba(6,182,212,0.12)", border: "1px solid rgba(6,182,212,0.25)" }}
              >
                <Droplets size={18} className="text-cyan-400" />
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest"
                style={{
                  background: "rgba(6,182,212,0.10)",
                  border: "1px solid rgba(6,182,212,0.25)",
                  color: "#22d3ee",
                }}
              >
                NCh 2485 / RIDDA — Agua Potable Interior
              </span>
            </div>

            <h1
              className="text-2xl font-black tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Cálculo Hidráulico Sanitario
            </h1>
            <p
              className="text-xs mt-1"
              style={{ color: "var(--text-muted)" }}
            >
              Dimensionamiento por Método Hunter — Unidades de Equivalencia Hidráulica
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all hover:opacity-80"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
                color: "var(--text-secondary)",
              }}
            >
              <Eye size={14} />
              Preview Memoria
            </button>
            <button
              onClick={exportarWord}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all hover:opacity-90"
              style={{
                background: "linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%)",
                color: "#fff",
              }}
            >
              <FileText size={14} />
              Exportar Word
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all hover:opacity-90"
              style={{
                background: "linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)",
                color: "#fff",
              }}
            >
              <Download size={14} />
              Exportar PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI Cards ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, duration: 0.35, ease: "easeOut" }}
            className="rounded-2xl border p-4 flex flex-col gap-1"
            style={{
              background: k.ok === false
                ? "rgba(239,68,68,0.06)"
                : "var(--bg-surface)",
              borderColor: k.ok === false
                ? "rgba(239,68,68,0.25)"
                : "rgba(6,182,212,0.20)",
              boxShadow: k.ok === false
                ? "0 0 0 1px rgba(239,68,68,0.08) inset"
                : "0 0 0 1px rgba(6,182,212,0.05) inset",
            }}
          >
            {/* Top row: label + badge */}
            <div className="flex items-center justify-between">
              <p
                className="text-[9px] font-black uppercase tracking-widest"
                style={{ color: "var(--text-muted)" }}
              >
                {k.label}
              </p>
              {k.ok === false ? (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8px] font-black bg-red-500/10 text-red-400">
                  <AlertTriangle size={8} /> REV
                </span>
              ) : (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8px] font-black"
                  style={{ background: "rgba(6,182,212,0.10)", color: "#22d3ee" }}>
                  <CheckCircle2 size={8} /> OK
                </span>
              )}
            </div>

            {/* Value */}
            <p
              className="text-2xl font-black mt-0.5 leading-none"
              style={{ color: k.ok === false ? "#f87171" : "#22d3ee" }}
            >
              {k.value}
            </p>

            {/* Sub */}
            <p
              className="text-[9px] mt-0.5 leading-snug"
              style={{ color: "var(--text-muted)" }}
            >
              {k.sub}
            </p>

            {/* Bottom accent line */}
            <div
              className="h-0.5 rounded-full mt-2"
              style={{
                background: k.ok === false
                  ? "linear-gradient(90deg, rgba(239,68,68,0.4) 0%, transparent 100%)"
                  : "linear-gradient(90deg, rgba(6,182,212,0.5) 0%, transparent 100%)",
              }}
            />
          </motion.div>
        ))}
      </div>

      {/* ── Presión entrada ─────────────────────────────────────────────────── */}
      <div
        className="flex items-center gap-4 px-5 py-4 rounded-2xl border"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <label
          className="text-[10px] font-black uppercase tracking-widest"
          style={{ color: "var(--text-muted)" }}
        >
          Presión entrada red pública (mca)
        </label>
        <input
          type="number"
          value={presionEntrada}
          min={0}
          max={80}
          onChange={e => setPresionEntrada(+e.target.value)}
          className="rounded-xl px-3 py-2 text-sm font-bold outline-none w-24 text-right transition-all"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
          }}
          onFocus={e => (e.target.style.borderColor = "rgba(6,182,212,0.6)")}
          onBlur={e => (e.target.style.borderColor = "var(--border-default)")}
        />
        <span
          className="text-[10px] font-bold"
          style={{ color: cumplePresion ? "#22d3ee" : "#f87171" }}
        >
          {cumplePresion ? `✓ Cumple (mín. ${PRES_MIN} mca)` : `✗ Insuficiente (mín. ${PRES_MIN} mca)`}
        </span>
      </div>

      {/* ── Tabla Artefactos ────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        {/* Table header bar */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-1.5 h-5 rounded-full"
              style={{ background: "linear-gradient(180deg, #06b6d4 0%, #0891b2 100%)" }}
            />
            <h2
              className="text-sm font-black uppercase tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Artefactos Sanitarios
            </h2>
          </div>

          <select
            onChange={e => { addArtefacto(e.target.value); e.target.value = ""; }}
            defaultValue=""
            className="rounded-xl px-3 py-2 text-xs font-bold outline-none transition-all cursor-pointer"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              color: "var(--text-secondary)",
            }}
          >
            <option value="" disabled>+ Agregar artefacto</option>
            {ARTEFACTOS_DEF.map(a => (
              <option key={a.tipo} value={a.tipo}>{a.tipo}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr
                className="border-b"
                style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
              >
                {["Artefacto", "UEH unit.", "Qi (l/s)", "Cantidad", "UEH total", "Qi total (l/s)", ""].map(h => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {artefactos.map(a => (
                <tr
                  key={a.id}
                  className="border-b transition-colors"
                  style={{ borderColor: "var(--border-subtle)" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-elevated)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >
                  <td
                    className="px-4 py-3 font-bold text-sm"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {a.tipo}
                  </td>
                  <td
                    className="px-4 py-3 font-bold text-sm text-right"
                    style={{ color: "#22d3ee" }}
                  >
                    {a.ueh.toFixed(1)}
                  </td>
                  <td
                    className="px-4 py-3 text-sm text-right"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {a.qiL.toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      value={a.cantidad}
                      min={1}
                      onChange={e =>
                        setArtefactos(prev =>
                          prev.map(x => x.id === a.id ? { ...x, cantidad: +e.target.value } : x)
                        )
                      }
                      className="rounded-lg px-2 py-1 text-xs font-bold outline-none w-16 text-right transition-all"
                      style={{
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border-default)",
                        color: "var(--text-primary)",
                      }}
                      onFocus={e => (e.target.style.borderColor = "rgba(6,182,212,0.5)")}
                      onBlur={e => (e.target.style.borderColor = "var(--border-default)")}
                    />
                  </td>
                  <td
                    className="px-4 py-3 font-black text-sm text-right"
                    style={{ color: "#22d3ee" }}
                  >
                    {(a.ueh * a.cantidad).toFixed(1)}
                  </td>
                  <td
                    className="px-4 py-3 text-sm text-right"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {(a.qiL * a.cantidad).toFixed(3)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setArtefactos(p => p.filter(x => x.id !== a.id))}
                      className="p-1.5 rounded-lg transition-all hover:bg-red-500/10 group"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Trash2 size={12} className="group-hover:text-red-400 transition-colors" />
                    </button>
                  </td>
                </tr>
              ))}

              {/* Totals row */}
              <tr
                style={{
                  background: "rgba(6,182,212,0.04)",
                  borderTop: "2px solid rgba(6,182,212,0.25)",
                }}
              >
                <td
                  colSpan={4}
                  className="px-4 py-3 text-[10px] font-black uppercase tracking-widest"
                  style={{ color: "#22d3ee" }}
                >
                  TOTALES
                </td>
                <td
                  className="px-4 py-3 font-black text-sm text-right"
                  style={{ color: "#22d3ee" }}
                >
                  {totales.totalUEH.toFixed(1)}
                </td>
                <td
                  className="px-4 py-3 font-black text-sm text-right"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {totales.totalQi.toFixed(3)}
                </td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Tabla Diámetros ─────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div
          className="flex items-center gap-2 px-5 py-4 border-b"
          style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
        >
          <div
            className="w-1.5 h-5 rounded-full"
            style={{ background: "linear-gradient(180deg, #06b6d4 0%, #0891b2 100%)" }}
          />
          <h2
            className="text-sm font-black uppercase tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Selección de Diámetro
          </h2>
          <span
            className="ml-2 text-xs font-bold px-2 py-0.5 rounded-full"
            style={{
              background: "rgba(6,182,212,0.10)",
              border: "1px solid rgba(6,182,212,0.25)",
              color: "#22d3ee",
            }}
          >
            Q = {totales.qmp.toFixed(3)} l/s
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr
                className="border-b"
                style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
              >
                {["DN (mm)", "Área (cm²)", "Velocidad (m/s)", "¿Cumple ≤2 m/s?"].map(h => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DIAMETROS.map(d => {
                const vel = calcVelocidad(totales.qmp, d);
                const ok = vel <= VEL_MAX;
                const isSelected = ok && d === dArranque;
                const area = Math.PI * (d / 10) * (d / 10) / 4;

                return (
                  <tr
                    key={d}
                    className="border-b transition-colors"
                    style={{
                      borderColor: "var(--border-subtle)",
                      background: isSelected
                        ? "rgba(6,182,212,0.07)"
                        : "transparent",
                    }}
                  >
                    <td
                      className="px-4 py-3 font-black text-sm"
                      style={{ color: isSelected ? "#22d3ee" : "var(--text-secondary)" }}
                    >
                      DN {d}
                      {isSelected && (
                        <span
                          className="ml-2 text-[9px] font-black px-1.5 py-0.5 rounded-full"
                          style={{
                            background: "rgba(6,182,212,0.15)",
                            border: "1px solid rgba(6,182,212,0.35)",
                            color: "#22d3ee",
                          }}
                        >
                          ← MÍNIMO
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-3 text-sm"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {area.toFixed(2)} cm²
                    </td>
                    <td
                      className="px-4 py-3 font-bold text-sm"
                      style={{ color: ok ? "#34d399" : "#f87171" }}
                    >
                      {vel.toFixed(3)} m/s
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {ok ? (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                          <CheckCircle2 size={13} /> Cumple
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-red-400 font-bold">
                          <AlertTriangle size={13} /> Excede
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Panel normativa ─────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl border p-5"
        style={{
          background: "rgba(6,182,212,0.04)",
          borderColor: "rgba(6,182,212,0.20)",
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
            style={{ background: "rgba(6,182,212,0.12)", border: "1px solid rgba(6,182,212,0.25)" }}
          >
            <Info size={15} className="text-cyan-400" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-black text-cyan-400 uppercase tracking-wide">
              NCh 2485:2006 + RIDDA — Criterios aplicados
            </p>
            {[
              "Método Hunter: Q simultáneo según UEH (NCh 2485 Tabla 4)",
              "Velocidad máxima en red interior: 2.0 m/s (NCh 2485 Art. 5.1.1)",
              "Presión residual mínima en artefacto: 7 mca (RIDDA Art. 3.3)",
              "Tubería de cobre tipo L (recomendada para agua potable interior)",
            ].map(item => (
              <p
                key={item}
                className="text-xs flex items-start gap-2"
                style={{ color: "var(--text-secondary)" }}
              >
                <span className="text-cyan-500 mt-0.5 shrink-0">•</span>
                {item}
              </p>
            ))}
          </div>
        </div>
      </div>

      {/* ── Memoria Preview Modal ────────────────────────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Sanitaria"
        normativa="NCh 2485 / RIDDA"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
          {
            titulo: "1. Objetivo y Alcance",
            contenido:
              "Calculo hidraulico de instalacion de agua potable interior por metodo Hunter. Dimensionamiento segun NCh 2485:2006 y RIDDA.",
          },
          {
            titulo: "2. Normativa Aplicada",
            contenido:
              "NCh 2485:2006 — Instalaciones domiciliarias de agua potable. RIDDA — Art. 3.3 presion residual minima 7 mca. Velocidad maxima en red interior: 2.0 m/s (NCh 2485 Art. 5.1.1).",
          },
          {
            titulo: "3. Artefactos Sanitarios",
            contenido:
              artefactos
                .map(
                  a =>
                    a.tipo + " x" + a.cantidad + " = " + (a.ueh * a.cantidad).toFixed(1) + " UEH"
                )
                .join("\n") +
              "\nTOTAL: " +
              totales.totalUEH.toFixed(1) +
              " UEH",
          },
          {
            titulo: "4. Caudal de Diseno (Hunter)",
            contenido:
              "UEH totales: " +
              totales.totalUEH.toFixed(1) +
              " | Q simultaneo (Hunter): " +
              totales.qmp.toFixed(3) +
              " l/s | Diametro arranque: DN " +
              dArranque +
              " mm | Velocidad: " +
              velArranque.toFixed(2) +
              " m/s",
          },
          {
            titulo: "5. Verificacion de Presion",
            contenido:
              "Presion de entrada red publica: " +
              presionEntrada +
              " mca | Presion residual minima (RIDDA): 7.0 mca | Estado: " +
              (cumplePresion ? "CUMPLE" : "INSUFICIENTE - Requiere presion adicional"),
          },
        ]}
      />
    </div>
  );
}
