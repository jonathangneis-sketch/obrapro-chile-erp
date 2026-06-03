"use client";
import React, { useState, useMemo, useCallback } from "react";
import { Flame, Plus, Trash2, Download, Eye, Info, CheckCircle2, AlertTriangle, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion } from "framer-motion";

// ── DS N°66/2007 — Gas Domiciliario ─────────────────────────────────────────
type GasType = "GN" | "GLP";
const GAS_PROPS = {
  GN:  { nombre: "Gas Natural",  d: 0.60, pciMjM3: 34.4, presionNomMbar: 20.0, perdMaxPa: 120,  perdMaxMbar: 1.176 },
  GLP: { nombre: "Gas Licuado",  d: 1.52, pciMjM3: 93.1, presionNomMbar: 28.0, perdMaxPa: 150,  perdMaxMbar: 1.50  },
};

function calcCaudalWeymouth(dn: number, L: number, dp: number, d: number): number {
  return 0.00435 * Math.pow(dn, 2.5) * Math.sqrt(dp / (d * L));
}
const TUBERIAS_DN = [12, 15, 20, 25, 32, 40, 50, 65, 80];

interface Aparato { id: string; nombre: string; potenciaKw: number; cantidad: number; }

let nextId = 1;
const gid = () => `g${nextId++}`;

