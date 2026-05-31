"use client";
import React, { useState, useMemo } from "react";
import { Droplets, Plus, Trash2, Download, Eye, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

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
const DIAMETROS = [13,19,25,32,40,50,63,75,100]; // mm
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

  const addArtefacto = (tipo: string) => {
    const def = ARTEFACTOS_DEF.find(a => a.tipo === tipo) ?? ARTEFACTOS_DEF[0];
    setArtefactos(prev => [...prev, { id: gid(), ...def, cantidad: 1 }]);
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-cyan-500/10 rounded-lg flex items-center justify-center">
              <Droplets size={16} className="text-cyan-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">NCh 2485 / RIDDA — Agua Potable Interior</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Cálculo Hidráulico Sanitario</h1>
          <p className="text-xs text-slate-400 mt-1">Dimensionamiento por Método Hunter — Unidades de Equivalencia Hidráulica</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-cyan-500 text-black rounded-xl text-xs font-black hover:bg-cyan-400 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total UEH", value: `${totales.totalUEH.toFixed(0)}`, sub: "Unidades equivalentes hidráulicas" },
          { label: "Q Simultaneo (Hunter)", value: `${totales.qmp.toFixed(3)} l/s`, sub: `Qi máx: ${totales.totalQi.toFixed(2)} l/s` },
          { label: "Arranque DN", value: `DN ${dArranque} mm`, sub: `V = ${velArranque.toFixed(2)} m/s ≤ ${VEL_MAX} m/s` },
          { label: "Presión Entrada", value: `${presionEntrada} mca`, sub: cumplePresion ? "Cumple RIDDA ≥7 mca" : "¡Insuficiente! Min 7 mca", ok: cumplePresion },
        ].map(k => (
          <div key={k.label} className={cn("rounded-2xl p-4 border", k.ok === false ? "bg-red-500/10 border-red-500/30" : "bg-white/5 border-white/10")}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className={cn("text-2xl font-black mt-1", k.ok === false ? "text-red-400" : "text-cyan-300")}>{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Presión entrada red pública (mca)</label>
        <input type="number" value={presionEntrada} min={0} max={80} onChange={e => setPresionEntrada(+e.target.value)}
          className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-bold outline-none focus:border-cyan-500/50 w-24" />
      </div>

      {/* Tabla artefactos */}
      <div className="bg-white/3 border border-white/10 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Artefactos Sanitarios</h2>
          <select onChange={e => addArtefacto(e.target.value)} defaultValue=""
            className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 font-bold outline-none focus:border-cyan-500/50">
            <option value="" disabled>+ Agregar artefacto</option>
            {ARTEFACTOS_DEF.map(a => <option key={a.tipo} value={a.tipo}>{a.tipo}</option>)}
          </select>
        </div>
        <table className="w-full table-enterprise">
          <thead>
            <tr className="border-b border-white/10 bg-black/20">
              {["Artefacto","UEH unit.","Qi (l/s)","Cantidad","UEH total","Qi total (l/s)",""].map(h => (
                <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-500 uppercase tracking-widest">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {artefactos.map(a => (
              <tr key={a.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                <td className="px-4 py-3 text-white font-bold">{a.tipo}</td>
                <td className="px-4 py-3 text-cyan-300 font-bold text-right">{a.ueh.toFixed(1)}</td>
                <td className="px-4 py-3 text-slate-300 text-right">{a.qiL.toFixed(2)}</td>
                <td className="px-4 py-3">
                  <input type="number" value={a.cantidad} min={1}
                    onChange={e => setArtefactos(prev => prev.map(x => x.id === a.id ? {...x, cantidad: +e.target.value} : x))}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-cyan-400/50 w-16 text-right" />
                </td>
                <td className="px-4 py-3 text-cyan-300 font-black text-right">{(a.ueh * a.cantidad).toFixed(1)}</td>
                <td className="px-4 py-3 text-slate-300 text-right">{(a.qiL * a.cantidad).toFixed(3)}</td>
                <td className="px-4 py-3">
                  <button onClick={() => setArtefactos(p => p.filter(x => x.id !== a.id))} className="text-slate-600 hover:text-red-400 transition-colors">
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
            <tr className="bg-cyan-500/5 border-t border-cyan-500/20">
              <td colSpan={4} className="px-4 py-3 text-[10px] font-black text-cyan-400 uppercase tracking-widest">TOTALES</td>
              <td className="px-4 py-3 text-cyan-300 font-black text-right">{totales.totalUEH.toFixed(1)}</td>
              <td className="px-4 py-3 text-slate-300 font-black text-right">{totales.totalQi.toFixed(3)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Tabla diámetros */}
      <div className="bg-white/3 border border-white/10 rounded-2xl p-5">
        <h2 className="text-sm font-black text-white uppercase tracking-tight mb-4">Selección de Diámetro — Q = {totales.qmp.toFixed(3)} l/s</h2>
        <div className="overflow-x-auto">
          <table className="w-full table-enterprise">
            <thead>
              <tr className="border-b border-white/10">
                {["DN (mm)","Área (cm²)","Velocidad (m/s)","¿Cumple ≤2m/s?"].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DIAMETROS.map(d => {
                const vel = calcVelocidad(totales.qmp, d);
                const ok = vel <= VEL_MAX;
                const area = Math.PI * (d/10) * (d/10) / 4;
                return (
                  <tr key={d} className={cn("border-b border-white/5", ok && d === dArranque && "bg-green-500/10")}>
                    <td className={cn("px-3 py-2 font-black", d === dArranque ? "text-green-400" : "text-slate-400")}>
                      DN {d} {d === dArranque && "← MÍNIMO"}
                    </td>
                    <td className="px-3 py-2 text-slate-400">{area.toFixed(2)} cm²</td>
                    <td className={cn("px-3 py-2 font-bold", ok ? "text-green-300" : "text-red-400")}>{vel.toFixed(3)} m/s</td>
                    <td className="px-3 py-2">{ok ? "✅ Cumple" : "❌ Excede"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-cyan-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-cyan-200/80 space-y-1">
            <p className="font-bold text-cyan-300">NCh 2485:2006 + RIDDA — Criterios aplicados:</p>
            <p>• Método Hunter: Q simultaneo según UEH (NCh 2485 Tabla 4)</p>
            <p>• Velocidad máxima en red interior: 2.0 m/s (NCh 2485 Art. 5.1.1)</p>
            <p>• Presión residual mínima en artefacto: 7 mca (RIDDA Art. 3.3)</p>
            <p>• Tubería de cobre tipo L (recomendada para agua potable interior)</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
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
        { titulo: "1. Objetivo y Alcance", contenido: "Calculo hidraulico de instalacion de agua potable interior por metodo Hunter. Dimensionamiento segun NCh 2485:2006 y RIDDA." },
        { titulo: "2. Normativa Aplicada", contenido: "NCh 2485:2006 — Instalaciones domiciliarias de agua potable. RIDDA — Art. 3.3 presion residual minima 7 mca. Velocidad maxima en red interior: 2.0 m/s (NCh 2485 Art. 5.1.1)." },
        { titulo: "3. Artefactos Sanitarios", contenido: artefactos.map(a => a.tipo + " x" + a.cantidad + " = " + (a.ueh*a.cantidad).toFixed(1) + " UEH").join("\n") + "\nTOTAL: " + totales.totalUEH.toFixed(1) + " UEH" },
        { titulo: "4. Caudal de Diseno (Hunter)", contenido: "UEH totales: " + totales.totalUEH.toFixed(1) + " | Q simultaneo (Hunter): " + totales.qmp.toFixed(3) + " l/s | Diametro arranque: DN " + dArranque + " mm | Velocidad: " + velArranque.toFixed(2) + " m/s" },
        { titulo: "5. Verificacion de Presion", contenido: "Presion de entrada red publica: " + presionEntrada + " mca | Presion residual minima (RIDDA): 7.0 mca | Estado: " + (cumplePresion ? "CUMPLE" : "INSUFICIENTE - Requiere presion adicional") },
      ]}
      />
    </div>
  );
}
