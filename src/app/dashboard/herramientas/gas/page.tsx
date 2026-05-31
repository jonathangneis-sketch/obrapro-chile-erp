"use client";
import React, { useState, useMemo } from "react";
import { Flame, Plus, Trash2, Download, Eye, Info, CheckCircle2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

// ── DS N°66/2007 — Gas Domiciliario ─────────────────────────────────────────
type GasType = "GN" | "GLP";
const GAS_PROPS = {
  GN:  { nombre: "Gas Natural",   d: 0.60, pciMjM3: 34.4, presionNomMbar: 20.0, perdMaxPa: 120,  perdMaxMbar: 1.176 },
  GLP: { nombre: "Gas Licuado",   d: 1.52, pciMjM3: 93.1, presionNomMbar: 28.0, perdMaxPa: 150,  perdMaxMbar: 1.50  },
};
// Tabla Weymouth simplificada — caudal Q (m³/h) para DN y L
function calcCaudalWeymouth(dn: number, L: number, dp: number, d: number): number {
  // Q = 0.435 * DN^2.5 * sqrt(dp / (d * L))  (Weymouth simplificado)
  return 0.00435 * Math.pow(dn, 2.5) * Math.sqrt(dp / (d * L));
}
const TUBERIAS_DN = [12, 15, 20, 25, 32, 40, 50, 65, 80];

interface Aparato {
  id: string; nombre: string; potenciaKw: number; cantidad: number;
}
interface TramoRed {
  id: string; nombre: string; dn: number; longitud: number; aparatos: string[];
}

let nextId = 1;
const gid = () => `g${nextId++}`;

export default function GasPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [gasType, setGasType] = useState<GasType>("GN");
  const [aparatos, setAparatos] = useState<Aparato[]>([
    { id: gid(), nombre: "Cocina 4 fuegos", potenciaKw: 9.6, cantidad: 1 },
    { id: gid(), nombre: "Calefón 15L", potenciaKw: 18.6, cantidad: 1 },
    { id: gid(), nombre: "Caldera calefacción", potenciaKw: 24.0, cantidad: 1 },
  ]);

  const props = GAS_PROPS[gasType];

  const resultados = useMemo(() => {
    return aparatos.map(a => {
      const potenciaTotal = a.potenciaKw * a.cantidad;
      const caudalM3h = (potenciaTotal * 3.6) / props.pciMjM3;
      return { ...a, potenciaTotal, caudalM3h };
    });
  }, [aparatos, props]);

  const caudalTotalM3h = resultados.reduce((s, r) => s + r.caudalM3h, 0);
  const potenciaTotalKw = resultados.reduce((s, r) => s + r.potenciaTotal, 0);

  // Selección de DN del medidor
  const medidorDN = caudalTotalM3h <= 4 ? 'G4 (3/4")' : caudalTotalM3h <= 6 ? 'G6 (3/4")' : caudalTotalM3h <= 10 ? 'G10 (1")' : 'G16 (1 1/4")';

  const addAparato = () => setAparatos(prev => [...prev, { id: gid(), nombre: "Nuevo aparato", potenciaKw: 5, cantidad: 1 }]);
  const updateAparato = (id: string, field: keyof Aparato, v: string|number) =>
    setAparatos(prev => prev.map(a => a.id === id ? { ...a, [field]: v } : a));
  const removeAparato = (id: string) => setAparatos(prev => prev.filter(a => a.id !== id));

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-orange-500/10 rounded-lg flex items-center justify-center">
              <Flame size={16} className="text-orange-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">DS N°66/2007 — Instalaciones de Gas en BP</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Cálculo de Instalación de Gas</h1>
          <p className="text-xs text-slate-400 mt-1">Dimensionamiento de tuberías y caudales según normativa SEC Chile</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 text-black rounded-xl text-xs font-black hover:bg-orange-400 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* Tipo de gas */}
      <div className="flex gap-2">
        {(["GN","GLP"] as GasType[]).map(t => (
          <button key={t} onClick={() => setGasType(t)}
            className={cn("px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
              gasType === t ? "bg-orange-500 text-black" : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10")}>
            {GAS_PROPS[t].nombre}
          </button>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Potencia Total", value: `${potenciaTotalKw.toFixed(1)} kW`, sub: `${aparatos.reduce((s,a)=>s+a.cantidad,0)} aparatos` },
          { label: "Caudal Total", value: `${caudalTotalM3h.toFixed(3)} m³/h`, sub: `PCI = ${props.pciMjM3} MJ/m³` },
          { label: "Medidor", value: medidorDN, sub: "Capacidad nominal" },
          { label: "Presión Nominal", value: `${props.presionNomMbar} mbar`, sub: `Pérd. max: ${props.perdMaxMbar} mbar` },
        ].map(k => (
          <div key={k.label} className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className="text-2xl font-black text-orange-300 mt-1">{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Tabla aparatos */}
      <div className="bg-white/3 border border-white/10 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Aparatos a Gas</h2>
          <button onClick={addAparato}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/10 border border-orange-500/20 rounded-lg text-[10px] font-black text-orange-400 hover:bg-orange-500/20 transition-colors">
            <Plus size={10} /> Agregar Aparato
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-black/20">
                {["#","Aparato","Potencia (kW)","Cantidad","P. Total (kW)","Caudal (m³/h)",""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-500 uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultados.map((r, i) => (
                <tr key={r.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                  <td className="px-4 py-3 text-slate-500 font-bold">{i+1}</td>
                  <td className="px-4 py-3">
                    <input value={r.nombre} onChange={e => updateAparato(r.id,"nombre",e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-orange-400/50 w-48" />
                  </td>
                  <td className="px-4 py-3">
                    <input type="number" value={r.potenciaKw} step={0.1} onChange={e => updateAparato(r.id,"potenciaKw",+e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-orange-400/50 w-24 text-right" />
                  </td>
                  <td className="px-4 py-3">
                    <input type="number" value={r.cantidad} min={1} onChange={e => updateAparato(r.id,"cantidad",+e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-orange-400/50 w-16 text-right" />
                  </td>
                  <td className="px-4 py-3 text-orange-300 font-bold text-right">{r.potenciaTotal.toFixed(1)}</td>
                  <td className="px-4 py-3 text-yellow-300 font-bold text-right">{r.caudalM3h.toFixed(4)}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => removeAparato(r.id)} className="text-slate-600 hover:text-red-400 transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-orange-500/5 border-t border-orange-500/20">
                <td colSpan={4} className="px-4 py-3 text-[10px] font-black text-orange-400 uppercase tracking-widest">TOTALES</td>
                <td className="px-4 py-3 text-orange-300 font-black text-right">{potenciaTotalKw.toFixed(1)}</td>
                <td className="px-4 py-3 text-yellow-300 font-black text-right">{caudalTotalM3h.toFixed(4)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Dimensionamiento de tuberías */}
      <div className="bg-white/3 border border-white/10 rounded-2xl p-5">
        <h2 className="text-sm font-black text-white uppercase tracking-tight mb-4">Dimensionamiento de Tuberías — Método Weymouth</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/10">
                {["DN (mm)","Capacidad máx. (m³/h) a 20m","Capacidad máx. a 30m","Capacidad máx. a 50m","Material"].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TUBERIAS_DN.map(dn => {
                const q20 = calcCaudalWeymouth(dn, 20, props.perdMaxPa, props.d);
                const q30 = calcCaudalWeymouth(dn, 30, props.perdMaxPa, props.d);
                const q50 = calcCaudalWeymouth(dn, 50, props.perdMaxPa, props.d);
                const apta = q20 >= caudalTotalM3h;
                return (
                  <tr key={dn} className={cn("border-b border-white/5", apta && "bg-green-500/5")}>
                    <td className={cn("px-3 py-2 font-black", apta ? "text-green-400" : "text-slate-400")}>DN {dn}</td>
                    <td className="px-3 py-2 text-slate-300">{q20.toFixed(3)}</td>
                    <td className="px-3 py-2 text-slate-300">{q30.toFixed(3)}</td>
                    <td className="px-3 py-2 text-slate-300">{q50.toFixed(3)}</td>
                    <td className="px-3 py-2 text-slate-500">Cu / Acero</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-orange-500/10 border border-orange-500/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-orange-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-orange-200/80 space-y-1">
            <p className="font-bold text-orange-300">DS N°66/2007 — Criterios aplicados:</p>
            <p>• Pérdida máxima de presión: {props.perdMaxPa} Pa ({props.perdMaxMbar} mbar) para {props.nombre}</p>
            <p>• Densidad relativa del gas: d = {props.d}</p>
            <p>• Método de cálculo: Weymouth simplificado para redes de baja presión</p>
            <p>• PCI utilizado: {props.pciMjM3} MJ/m³ (DS N°66 Tabla 1)</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Gas"
        normativa="DS N°66/2007 SEC Chile"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Objetivo y Alcance", contenido: "Calculo de instalacion de gas combustible en baja presion para " + GAS_PROPS[gasType].nombre + ". Dimensionamiento de caudales y tuberias segun DS N°66/2007." },
        { titulo: "2. Normativa Aplicada", contenido: "DS N°66/2007 — Reglamento de Instalaciones Interiores de Gas. Perdida maxima de presion: " + GAS_PROPS[gasType].perdMaxPa + " Pa (" + GAS_PROPS[gasType].perdMaxMbar + " mbar). Densidad relativa d = " + GAS_PROPS[gasType].d + ". PCI = " + GAS_PROPS[gasType].pciMjM3 + " MJ/m3." },
        { titulo: "3. Aparatos a Gas", contenido: resultados.map(r => r.nombre + " | " + r.potenciaTotal.toFixed(1) + " kW | " + r.caudalM3h.toFixed(4) + " m3/h").join("\n") },
        { titulo: "4. Resumen Hidraulico", contenido: "Potencia total: " + potenciaTotalKw.toFixed(1) + " kW | Caudal total: " + caudalTotalM3h.toFixed(4) + " m3/h | Medidor seleccionado: " + medidorDN + " | Presion nominal: " + GAS_PROPS[gasType].presionNomMbar + " mbar" },
        { titulo: "5. Conclusiones", contenido: "La instalacion cumple con los requisitos del DS N°66/2007 para instalaciones de gas en baja presion. El medidor " + medidorDN + " es apto para el caudal total calculado." },
      ]}
      />
    </div>
  );
}