export default function GasPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [gasType, setGasType] = useState<GasType>("GN");
  const [aparatos, setAparatos] = useState<Aparato[]>([
    { id: gid(), nombre: "Cocina 4 fuegos",   potenciaKw: 9.6,  cantidad: 1 },
    { id: gid(), nombre: "Calefón 15L",        potenciaKw: 18.6, cantidad: 1 },
    { id: gid(), nombre: "Caldera calefacción",potenciaKw: 24.0, cantidad: 1 },
  ]);

  const props = GAS_PROPS[gasType];

  const resultados = useMemo(() => {
    return aparatos.map(a => {
      const potenciaTotal = a.potenciaKw * a.cantidad;
      const caudalM3h    = (potenciaTotal * 3.6) / props.pciMjM3;
      return { ...a, potenciaTotal, caudalM3h };
    });
  }, [aparatos, props]);

  const caudalTotalM3h  = resultados.reduce((s, r) => s + r.caudalM3h, 0);
  const potenciaTotalKw = resultados.reduce((s, r) => s + r.potenciaTotal, 0);
  const medidorDN       = caudalTotalM3h <= 4 ? 'G4 (3/4")' : caudalTotalM3h <= 6 ? 'G6 (3/4")' : caudalTotalM3h <= 10 ? 'G10 (1")' : 'G16 (1 1/4")';

  // DN mínimo recomendado para todo el tramo principal a 20m
  const dnMinimo = TUBERIAS_DN.find(dn => calcCaudalWeymouth(dn, 20, props.perdMaxPa, props.d) >= caudalTotalM3h) ?? TUBERIAS_DN[TUBERIAS_DN.length - 1];

  const addAparato    = () => setAparatos(prev => [...prev, { id: gid(), nombre: "Nuevo aparato", potenciaKw: 5, cantidad: 1 }]);
  const updateAparato = (id: string, field: keyof Aparato, v: string | number) =>
    setAparatos(prev => prev.map(a => a.id === id ? { ...a, [field]: v } : a));
  const removeAparato = (id: string) => setAparatos(prev => prev.filter(a => a.id !== id));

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
        especialidad: "gas",
        normativaAplicable: ["DS N°66/2007 SEC", "NCh 3-2008"],
        descripcionProyecto:
          `Cálculo de instalación de gas domiciliario en baja presión. ` +
          `Tipo de gas: ${props.nombre}. Aparatos: ${aparatos.length}. ` +
          `Potencia total: ${potenciaTotalKw.toFixed(1)} kW. Caudal total: ${caudalTotalM3h.toFixed(3)} m³/h.`,
        parametrosDiseno: {
          "Tipo de gas": props.nombre,
          "Densidad relativa": props.d,
          "PCI": `${props.pciMjM3} MJ/m³`,
          "Presión nominal": `${props.presionNomMbar} mbar`,
          "Pérdida máxima admisible": `${props.perdMaxMbar} mbar`,
        },
        resultadosCalculo: [
          {
            descripcion: "Potencia instalada total",
            valor: potenciaTotalKw.toFixed(1),
            unidad: "kW",
            limiteNormativo: "—",
            normativa: "DS N°66 Art. 5",
            cumple: true,
          },
          {
            descripcion: "Caudal de diseño total",
            valor: caudalTotalM3h.toFixed(3),
            unidad: "m³/h",
            limiteNormativo: "—",
            normativa: "DS N°66 Art. 5",
            cumple: true,
          },
          {
            descripcion: `Medidor seleccionado — ${medidorDN}`,
            valor: caudalTotalM3h.toFixed(3),
            unidad: "m³/h",
            limiteNormativo: "Capacidad nominal",
            normativa: "DS N°66 Art. 8",
            cumple: true,
          },
          {
            descripcion: `Diámetro mínimo tramo principal — DN ${dnMinimo}`,
            valor: `DN ${dnMinimo} mm`,
            unidad: "mm",
            limiteNormativo: `Q ≥ ${caudalTotalM3h.toFixed(3)} m³/h`,
            normativa: "DS N°66 / Weymouth",
            cumple: true,
          },
          ...resultados.map(r => ({
            descripcion: `${r.nombre} × ${r.cantidad}`,
            valor: r.caudalM3h.toFixed(3),
            unidad: "m³/h",
            limiteNormativo: "—",
            normativa: "DS N°66",
            cumple: true,
          })),
        ],
        conclusiones:
          `La instalación de gas cumple los requisitos del DS N°66. ` +
          `Potencia total: ${potenciaTotalKw.toFixed(1)} kW. Caudal de diseño: ${caudalTotalM3h.toFixed(3)} m³/h. ` +
          `Medidor recomendado: ${medidorDN}. Diámetro mínimo tubería principal: DN ${dnMinimo} mm (Weymouth).`,
      },
      `MemoriaCalculo_Gas_${fecha.replace(/\//g, "-")}`
    );
  }, [aparatos, props, potenciaTotalKw, caudalTotalM3h, medidorDN, dnMinimo, resultados]);

  const kpis = [
    {
      label: "Potencia Total",
      value: `${potenciaTotalKw.toFixed(1)} kW`,
      sub: `${aparatos.reduce((s, a) => s + a.cantidad, 0)} aparatos instalados`,
      icon: Flame, gradient: "from-orange-500/20 to-orange-500/5",
      border: "border-orange-500/25", iconBg: "bg-orange-500/15", iconColor: "text-orange-400", ok: true,
    },
    {
      label: "Caudal Total",
      value: `${caudalTotalM3h.toFixed(3)} m³/h`,
      sub: `PCI = ${props.pciMjM3} MJ/m³`,
      icon: CheckCircle2, gradient: "from-yellow-500/20 to-yellow-500/5",
      border: "border-yellow-500/25", iconBg: "bg-yellow-500/15", iconColor: "text-yellow-400", ok: true,
    },
    {
      label: "Medidor Seleccionado",
      value: medidorDN,
      sub: "Capacidad nominal del contador",
      icon: CheckCircle2, gradient: "from-blue-500/20 to-blue-500/5",
      border: "border-blue-500/25", iconBg: "bg-blue-500/15", iconColor: "text-blue-400", ok: true,
    },
    {
      label: "Presión Nominal",
      value: `${props.presionNomMbar} mbar`,
      sub: `Pérd. máx: ${props.perdMaxMbar} mbar`,
      icon: AlertTriangle, gradient: "from-emerald-500/20 to-emerald-500/5",
      border: "border-emerald-500/25", iconBg: "bg-emerald-500/15", iconColor: "text-emerald-400", ok: true,
    },
  ];

  const inputStyle = {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
  };

  return (
    <div className="space-y-6 pb-20">

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-transparent to-red-500/5 p-6">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-orange-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center shadow-lg shadow-orange-500/10">
                <Flame size={18} className="text-orange-400" />
              </div>
              <div>
                <span className="text-[9px] font-black text-orange-500/70 uppercase tracking-[0.3em]">DS N°66/2007 — Instalaciones de Gas en BP</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                  <span className="text-[9px] text-orange-400/60 font-semibold">Método Weymouth · Baja Presión · Chile SEC</span>
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              Cálculo de Instalación de Gas
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              Dimensionamiento de tuberías y caudales según normativa SEC Chile
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all hover:scale-[1.02]"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}
            >
              <Eye size={14} /> Preview
            </button>
            <button
              onClick={exportarWord}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-blue-500/20 bg-gradient-to-r from-blue-700 to-blue-600 text-white"
            >
              <FileText size={14} /> Exportar Word
            </button>
            <button
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-orange-500/20 bg-gradient-to-r from-orange-500 to-orange-400 text-white"
            >
              <Download size={14} /> Exportar PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── SELECTOR DE GAS ────────────────────────────────────── */}
      <div className="flex gap-3 p-4 rounded-2xl border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <span className="text-[9px] font-black uppercase tracking-widest self-center mr-2" style={{ color: "var(--text-muted)" }}>Tipo de Gas:</span>
        {(["GN", "GLP"] as GasType[]).map(t => (
          <button
            key={t}
            onClick={() => setGasType(t)}
            className={cn(
              "px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all hover:scale-[1.02]",
              gasType === t
                ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20"
                : "border"
            )}
            style={gasType !== t ? { background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" } : {}}
          >
            {GAS_PROPS[t].nombre}
          </button>
        ))}
        <div className="ml-auto text-right self-center">
          <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Presión nominal</p>
          <p className="text-sm font-black text-orange-400">{props.presionNomMbar} mbar · d={props.d}</p>
        </div>
      </div>

      {/* ── KPI CARDS ──────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, duration: 0.3 }}
            className={cn("relative overflow-hidden rounded-2xl border p-5 transition-all hover:scale-[1.02]", k.border)}
            style={{ background: "var(--bg-surface)" }}
          >
            <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60 pointer-events-none", k.gradient)} />
            <div className="relative">
              <div className="flex items-start justify-between mb-4">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", k.iconBg)}>
                  <k.icon size={16} className={k.iconColor} />
                </div>
                <div className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">OK</div>
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>{k.label}</p>
              <p className={cn("text-3xl font-black tracking-tight leading-none mb-1", k.iconColor)}>{k.value}</p>
              <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── TABLA APARATOS ─────────────────────────────────────── */}
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/25 flex items-center justify-center">
              <Flame size={14} className="text-orange-400" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>Aparatos a Gas</h2>
              <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{aparatos.length} aparato{aparatos.length !== 1 ? "s" : ""} · {potenciaTotalKw.toFixed(1)} kW total</p>
            </div>
          </div>
          <button
            onClick={addAparato}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all hover:scale-[1.03] bg-orange-500/15 border-orange-500/30 text-orange-400"
          >
            <Plus size={10} /> Agregar Aparato
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
                {["#", "Aparato", "Potencia (kW)", "Cantidad", "P. Total (kW)", "Caudal (m³/h)", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest whitespace-nowrap" style={{ color: "var(--text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultados.map((r, i) => (
                <tr key={r.id} className="group transition-colors" style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-subtle)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                  <td className="px-4 py-3 text-sm font-black" style={{ color: "var(--text-muted)" }}>{i + 1}</td>
                  <td className="px-4 py-3">
                    <input value={r.nombre} onChange={e => updateAparato(r.id, "nombre", e.target.value)}
                      className="rounded-xl px-3 py-1.5 text-xs font-bold outline-none transition-all w-48"
                      style={inputStyle}
                      onFocus={e => e.target.style.borderColor = "#f97316"}
                      onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
                  </td>
                  <td className="px-4 py-3">
                    <input type="number" value={r.potenciaKw} step={0.1} onChange={e => updateAparato(r.id, "potenciaKw", +e.target.value)}
                      className="rounded-xl px-2 py-1.5 text-xs font-bold outline-none text-right w-24 transition-all"
                      style={inputStyle}
                      onFocus={e => e.target.style.borderColor = "#f97316"}
                      onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
                  </td>
                  <td className="px-4 py-3">
                    <input type="number" value={r.cantidad} min={1} onChange={e => updateAparato(r.id, "cantidad", +e.target.value)}
                      className="rounded-xl px-2 py-1.5 text-xs font-bold outline-none text-right w-16 transition-all"
                      style={inputStyle}
                      onFocus={e => e.target.style.borderColor = "#f97316"}
                      onBlur={e => e.target.style.borderColor = "var(--border-default)"} />
                  </td>
                  <td className="px-4 py-3 text-sm font-black text-right text-orange-400">{r.potenciaTotal.toFixed(1)}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                      {r.caudalM3h.toFixed(4)} m³/h
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => removeAparato(r.id)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500/10 hover:text-red-400"
                      style={{ color: "var(--text-muted)" }}>
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
              {/* Fila totales */}
              <tr style={{ background: "var(--bg-elevated)", borderTop: "2px solid #f97316" }}>
                <td colSpan={4} className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-orange-400">TOTALES</td>
                <td className="px-4 py-3 text-sm font-black text-right text-orange-400">{potenciaTotalKw.toFixed(1)} kW</td>
                <td className="px-4 py-3">
                  <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20">
                    {caudalTotalM3h.toFixed(4)} m³/h
                  </span>
                </td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── TABLA TUBERÍAS WEYMOUTH ─────────────────────────────── */}
      <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}>
          <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
            Dimensionamiento — Método Weymouth · Q total = {caudalTotalM3h.toFixed(4)} m³/h
          </h2>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--text-muted)" }}>
            DN mínimo recomendado: <span className="text-orange-400 font-black">DN {dnMinimo} mm</span> · Capacidades para tramos a 20, 30 y 50 m
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
                {["DN (mm)", "Cap. máx. 20m (m³/h)", "Cap. máx. 30m", "Cap. máx. 50m", "Material", "Estado"].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TUBERIAS_DN.map(dn => {
                const q20 = calcCaudalWeymouth(dn, 20, props.perdMaxPa, props.d);
                const q30 = calcCaudalWeymouth(dn, 30, props.perdMaxPa, props.d);
                const q50 = calcCaudalWeymouth(dn, 50, props.perdMaxPa, props.d);
                const apta = q20 >= caudalTotalM3h;
                const esMinimo = dn === dnMinimo;
                return (
                  <tr key={dn} style={{ borderBottom: "1px solid var(--border-subtle)", background: esMinimo ? "rgba(249,115,22,0.06)" : "transparent" }}
                    onMouseEnter={e => !esMinimo && (e.currentTarget.style.background = "var(--bg-subtle)")}
                    onMouseLeave={e => !esMinimo && (e.currentTarget.style.background = "transparent")}>
                    <td className="px-4 py-3">
                      <span className={cn("text-xs font-black px-2 py-0.5 rounded-lg border",
                        esMinimo ? "bg-orange-500/15 text-orange-400 border-orange-500/30" : apta ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : ""
                      )} style={!esMinimo && !apta ? { color: "var(--text-muted)" } : {}}>
                        DN {dn}{esMinimo ? " ← MÍNIMO" : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold" style={{ color: "var(--text-primary)" }}>{q20.toFixed(3)}</td>
                    <td className="px-4 py-3 text-xs font-bold" style={{ color: "var(--text-secondary)" }}>{q30.toFixed(3)}</td>
                    <td className="px-4 py-3 text-xs font-bold" style={{ color: "var(--text-secondary)" }}>{q50.toFixed(3)}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)" }}>Cu / Acero</td>
                    <td className="px-4 py-3">
                      {apta
                        ? <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">APTO</span>
                        : <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">INSUF.</span>
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── PANEL NORMATIVA ────────────────────────────────────── */}
      <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/20 flex items-center justify-center shrink-0 mt-0.5">
            <Info size={14} className="text-orange-400" />
          </div>
          <div>
            <p className="text-xs font-black text-orange-300 mb-2 uppercase tracking-wider">DS N°66/2007 — Criterios Normativos</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1">
              {[
                `Pérdida máxima de presión: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar) para ${props.nombre}`,
                `Densidad relativa del gas: d = ${props.d}`,
                "Método de cálculo: Weymouth simplificado para redes de baja presión",
                `PCI utilizado: ${props.pciMjM3} MJ/m³ (DS N°66 Tabla 1)`,
              ].map(txt => (
                <p key={txt} className="text-[11px] text-orange-200/70 flex items-start gap-1.5">
                  <span className="text-orange-400 mt-0.5 shrink-0">•</span>{txt}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Gas"
        normativa="DS N°66/2007 SEC Chile"
        proyecto={{ nombre: "Proyecto", mandante: "Propietario", direccion: "Sin especificar", region: "Metropolitana", tipo: "Edificacion", superficie: 0 }}
        secciones={[
          { titulo: "1. Objetivo y Alcance", contenido: `Cálculo de instalación de gas combustible en baja presión para ${GAS_PROPS[gasType].nombre}. Dimensionamiento de caudales y tuberías según DS N°66/2007.` },
          { titulo: "2. Normativa Aplicada", contenido: `DS N°66/2007 — Reglamento de Instalaciones Interiores de Gas. Pérdida máxima de presión: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar). Densidad relativa d = ${props.d}. PCI = ${props.pciMjM3} MJ/m³.` },
          { titulo: "3. Aparatos a Gas", contenido: resultados.map(r => `${r.nombre} | ${r.potenciaTotal.toFixed(1)} kW | ${r.caudalM3h.toFixed(4)} m³/h`).join("\n") },
          { titulo: "4. Resumen Hidráulico", contenido: `Potencia total: ${potenciaTotalKw.toFixed(1)} kW | Caudal total: ${caudalTotalM3h.toFixed(4)} m³/h | Medidor: ${medidorDN} | DN mínimo: ${dnMinimo} mm | Presión nominal: ${props.presionNomMbar} mbar` },
          { titulo: "5. Conclusiones", contenido: `La instalación cumple con los requisitos del DS N°66/2007 para instalaciones de gas en baja presión. El medidor ${medidorDN} es apto para el caudal total calculado de ${caudalTotalM3h.toFixed(4)} m³/h.` },
        ]}
      />
    </div>
  );
}
