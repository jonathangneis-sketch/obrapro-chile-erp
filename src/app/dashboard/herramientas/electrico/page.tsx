"use client";
import React, { useState, useCallback } from "react";
import {
  Zap, Plus, Trash2, Download, Eye,
  AlertTriangle, CheckCircle2, Info,
  Activity, Shield, Cable, Lightbulb,
  Wind, Flame, PlugZap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { jsPDF } from "jspdf";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { motion, AnimatePresence } from "framer-motion";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutoTableDoc = jsPDF & { autoTable: (opts: any) => void };

// ── Normativa RIC N°4 — Conductores y canalizaciones ─────────────────────────
const CONDUCTORES = [
  { cal: "1.5mm²", amp: 16 },
  { cal: "2.5mm²", amp: 25 },
  { cal: "4mm²",   amp: 32 },
  { cal: "6mm²",   amp: 40 },
  { cal: "10mm²",  amp: 54 },
  { cal: "16mm²",  amp: 73 },
  { cal: "25mm²",  amp: 98 },
  { cal: "35mm²",  amp: 119 },
];
const DISYUNTORES = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100];
const VOLTAJE = 220;

interface Circuito {
  id: string; nombre: string;
  tipo: "alumbrado" | "enchufes" | "fuerza" | "calefaccion" | "climatizacion";
  potencia: number; cantidad: number; longitud: number; fp: number;
}

interface CircuitoCalc extends Circuito {
  corriente: number; seccion: string; disyuntor: number; caida: number; cumple: boolean;
}

function calcCircuito(c: Circuito): CircuitoCalc {
  const potenciaTotal = c.potencia * c.cantidad;
  const corriente = potenciaTotal / (VOLTAJE * c.fp);
  const cond = CONDUCTORES.find(co => co.amp >= corriente * 1.25) || CONDUCTORES[CONDUCTORES.length - 1];
  const rho = 0.0172;
  const seccionNum = parseFloat(cond.cal);
  const caida = (2 * rho * c.longitud * corriente) / seccionNum;
  const caídaPct = (caida / VOLTAJE) * 100;
  const disyuntor = DISYUNTORES.find(d => d >= corriente * 1.25) || 100;
  return { ...c, corriente, seccion: cond.cal, disyuntor, caida: caídaPct, cumple: caídaPct <= 3 };
}

const TIPOS_CIRCUITO = [
  { value: "alumbrado",    label: "Alumbrado",     icon: Lightbulb,  bg: "bg-yellow-500/15",  border: "border-yellow-500/30",  text: "text-yellow-400",   dot: "bg-yellow-400",   defaultW: 60,   defaultFP: 0.95 },
  { value: "enchufes",     label: "Enchufes",      icon: PlugZap,    bg: "bg-blue-500/15",    border: "border-blue-500/30",    text: "text-blue-400",     dot: "bg-blue-400",     defaultW: 200,  defaultFP: 0.95 },
  { value: "fuerza",       label: "Fuerza",        icon: Zap,        bg: "bg-orange-500/15",  border: "border-orange-500/30",  text: "text-orange-400",   dot: "bg-orange-400",   defaultW: 1500, defaultFP: 0.85 },
  { value: "calefaccion",  label: "Calefacción",   icon: Flame,      bg: "bg-red-500/15",     border: "border-red-500/30",     text: "text-red-400",      dot: "bg-red-400",      defaultW: 2000, defaultFP: 1.0  },
  { value: "climatizacion",label: "Climatización", icon: Wind,       bg: "bg-cyan-500/15",    border: "border-cyan-500/30",    text: "text-cyan-400",     dot: "bg-cyan-400",     defaultW: 3000, defaultFP: 0.85 },
] as const;

let nextId = 1;
function genId() { return `c${nextId++}`; }

