/* eslint-disable prefer-const */
"use client";
import React, { useState, useMemo } from "react";
import { Mountain, Download, Eye, Info, CheckCircle2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

// NCh 1508 / Manual de Carreteras Vol.5 / NCh 1534
const CLASIFICACION_USCS = [
  { simbolo: "GW", nombre: "Grava bien gradada", cbr_min: 60, capacidad: 150 },
  { simbolo: "GP", nombre: "Grava mal gradada",  cbr_min: 35, capacidad: 100 },
  { simbolo: "GM", nombre: "Grava limosa",        cbr_min: 25, capacidad: 80  },
  { simbolo: "GC", nombre: "Grava arcillosa",     cbr_min: 20, capacidad: 60  },
  { simbolo: "SW", nombre: "Arena bien gradada",  cbr_min: 20, capacidad: 50  },
  { simbolo: "SP", nombre: "Arena mal gradada",   cbr_min: 10, capacidad: 40  },
  { simbolo: "SM", nombre: "Arena limosa",        cbr_min: 8,  capacidad: 30  },
  { simbolo: "SC", nombre: "Arena arcillosa",     cbr_min: 5,  capacidad: 25  },
  { simbolo: "ML", nombre: "Limo baja plasticidad", cbr_min: 3, capacidad: 15 },
  { simbolo: "CL", nombre: "Arcilla baja plasticidad", cbr_min: 2, capacidad: 10 },
  { simbolo: "MH", nombre: "Limo alta plasticidad",    cbr_min: 1, capacidad: 8  },
  { simbolo: "CH", nombre: "Arcilla alta plasticidad", cbr_min: 1, capacidad: 6  },
];

export default function MecanicaSuelosPage({ params }: { params: { id: string } }) {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [ll, setLl] = useState("35");
  const [lp, setLp] = useState("18");
  const [suelo, setSuelo] = useState("CL");
  const [cohesion, setCohesion] = useState("25");      // kPa
  const [friccion, setFriccion] = useState("22");      // grados
  const [profCimentacion, setProfCimentacion] = useState("1.0"); // m
  const [anchoCim, setAnchoCim] = useState("1.20");    // m
  const [densidad, setDensidad] = useState("1800");    // kg/m³
  const [densidadMax, setDensidadMax] = useState("1850");
  const [humedadOpt, setHumedadOpt] = useState("14");
  const [humedadCampo, setHumedadCampo] = useState("13.5");
  const [densidadCampo, setDensidadCampo] = useState("1780");

  const resultados = useMemo(() => {
    const llN = parseFloat(ll) || 0;
    const lpN = parseFloat(lp) || 0;
    const ip = llN - lpN;
    const c = parseFloat(cohesion) || 0;
    const phi = parseFloat(friccion) || 0;
    const Df = parseFloat(profCimentacion) || 1;
    const B = parseFloat(anchoCim) || 1;
    const gamma = parseFloat(densidad) || 1800;
    const gammaKn = gamma / 1000 * 9.81;
    const phiRad = phi * Math.PI / 180;

    // Factores de capacidad de carga — Terzaghi
    const Nq = Math.exp(Math.PI * Math.tan(phiRad)) * Math.pow(Math.tan(Math.PI/4 + phiRad/2), 2);
    const Nc = phi > 0 ? (Nq - 1) / Math.tan(phiRad) : 5.14;
    const Ngamma = 2 * (Nq + 1) * Math.tan(phiRad);

    // Capacidad de carga última (Terzaghi cimentación corrida)
    const qu = c * Nc + gammaKn * Df * Nq + 0.5 * gammaKn * B * Ngamma;
    const qadm = qu / 3; // FS = 3

    // Compactación
    const dMax = parseFloat(densidadMax) || 1;
    const dCampo = parseFloat(densidadCampo) || 1;
    const compactacion = dCampo / dMax * 100;
    const cumpleComp = compactacion >= 95;

    // IP clasificación
    let clasificacion = ip > 17 ? "Alta plasticidad (CH/MH)" : ip > 7 ? "Media plasticidad (CL/ML)" : ip >= 0 ? "Baja/no plástico" : "N/A";

    return { ip, qu: qu.toFixed(1), qadm: qadm.toFixed(1), Nc: Nc.toFixed(2), Nq: Nq.toFixed(2), Ngamma: Ngamma.toFixed(2), compactacion: compactacion.toFixed(1), cumpleComp, clasificacion };
  }, [ll, lp, cohesion, friccion, profCimentacion, anchoCim, densidad, densidadMax, densidadCampo]);

  const sueloInfo = CLASIFICACION_USCS.find(s => s.simbolo === suelo);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-amber-700/20 rounded-lg flex items-center justify-center">
              <Mountain size={16} className="text-amber-600" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">NCh 1508 / NCh 1534 — Mecánica de Suelos</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Planilla Mecánica de Suelos</h1>
          <p className="text-xs text-slate-400 mt-1">Capacidad de carga admisible · Límites de Atterberg · Compactación</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-amber-600 text-black rounded-xl text-xs font-black hover:bg-amber-500 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Capacidad Admisible", value: `${resultados.qadm} kPa`, sub: "FS = 3.0 (Terzaghi)", ok: true },
          { label: "Capacidad Última", value: `${resultados.qu} kPa`, sub: `Nc=${resultados.Nc} Nq=${resultados.Nq}`, ok: true },
          { label: "IP del Suelo", value: `${resultados.ip.toFixed(0)}%`, sub: resultados.clasificacion, ok: true },
          { label: "Compactación", value: `${resultados.compactacion}%`, sub: resultados.cumpleComp ? "Cumple ≥95% PN" : "Insuficiente <95%", ok: resultados.cumpleComp },
        ].map(k => (
          <div key={k.label} className={cn("rounded-2xl p-4 border", !k.ok ? "bg-red-500/10 border-red-500/30" : "bg-white/5 border-white/10")}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className={cn("text-2xl font-black mt-1", !k.ok ? "text-red-400" : "text-amber-300")}>{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Clasificación */}
        <div className="bg-white/3 border border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Clasificación USCS</h2>
          <div>
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Tipo de suelo</label>
            <select value={suelo} onChange={e => setSuelo(e.target.value)}
              className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50">
              {CLASIFICACION_USCS.map(s => <option key={s.simbolo} value={s.simbolo}>{s.simbolo} — {s.nombre}</option>)}
            </select>
          </div>
          {sueloInfo && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-white/5">
                <span className="text-slate-500">Capacidad referencial</span>
                <span className="text-amber-300 font-bold">{sueloInfo.capacidad} kPa</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-white/5">
                <span className="text-slate-500">CBR mínimo</span>
                <span className="text-amber-300 font-bold">{sueloInfo.cbr_min}%</span>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {[["Límite Líquido LL (%)", ll, setLl], ["Límite Plástico LP (%)", lp, setLp]].map(([label, val, set]) => (
              <div key={label as string}>
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label as string}</label>
                <input type="number" value={val as string} onChange={e => (set as (v: string)=>void)(e.target.value)}
                  className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50" />
              </div>
            ))}
          </div>
          <div className="bg-amber-500/10 rounded-xl p-3 text-xs">
            <p className="text-amber-300 font-black">IP = LL - LP = {resultados.ip.toFixed(0)}%</p>
            <p className="text-amber-200/70 mt-1">{resultados.clasificacion}</p>
          </div>
        </div>

        {/* Capacidad de carga */}
        <div className="bg-white/3 border border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Capacidad de Carga — Terzaghi</h2>
          {[
            ["Cohesión c (kPa)", cohesion, setCohesion],
            ["Ángulo fricción φ (°)", friccion, setFriccion],
            ["Prof. cimentación Df (m)", profCimentacion, setProfCimentacion],
            ["Ancho cimentación B (m)", anchoCim, setAnchoCim],
            ["Densidad suelo (kg/m³)", densidad, setDensidad],
          ].map(([label, val, set]) => (
            <div key={label as string}>
              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label as string}</label>
              <input type="number" value={val as string} step="0.01" onChange={e => (set as (v: string)=>void)(e.target.value)}
                className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50" />
            </div>
          ))}
          <div className="bg-white/5 rounded-xl p-3 text-xs space-y-1">
            <div className="flex justify-between"><span className="text-slate-500">Nc</span><span className="text-white font-bold">{resultados.Nc}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Nq</span><span className="text-white font-bold">{resultados.Nq}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Nγ</span><span className="text-white font-bold">{resultados.Ngamma}</span></div>
            <div className="flex justify-between border-t border-white/10 pt-1 mt-1"><span className="text-slate-400">qu</span><span className="text-amber-300 font-black">{resultados.qu} kPa</span></div>
            <div className="flex justify-between"><span className="text-slate-400">qadm (FS=3)</span><span className="text-green-400 font-black">{resultados.qadm} kPa</span></div>
          </div>
        </div>

        {/* Compactación */}
        <div className="bg-white/3 border border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Control de Compactación — Proctor</h2>
          {[
            ["Densidad máx. Proctor (kg/m³)", densidadMax, setDensidadMax],
            ["Humedad óptima (%)", humedadOpt, setHumedadOpt],
            ["Densidad en campo (kg/m³)", densidadCampo, setDensidadCampo],
            ["Humedad en campo (%)", humedadCampo, setHumedadCampo],
          ].map(([label, val, set]) => (
            <div key={label as string}>
              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label as string}</label>
              <input type="number" value={val as string} step="0.1" onChange={e => (set as (v: string)=>void)(e.target.value)}
                className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50" />
            </div>
          ))}
          <div className={cn("rounded-xl p-4 text-center", resultados.cumpleComp ? "bg-green-500/10 border border-green-500/20" : "bg-red-500/10 border border-red-500/20")}>
            <p className="text-3xl font-black text-white">{resultados.compactacion}%</p>
            <p className={cn("text-xs font-black uppercase tracking-widest mt-1", resultados.cumpleComp ? "text-green-400" : "text-red-400")}>
              {resultados.cumpleComp ? "✓ Cumple NCh 1534 ≥95% PN" : "✗ Insuficiente — Recompactar"}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-amber-700/10 border border-amber-700/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-amber-200/70 space-y-1">
            <p className="font-bold text-amber-400">Normativa aplicada:</p>
            <p>• NCh 1508:2008 — Geotecnia: Muestreo de suelos (exploración)</p>
            <p>• NCh 1534/1:2009 — Proctor Normal · NCh 1534/2:2009 — Proctor Modificado</p>
            <p>• Terzaghi (1943) — Capacidad de carga cimentación corrida · FS = 3.0</p>
            <p>• Manual de Carreteras Vol.5 — Clasificación USCS y CBR referencial</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Mecanica de Suelos"
        normativa="NCh 1508 / NCh 1534 / Terzaghi"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Descripcion del Proyecto", contenido: "Planilla de mecanica de suelos. Clasificacion USCS: " + suelo + " — " + (CLASIFICACION_USCS.find(s=>s.simbolo===suelo)?.nombre??"") + ". Profundidad de cimentacion: " + profCimentacion + " m." },
        { titulo: "2. Limites de Atterberg", contenido: "Limite Liquido (LL): " + ll + "% | Limite Plastico (LP): " + lp + "% | Indice de Plasticidad: " + resultados.ip.toFixed(0) + "% | Clasificacion plasticidad: " + resultados.clasificacion },
        { titulo: "3. Capacidad de Carga (Terzaghi)", contenido: "Cohesion c: " + cohesion + " kPa | Friccion fi: " + friccion + "° | Nc=" + resultados.Nc + " Nq=" + resultados.Nq + " Ng=" + resultados.Ngamma + " | Capacidad ultima qu=" + resultados.qu + " kPa | Capacidad admisible qadm=" + resultados.qadm + " kPa (FS=3.0)" },
        { titulo: "4. Control de Compactacion", contenido: "Densidad maxima Proctor: " + densidadMax + " kg/m3 | Densidad en campo: " + densidadCampo + " kg/m3 | Compactacion: " + resultados.compactacion + "% | " + (resultados.cumpleComp ? "CUMPLE NCh 1534 (>=95% PN)" : "INSUFICIENTE - Recompactar") },
        { titulo: "5. Conclusion", contenido: "Capacidad admisible del suelo: " + resultados.qadm + " kPa. Clasificacion " + suelo + ". Compactacion " + resultados.compactacion + "%. " + (resultados.cumpleComp ? "Cumple todos los requisitos normativos." : "Se requiere recompactacion del terreno.") },
      ]}
      />
    </div>
  );
}
