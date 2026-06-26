"use client";
import React, { useState, useMemo } from "react";
import { Waves, Download, Eye, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

// RIDDA / DS N°70 — Alcantarillado · NCh 1105 — Redes exteriores AP
const PENDIENTES_MIN = { PVC: 0.5, HA: 0.3, PEAD: 0.5 };
const VEL_MIN = 0.6; const VEL_MAX_GRAV = 3.0; // m/s
const DIAMETROS_ALC = [100,150,200,250,300,400,500];

// Manning: Q = (1/n) * A * R^(2/3) * S^(1/2)
const N_MANNING: Record<string,number> = { PVC: 0.009, HA: 0.012, PEAD: 0.010 };
function manningQ(dn: number, S: number, material: string): number {
  const n = N_MANNING[material] ?? 0.012;
  const r = dn / 1000 / 4; // radio hidráulico sección llena
  const A = Math.PI * Math.pow(dn/1000, 2) / 4;
  return (1/n) * A * Math.pow(r, 2/3) * Math.pow(S/100, 1/2);
}

interface ColectorTramo { id: string; nombre: string; longitud: number; pendiente: number; dn: number; material: string; }
let nid = 1; const gid = () => `a${nid++}`;

export default function AguaAlcantarilladoPage({ params }: { params: { id: string } }) {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [tramos, setTramos] = useState<ColectorTramo[]>([
    { id: gid(), nombre: "Colector principal A-B", longitud: 45, pendiente: 1.5, dn: 200, material: "PVC" },
    { id: gid(), nombre: "Ramal lateral C", longitud: 22, pendiente: 2.0, dn: 150, material: "PVC" },
  ]);
  const [dotacion, setDotacion] = useState("200"); // l/hab/día
  const [habitantes, setHabitantes] = useState("40");
  const [coefPunta, setCoefPunta] = useState("2.5");

  const hidro = useMemo(() => {
    const Q_med = (parseFloat(dotacion)*parseFloat(habitantes)) / 86400; // l/s
    const Q_punta = Q_med * parseFloat(coefPunta);
    return { Q_med: Q_med.toFixed(3), Q_punta: Q_punta.toFixed(3) };
  }, [dotacion, habitantes, coefPunta]);

  const tramosCalc = useMemo(() => tramos.map(t => {
    const Qcap = manningQ(t.dn, t.pendiente, t.material) * 1000;
    const vel = Qcap / (Math.PI * Math.pow(t.dn/1000,2)/4) / 1000;
    const cumple = t.pendiente >= PENDIENTES_MIN[t.material as keyof typeof PENDIENTES_MIN] && vel >= VEL_MIN && vel <= VEL_MAX_GRAV;
    return { ...t, Qcap: Qcap.toFixed(2), vel: vel.toFixed(2), cumple };
  }), [tramos]);

  const update = (id: string, f: keyof ColectorTramo, v: string|number) =>
    setTramos(p => p.map(t => t.id === id ? {...t, [f]: v} : t));

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-blue-900/30 rounded-lg flex items-center justify-center">
              <Waves size={16} className="text-blue-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">RIDDA · DS N°70 · NCh 1105 — A&A</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Agua Potable y Alcantarillado</h1>
          <p className="text-xs text-slate-400 mt-1">Dimensionamiento de colectores y redes exteriores · Método Manning</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black hover:bg-blue-500 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Caudal Medio", value: `${hidro.Q_med} l/s`, sub: `${dotacion} l/hab/día × ${habitantes} hab` },
          { label: "Caudal de Punta", value: `${hidro.Q_punta} l/s`, sub: `Cp = ${coefPunta}` },
          { label: "Tramos OK", value: `${tramosCalc.filter(t=>t.cumple).length}/${tramos.length}`, sub: "Cumple velocidad y pendiente" },
          { label: "Método", value: "Manning", sub: "Flujo a superficie libre" },
        ].map(k => (
          <div key={k.label} className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className="text-2xl font-black text-blue-300 mt-1">{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[["Dotación (l/hab/día)", dotacion, setDotacion], ["N° Habitantes", habitantes, setHabitantes], ["Coef. Punta Cp", coefPunta, setCoefPunta]].map(([l,v,s]) => (
          <div key={l as string}>
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{l as string}</label>
            <input type="number" value={v as string} step="0.1" onChange={e => (s as (x:string)=>void)(e.target.value)}
              className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50" />
          </div>
        ))}
      </div>

      <div className="bg-white/3 border border-white/10 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Tramos de Colector</h2>
          <button onClick={() => setTramos(p => [...p, { id: gid(), nombre: `Tramo ${p.length+1}`, longitud: 30, pendiente: 1.0, dn: 150, material: "PVC" }])}
            className="px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-lg text-[10px] font-black text-blue-400 hover:bg-blue-500/20 transition-colors">
            + Agregar Tramo
          </button>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-white/10 bg-black/20">
              {["Tramo","Long. (m)","Pend. (%)","DN (mm)","Material","Q cap. (l/s)","Vel. (m/s)","Cumple",""].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tramosCalc.map(t => (
              <tr key={t.id} className={cn("border-b border-white/5 hover:bg-white/3", !t.cumple && "bg-red-500/5")}>
                <td className="px-3 py-3">
                  <input value={t.nombre} onChange={e => update(t.id,"nombre",e.target.value)}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-36" />
                </td>
                <td className="px-3 py-3">
                  <input type="number" value={t.longitud} onChange={e => update(t.id,"longitud",+e.target.value)}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-16 text-right" />
                </td>
                <td className="px-3 py-3">
                  <input type="number" value={t.pendiente} step="0.1" onChange={e => update(t.id,"pendiente",+e.target.value)}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-16 text-right" />
                </td>
                <td className="px-3 py-3">
                  <select value={t.dn} onChange={e => update(t.id,"dn",+e.target.value)}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none">
                    {DIAMETROS_ALC.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </td>
                <td className="px-3 py-3">
                  <select value={t.material} onChange={e => update(t.id,"material",e.target.value)}
                    className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none">
                    {Object.keys(N_MANNING).map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </td>
                <td className="px-3 py-3 text-blue-300 font-bold text-right">{t.Qcap}</td>
                <td className={cn("px-3 py-3 font-bold text-right", parseFloat(t.vel)<VEL_MIN||parseFloat(t.vel)>VEL_MAX_GRAV ? "text-red-400" : "text-green-400")}>{t.vel}</td>
                <td className="px-3 py-3 text-lg">{t.cumple ? "✅" : "❌"}</td>
                <td className="px-3 py-3">
                  <button onClick={() => setTramos(p => p.filter(x => x.id !== t.id))} className="text-slate-600 hover:text-red-400 transition-colors text-[10px]">✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-blue-900/20 border border-blue-900/30 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-blue-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-blue-200/70 space-y-1">
            <p className="font-bold text-blue-300">Normativa aplicada:</p>
            <p>• RIDDA — Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado</p>
            <p>• DS N°70/2013 MINSAL — Reglamento para sistemas de tratamiento de aguas servidas</p>
            <p>• Manning: PVC n=0.009 · HA n=0.012 · Vel. mín: 0.6 m/s · Vel. máx: 3.0 m/s</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Agua y Alcantarillado"
        normativa="RIDDA / DS N°70 / Manning"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Descripcion del Proyecto", contenido: "Diseno de red de alcantarillado. Poblacion: " + habitantes + " hab. Dotacion: " + dotacion + " l/hab/dia. Coeficiente de punta: " + coefPunta + "." },
        { titulo: "2. Caudales de Diseno", contenido: "Caudal medio: " + hidro.Q_med + " l/s | Caudal de punta: " + hidro.Q_punta + " l/s | Metodo: Manning flujo a superficie libre." },
        { titulo: "3. Tramos de Colector", contenido: tramosCalc.map(t => t.nombre + " | DN" + t.dn + " " + t.material + " | S=" + t.pendiente + "% | V=" + t.vel + " m/s | Qcap=" + t.Qcap + " l/s | " + (t.cumple?"OK":"REVISAR")).join("\n") },
        { titulo: "4. Verificacion Normativa", contenido: tramosCalc.filter(t=>!t.cumple).length === 0 ? "Todos los tramos cumplen velocidad minima 0.6 m/s y pendiente minima segun RIDDA." : tramosCalc.filter(t=>!t.cumple).length + " tramo(s) requieren revision de pendiente o diametro." },
        { titulo: "5. Conclusion", contenido: "Red de alcantarillado disenada para " + habitantes + " habitantes. Caudal de punta: " + hidro.Q_punta + " l/s. Cumplimiento general: " + tramosCalc.filter(t=>t.cumple).length + "/" + tramosCalc.length + " tramos OK." },
      ]}
      />
    </div>
  );
}