export default function ElectricoPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [nombre, setNombre] = useState("Tablero Principal");
  const [circuitos, setCircuitos] = useState<Circuito[]>([
    { id: genId(), nombre: "Alumbrado Estar-Comedor", tipo: "alumbrado",    potencia: 60,   cantidad: 8, longitud: 18, fp: 0.95 },
    { id: genId(), nombre: "Enchufes Dormitorios",    tipo: "enchufes",     potencia: 200,  cantidad: 6, longitud: 22, fp: 0.95 },
    { id: genId(), nombre: "Cocina Eléctrica",        tipo: "fuerza",       potencia: 4000, cantidad: 1, longitud: 12, fp: 0.95 },
  ]);
  const [editId, setEditId] = useState<string | null>(null);

  const calcs: CircuitoCalc[] = circuitos.map(calcCircuito);
  const totalW       = calcs.reduce((s, c) => s + c.potencia * c.cantidad, 0);
  const totalI       = calcs.reduce((s, c) => s + c.corriente, 0);
  const alimentador  = CONDUCTORES.find(co => co.amp >= totalI * 1.25) || CONDUCTORES[CONDUCTORES.length - 1];
  const disyuntorGen = DISYUNTORES.find(d => d >= totalI * 1.25) || 100;
  const errores      = calcs.filter(c => !c.cumple).length;
  const cumplimiento = calcs.length > 0 ? Math.round(((calcs.length - errores) / calcs.length) * 100) : 100;

  const addCircuito = useCallback((tipo: Circuito["tipo"]) => {
    const t = TIPOS_CIRCUITO.find(t => t.value === tipo)!;
    setCircuitos(prev => [...prev, {
      id: genId(), nombre: `${t.label} ${prev.length + 1}`, tipo,
      potencia: t.defaultW, cantidad: 1, longitud: 20, fp: t.defaultFP,
    }]);
  }, []);

  const updateCircuito = useCallback((id: string, field: keyof Circuito, value: string | number) => {
    setCircuitos(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  }, []);

  const removeCircuito = useCallback((id: string) => {
    setCircuitos(prev => prev.filter(c => c.id !== id));
  }, []);

  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ orientation: "landscape", format: "letter" }) as AutoTableDoc;
    const fecha = new Date().toLocaleDateString("es-CL");
    doc.setFontSize(14); doc.setFont("helvetica", "bold");
    doc.text(`CUADRO DE CARGAS ELÉCTRICAS — ${nombre.toUpperCase()}`, 14, 18);
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text(`Norma: RIC N°4 SEC Chile | Sistema: Monofásico 220V 50Hz | Fecha: ${fecha}`, 14, 25);
    doc.autoTable({
      startY: 30,
      head: [["#", "Circuito", "Tipo", "P. Unit (W)", "Cant.", "Long. (m)", "FP", "P. Total (W)", "I (A)", "Sección", "Disyuntor", "ΔV%", "✓"]],
      body: calcs.map((c, i) => [
        i + 1, c.nombre, c.tipo, c.potencia, c.cantidad, c.longitud, c.fp,
        c.potencia * c.cantidad, c.corriente.toFixed(2), c.seccion,
        `${c.disyuntor}A`, c.caida.toFixed(2) + "%", c.cumple ? "✓" : "✗",
      ]),
      foot: [["", "TOTALES", "", "", "", "", "", totalW, totalI.toFixed(2), alimentador.cal, `${disyuntorGen}A`, "", ""]],
      theme: "striped",
      headStyles:  { fillColor: [27, 54, 93],  textColor: 255, fontStyle: "bold", fontSize: 8 },
      footStyles:  { fillColor: [226, 6, 19],   textColor: 255, fontStyle: "bold", fontSize: 8 },
      bodyStyles:  { fontSize: 7 },
    });
    const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 8;
    doc.setFontSize(8); doc.setFont("helvetica", "bold");
    doc.text(`Potencia: ${(totalW / 1000).toFixed(2)} kW  |  Corriente: ${totalI.toFixed(1)} A  |  Alimentador: ${alimentador.cal}  |  Disyuntor: ${disyuntorGen}A`, 14, finalY);
    doc.save(`CuadroCargas_${nombre.replace(/\s+/g, "_")}_${fecha.replace(/\//g, "-")}.pdf`);
  }, [calcs, nombre, totalW, totalI, alimentador, disyuntorGen]);

  return (
    <div className="space-y-6 pb-20">

      {/* ── HEADER ─────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 via-transparent to-orange-500/5 p-6">
        {/* Decoración de fondo */}
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-20 bottom-0 w-24 h-24 bg-orange-500/8 rounded-full blur-2xl pointer-events-none" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-500/20 border border-yellow-500/30 flex items-center justify-center shadow-lg shadow-yellow-500/10">
                <Zap size={18} className="text-yellow-400" />
              </div>
              <div>
                <span className="text-[9px] font-black text-yellow-500/70 uppercase tracking-[0.3em]">RIC N°4 SEC — Instalaciones Eléctricas BT</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                  <span className="text-[9px] text-yellow-400/60 font-semibold">Sistema Monofásico 220V · 50 Hz · Chile</span>
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              Cuadro de Cargas Eléctrico
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              Verificación automática de secciones, disyuntores y caída de tensión
            </p>
          </div>

          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}
            >
              <Eye size={14} /> Preview
            </button>
            <button
              onClick={exportarPDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-yellow-500/20 bg-gradient-to-r from-yellow-500 to-yellow-400 text-black"
            >
              <Download size={14} /> Exportar PDF
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI CARDS ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Potencia Total",
            value: `${(totalW / 1000).toFixed(2)} kW`,
            sub: `${totalW.toLocaleString("es-CL")} W instalados`,
            icon: Activity,
            color: "yellow",
            gradient: "from-yellow-500/20 to-yellow-500/5",
            border: "border-yellow-500/25",
            iconBg: "bg-yellow-500/15",
            iconColor: "text-yellow-400",
            ok: true,
          },
          {
            label: "Corriente Total",
            value: `${totalI.toFixed(1)} A`,
            sub: "Demanda simultánea estimada",
            icon: Zap,
            color: "orange",
            gradient: "from-orange-500/20 to-orange-500/5",
            border: "border-orange-500/25",
            iconBg: "bg-orange-500/15",
            iconColor: "text-orange-400",
            ok: true,
          },
          {
            label: "Alimentador",
            value: alimentador.cal,
            sub: `Disyuntor General: ${disyuntorGen} A`,
            icon: Cable,
            color: "blue",
            gradient: "from-blue-500/20 to-blue-500/5",
            border: "border-blue-500/25",
            iconBg: "bg-blue-500/15",
            iconColor: "text-blue-400",
            ok: true,
          },
          {
            label: "Cumplimiento ΔV",
            value: `${cumplimiento}%`,
            sub: errores > 0 ? `${errores} circuito(s) exceden 3%` : "Todos dentro de norma",
            icon: Shield,
            color: errores === 0 ? "emerald" : "red",
            gradient: errores === 0 ? "from-emerald-500/20 to-emerald-500/5" : "from-red-500/20 to-red-500/5",
            border: errores === 0 ? "border-emerald-500/25" : "border-red-500/25",
            iconBg: errores === 0 ? "bg-emerald-500/15" : "bg-red-500/15",
            iconColor: errores === 0 ? "text-emerald-400" : "text-red-400",
            ok: errores === 0,
          },
        ].map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, duration: 0.3 }}
            className={cn(
              "relative overflow-hidden rounded-2xl border p-5 transition-all hover:scale-[1.02]",
              k.border
            )}
            style={{ background: "var(--bg-surface)" }}
          >
            {/* Gradient bg */}
            <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60 pointer-events-none", k.gradient)} />

            <div className="relative">
              <div className="flex items-start justify-between mb-4">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", k.iconBg)}>
                  <k.icon size={16} className={k.iconColor} />
                </div>
                <div className={cn("text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full",
                  k.ok ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"
                )}>
                  {k.ok ? "OK" : "⚠ REV"}
                </div>
              </div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>
                {k.label}
              </p>
              <p className={cn("text-3xl font-black tracking-tight leading-none mb-1", k.iconColor)}>
                {k.value}
              </p>
              <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{k.sub}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── NOMBRE + BOTONES AGREGAR ───────────────────────────────── */}
      <div
        className="flex flex-wrap items-center gap-4 p-4 rounded-2xl border"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <label className="text-[10px] font-black uppercase tracking-widest shrink-0" style={{ color: "var(--text-muted)" }}>
            Nombre Tablero
          </label>
          <input
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm font-bold outline-none transition-all"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--text-primary)",
            }}
            onFocus={e => e.target.style.borderColor = "#eab308"}
            onBlur={e => e.target.style.borderColor = "var(--border-default)"}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {TIPOS_CIRCUITO.map(t => (
            <button
              key={t.value}
              onClick={() => addCircuito(t.value as Circuito["tipo"])}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all hover:scale-[1.03] active:scale-[0.97]",
                t.bg, t.border, t.text
              )}
            >
              <t.icon size={10} />
              <Plus size={9} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── TABLA DE CIRCUITOS ─────────────────────────────────────── */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        {/* Tabla header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: "var(--border-subtle)", background: "var(--bg-elevated)" }}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-yellow-500/15 border border-yellow-500/25 flex items-center justify-center">
              <Zap size={14} className="text-yellow-400" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
                Circuitos del Tablero
              </h2>
              <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                {calcs.length} circuito{calcs.length !== 1 ? "s" : ""} · {(totalW / 1000).toFixed(2)} kW total
              </p>
            </div>
          </div>
          <div className={cn(
            "text-[10px] font-black px-3 py-1.5 rounded-full border",
            errores === 0
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
              : "bg-red-500/10 border-red-500/20 text-red-400"
          )}>
            {errores === 0 ? `✓ ${calcs.length}/${calcs.length} CUMPLEN` : `⚠ ${errores} EXCEDEN ΔV`}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "var(--bg-elevated)" }}>
                {["#", "Circuito", "Tipo", "P. Unit (W)", "Cant.", "Long. (m)", "FP", "P. Total", "I (A)", "Sección", "Disyuntor", "ΔV%", "Estado", ""].map(h => (
                  <th key={h} className="px-3 py-3 text-left text-[9px] font-black uppercase tracking-widest whitespace-nowrap"
                    style={{ color: "var(--text-muted)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <AnimatePresence>
                {calcs.map((c, i) => {
                  const tipo = TIPOS_CIRCUITO.find(t => t.value === c.tipo);
                  return (
                    <motion.tr
                      key={c.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.2 }}
                      className="group transition-colors"
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: !c.cumple ? "rgba(239,68,68,0.04)" : "transparent",
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = "var(--bg-subtle)")}
                      onMouseLeave={e => (e.currentTarget.style.background = !c.cumple ? "rgba(239,68,68,0.04)" : "transparent")}
                    >
                      {/* # */}
                      <td className="px-3 py-3 text-sm font-black" style={{ color: "var(--text-muted)" }}>{i + 1}</td>

                      {/* Nombre */}
                      <td className="px-3 py-3 min-w-[160px]">
                        {editId === c.id ? (
                          <input
                            value={c.nombre}
                            onChange={e => updateCircuito(c.id, "nombre", e.target.value)}
                            onBlur={() => setEditId(null)}
                            autoFocus
                            className="rounded-lg px-2 py-1 text-xs font-bold w-44 outline-none"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid #eab308",
                              color: "var(--text-primary)",
                            }}
                          />
                        ) : (
                          <span
                            className="text-xs font-bold cursor-pointer hover:text-yellow-400 transition-colors"
                            style={{ color: "var(--text-primary)" }}
                            onClick={() => setEditId(c.id)}
                            title="Clic para editar"
                          >
                            {c.nombre}
                          </span>
                        )}
                      </td>

                      {/* Tipo badge */}
                      <td className="px-3 py-3">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-full border",
                          tipo?.bg, tipo?.border, tipo?.text
                        )}>
                          {tipo && <tipo.icon size={9} />}
                          {tipo?.label}
                        </span>
                      </td>

                      {/* P. Unit */}
                      <td className="px-3 py-3">
                        <input
                          type="number" value={c.potencia}
                          onChange={e => updateCircuito(c.id, "potencia", +e.target.value)}
                          className="w-20 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none transition-all"
                          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                          onFocus={e => e.target.style.borderColor = "#eab308"}
                          onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                        />
                      </td>

                      {/* Cantidad */}
                      <td className="px-3 py-3">
                        <input
                          type="number" value={c.cantidad} min={1}
                          onChange={e => updateCircuito(c.id, "cantidad", +e.target.value)}
                          className="w-14 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none transition-all"
                          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                          onFocus={e => e.target.style.borderColor = "#eab308"}
                          onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                        />
                      </td>

                      {/* Longitud */}
                      <td className="px-3 py-3">
                        <input
                          type="number" value={c.longitud}
                          onChange={e => updateCircuito(c.id, "longitud", +e.target.value)}
                          className="w-16 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none transition-all"
                          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                          onFocus={e => e.target.style.borderColor = "#eab308"}
                          onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                        />
                      </td>

                      {/* FP */}
                      <td className="px-3 py-3">
                        <input
                          type="number" value={c.fp} step={0.01} min={0.5} max={1}
                          onChange={e => updateCircuito(c.id, "fp", +e.target.value)}
                          className="w-14 rounded-lg px-2 py-1 text-xs font-bold text-right outline-none transition-all"
                          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", color: "var(--text-primary)" }}
                          onFocus={e => e.target.style.borderColor = "#eab308"}
                          onBlur={e => e.target.style.borderColor = "var(--border-subtle)"}
                        />
                      </td>

                      {/* P. Total */}
                      <td className="px-3 py-3 text-xs font-black text-right" style={{ color: "var(--text-primary)" }}>
                        {(c.potencia * c.cantidad).toLocaleString("es-CL")} W
                      </td>

                      {/* Corriente */}
                      <td className="px-3 py-3 text-xs font-black text-right text-yellow-400">
                        {c.corriente.toFixed(2)} A
                      </td>

                      {/* Sección */}
                      <td className="px-3 py-3">
                        <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          {c.seccion}
                        </span>
                      </td>

                      {/* Disyuntor */}
                      <td className="px-3 py-3">
                        <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20">
                          {c.disyuntor} A
                        </span>
                      </td>

                      {/* ΔV% */}
                      <td className="px-3 py-3">
                        <span className={cn(
                          "text-xs font-black px-2 py-0.5 rounded-lg border",
                          c.cumple
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : "bg-red-500/10 text-red-400 border-red-500/20"
                        )}>
                          {c.caida.toFixed(2)}%
                        </span>
                      </td>

                      {/* Estado */}
                      <td className="px-3 py-3">
                        {c.cumple
                          ? <CheckCircle2 size={16} className="text-emerald-400" />
                          : <AlertTriangle size={16} className="text-red-400 animate-pulse" />
                        }
                      </td>

                      {/* Eliminar */}
                      <td className="px-3 py-3">
                        <button
                          onClick={() => removeCircuito(c.id)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500/10 hover:text-red-400"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>

              {/* Fila de Totales */}
              {calcs.length > 0 && (
                <tr style={{ background: "var(--bg-elevated)", borderTop: "2px solid #eab308" }}>
                  <td colSpan={7} className="px-3 py-3 text-[10px] font-black uppercase tracking-widest text-yellow-400">
                    TOTALES
                  </td>
                  <td className="px-3 py-3 text-sm font-black text-right text-yellow-400">
                    {totalW.toLocaleString("es-CL")} W
                  </td>
                  <td className="px-3 py-3 text-sm font-black text-right text-yellow-400">
                    {totalI.toFixed(2)} A
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                      {alimentador.cal}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                      {disyuntorGen} A
                    </span>
                  </td>
                  <td colSpan={3} />
                </tr>
              )}

              {/* Estado vacío */}
              {calcs.length === 0 && (
                <tr>
                  <td colSpan={14} className="px-6 py-16 text-center">
                    <Zap size={32} className="text-yellow-500/20 mx-auto mb-3" />
                    <p className="text-sm font-bold" style={{ color: "var(--text-muted)" }}>
                      No hay circuitos. Agrega uno usando los botones de arriba.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── INFO NORMATIVA ─────────────────────────────────────────── */}
      <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-5">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
            <Info size={14} className="text-blue-400" />
          </div>
          <div>
            <p className="text-xs font-black text-blue-300 mb-2 uppercase tracking-wider">RIC N°4 — Criterios Normativos Aplicados</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1">
              {[
                "Caída de tensión máxima: 3% en circuitos terminales (Art. 4.2.1)",
                "Factor de seguridad conductor: 125% de la corriente de diseño (Art. 3.1)",
                "Conductores Cu XLPE 70°C en tubería conduit (Factor agrupamiento = 1.0)",
                "Sistema Monofásico 220V 50Hz — Tensión nominal SEC Chile",
              ].map(txt => (
                <p key={txt} className="text-[11px] text-blue-200/70 flex items-start gap-1.5">
                  <span className="text-blue-400 mt-0.5 shrink-0">•</span>{txt}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── MEMORIA PREVIEW ─────────────────────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Electrica"
        normativa="RIC N°4 SEC Chile"
        proyecto={{ nombre: "Proyecto", mandante: "Propietario", direccion: "Sin especificar", region: "Metropolitana", tipo: "Edificacion", superficie: 0 }}
        secciones={[
          { titulo: "1. Objetivo y Alcance", contenido: `Cálculo del cuadro de cargas eléctricas — ${nombre}. Verificación de secciones, disyuntores y caída de tensión según RIC N°4 SEC Chile.` },
          { titulo: "2. Normativa Aplicada", contenido: "RIC N°4 — Instalaciones de Consumo en BT. Sistema: Monofásico 220V 50Hz. ΔV máx: 3% (Art. 4.2.1). Factor seguridad conductor: 125% (Art. 3.1)." },
          { titulo: "3. Resumen de Cargas", contenido: `Potencia total: ${(totalW / 1000).toFixed(2)} kW | Corriente total: ${totalI.toFixed(2)} A | Alimentador: ${alimentador.cal} | Disyuntor: ${disyuntorGen}A | Circuitos: ${calcs.length} | Cumplimiento ΔV: ${calcs.length - errores}/${calcs.length}` },
          { titulo: "4. Tabla de Circuitos", contenido: calcs.map(c => `${c.nombre} | ${c.seccion} | ${c.disyuntor}A | ΔV=${c.caida.toFixed(2)}% | ${c.cumple ? "OK" : "EXCEDE LÍMITE"}`).join("\n") },
          { titulo: "5. Observaciones", contenido: errores > 0 ? `${errores} circuito(s) superan el 3% de caída de tensión. Se recomienda aumentar sección del conductor o reducir longitud del tramo.` : "Todos los circuitos cumplen los límites normativos de caída de tensión." },
        ]}
      />
    </div>
  );
}
