"use client";
import React, { useState, useMemo } from "react";
import { BarChart3, Download, Eye, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

// NCh 433:1996 mod.2009 — Sismo · NCh 430:2008 — Hormigón Armado
const ZONAS_SISMICAS = [
  { zona: 1, ao: 0.20, descripcion: "Zona de menor sismicidad (extremo norte)" },
  { zona: 2, ao: 0.30, descripcion: "Zona de sismicidad moderada" },
  { zona: 3, ao: 0.40, descripcion: "Zona de mayor sismicidad (centro-sur)" },
];
const TIPOS_SUELO = [
  { tipo: "A", descripcion: "Roca o suelo cementado", S: 0.9, To: 0.15, Tp: 0.30 },
  { tipo: "B", descripcion: "Roca blanda / suelo muy denso", S: 1.0, To: 0.20, Tp: 0.50 },
  { tipo: "C", descripcion: "Suelo denso / medianamente denso", S: 1.05, To: 0.25, Tp: 0.80 },
  { tipo: "D", descripcion: "Suelo blando o medianamente rígido", S: 1.20, To: 0.30, Tp: 1.20 },
  { tipo: "E", descripcion: "Suelo muy blando", S: 1.30, To: 0.40, Tp: 2.00 },
];
const USOS = [
  { categoria: "I",   I: 0.6, descripcion: "Instalaciones menores" },
  { categoria: "II",  I: 1.0, descripcion: "Edificios de uso normal (viviendas)" },
  { categoria: "III", I: 1.2, descripcion: "Servicios esenciales" },
  { categoria: "IV",  I: 1.4, descripcion: "Infraestructura crítica" },
];
const R_SISTEMAS = [
  { sistema: "Muros HA", R: 7, descripcion: "Muros de Hormigón Armado" },
  { sistema: "Marcos HA", R: 5, descripcion: "Marcos de Hormigón Armado" },
  { sistema: "Muros Alb.", R: 5, descripcion: "Muros de Albañilería Confinada" },
  { sistema: "Marcos Acero", R: 6, descripcion: "Marcos de Acero" },
];

export default function EstructuralPage({ params }: { params: { id: string } }) {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [zona, setZona] = useState(3);
  const [tipoSuelo, setTipoSuelo] = useState("C");
  const [uso, setUso] = useState("II");
  const [sistema, setSistema] = useState("Muros HA");
  const [T, setT] = useState("0.3");       // Período estructural (s)
  const [peso, setPeso] = useState("5000"); // kN
  // Viga - NCh 430
  const [fck, setFck] = useState("25");   // MPa
  const [fy, setFy] = useState("420");    // MPa
  const [b, setB] = useState("30");       // cm
  const [d, setD] = useState("50");       // cm
  const [Mu, setMu] = useState("150");    // kN·m

  const sismo = useMemo(() => {
    const zonaInfo = ZONAS_SISMICAS.find(z => z.zona === zona)!;
    const sueloInfo = TIPOS_SUELO.find(s => s.tipo === tipoSuelo)!;
    const usoInfo = USOS.find(u => u.categoria === uso)!;
    const sistemaInfo = R_SISTEMAS.find(s => s.sistema === sistema)!;
    const Tn = parseFloat(T) || 0.3;
    const W = parseFloat(peso) || 1000;

    // Espectro de diseño NCh 433 — Sa(T)
    const ao = zonaInfo.ao;
    const S = sueloInfo.S;
    const To = sueloInfo.To;
    const Tp = sueloInfo.Tp;
    const I = usoInfo.I;
    const R = sistemaInfo.R;

    let Sa: number;
    if (Tn <= To) {
      Sa = ao * S * (1 + (2.5 - 1) * Tn / To);
    } else if (Tn <= Tp) {
      Sa = ao * S * 2.5;
    } else {
      Sa = ao * S * 2.5 * (Tp / Tn);
    }

    const Cd = Sa * I / R;
    const Qmin = 0.05 * W; // Cortante mínimo NCh 433
    const Q = Math.max(Cd * W, Qmin);
    return { Sa: Sa.toFixed(3), Cd: Cd.toFixed(3), Q: Q.toFixed(0), Qmin: Qmin.toFixed(0) };
  }, [zona, tipoSuelo, uso, sistema, T, peso]);

  const viga = useMemo(() => {
    const fckN = parseFloat(fck) || 25;
    const fyN = parseFloat(fy) || 420;
    const bN = parseFloat(b) / 100 || 0.3; // m
    const dN = parseFloat(d) / 100 || 0.5; // m
    const MuN = parseFloat(Mu) * 1000 || 150000; // N·m
    // a = d - sqrt(d² - 2Mu/(0.85*f'c*b))
    const phi = 0.9;
    const disc = dN * dN - (2 * MuN) / (phi * 0.85 * fckN * 1000 * bN);
    if (disc < 0) return { As: "—", rho: "—", ok: false, msg: "Sección insuficiente" };
    const a = dN - Math.sqrt(disc);
    const As = MuN / (phi * fyN * 1000 * (dN - a / 2)); // m²
    const AsCm2 = As * 10000;
    const rho = As / (bN * dN) * 100;
    const rhoMin = 0.8 * Math.sqrt(fckN) / fyN * 100;
    const rhoMax = 0.5 * 0.85 * 0.85 * fckN / fyN * 100;
    const ok = rho >= rhoMin && rho <= rhoMax;
    return {
      As: AsCm2.toFixed(2), rho: rho.toFixed(3),
      rhoMin: rhoMin.toFixed(3), rhoMax: rhoMax.toFixed(3),
      ok, msg: ok ? "Diseño válido NCh 430" : `Cuantía fuera de rango [${rhoMin.toFixed(3)}% — ${rhoMax.toFixed(3)}%]`
    };
  }, [fck, fy, b, d, Mu]);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-slate-500/20 rounded-lg flex items-center justify-center">
              <BarChart3 size={16} className="text-slate-300" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">NCh 433:1996 mod.2009 · NCh 430:2008</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Planilla Estructural</h1>
          <p className="text-xs text-slate-400 mt-1">Análisis sísmico NCh 433 · Diseño en HA NCh 430 · ACI 318</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-slate-400 text-black rounded-xl text-xs font-black hover:bg-slate-300 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Sa(T) Espectral", value: `${sismo.Sa}g`, sub: "Aceleración de diseño" },
          { label: "Cd Coef. Diseño", value: sismo.Cd, sub: "Sa × I / R" },
          { label: "Cortante Basal Q", value: `${parseFloat(sismo.Q).toLocaleString()} kN`, sub: `Qmín: ${parseFloat(sismo.Qmin).toLocaleString()} kN` },
          { label: "As requerido", value: viga.As !== "—" ? `${viga.As} cm²` : "Rediseñar", sub: viga.msg, ok: viga.ok },
        ].map(k => (
          <div key={k.label} className={cn("rounded-2xl p-4 border", k.ok === false ? "bg-red-500/10 border-red-500/30" : "bg-white/5 border-white/10")}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className={cn("text-2xl font-black mt-1", k.ok === false ? "text-red-400" : "text-slate-200")}>{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sismo */}
        <div className="bg-white/3 border border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Análisis Sísmico — NCh 433</h2>
          {[
            { label: "Zona sísmica", value: zona, options: ZONAS_SISMICAS.map(z => ({ v: z.zona, l: `Zona ${z.zona} — ao=${z.ao}g` })), set: (v: string) => setZona(+v) },
            { label: "Tipo de suelo", value: tipoSuelo, options: TIPOS_SUELO.map(s => ({ v: s.tipo, l: `Tipo ${s.tipo} — ${s.descripcion.slice(0,30)}` })), set: setTipoSuelo },
            { label: "Uso del edificio", value: uso, options: USOS.map(u => ({ v: u.categoria, l: `Cat. ${u.categoria} — ${u.descripcion}` })), set: setUso },
            { label: "Sistema resistente", value: sistema, options: R_SISTEMAS.map(s => ({ v: s.sistema, l: `${s.sistema} (R=${s.R})` })), set: setSistema },
          ].map(f => (
            <div key={f.label}>
              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{f.label}</label>
              <select value={f.value} onChange={e => f.set(e.target.value)}
                className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-slate-400/50">
                {f.options.map(o => <option key={String(o.v)} value={String(o.v)}>{o.l}</option>)}
              </select>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3">
            {[["Período T (s)", T, setT], ["Peso W (kN)", peso, setPeso]].map(([label, val, set]) => (
              <div key={label as string}>
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label as string}</label>
                <input type="number" value={val as string} step="0.01" onChange={e => (set as (v:string)=>void)(e.target.value)}
                  className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-slate-400/50" />
              </div>
            ))}
          </div>
        </div>

        {/* HA viga */}
        <div className="bg-white/3 border border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Diseño Viga HA — NCh 430 / ACI 318</h2>
          {[
            ["f'c (MPa)", fck, setFck, "0.5"],
            ["fy (MPa)", fy, setFy, "1"],
            ["b — ancho (cm)", b, setB, "1"],
            ["d — peralte efectivo (cm)", d, setD, "1"],
            ["Mu — momento último (kN·m)", Mu, setMu, "1"],
          ].map(([label, val, set, step]) => (
            <div key={label as string}>
              <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{label as string}</label>
              <input type="number" value={val as string} step={step as string} onChange={e => (set as (v:string)=>void)(e.target.value)}
                className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-slate-400/50" />
            </div>
          ))}
          <div className={cn("rounded-xl p-4 space-y-2 text-xs", viga.ok ? "bg-green-500/10 border border-green-500/20" : "bg-red-500/10 border border-red-500/20")}>
            {[
              ["As requerido", `${viga.As} cm²`],
              ["Cuantía ρ", `${viga.rho}%`],
              ["ρ mínimo", `${viga.rhoMin}%`],
              ["ρ máximo", `${viga.rhoMax}%`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span className="text-slate-400">{k}</span>
                <span className={cn("font-black", viga.ok ? "text-green-300" : "text-red-300")}>{v}</span>
              </div>
            ))}
            <p className={cn("font-black text-center mt-2 uppercase text-[10px] tracking-widest", viga.ok ? "text-green-400" : "text-red-400")}>{viga.msg}</p>
          </div>
        </div>
      </div>

      <div className="bg-slate-500/10 border border-slate-500/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-slate-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-slate-300/70 space-y-1">
            <p className="font-bold text-slate-300">Normativa aplicada:</p>
            <p>• NCh 433:1996 mod.2009 — Diseño sísmico de edificios</p>
            <p>• NCh 430:2008 — Diseño en hormigón armado (similar a ACI 318-14)</p>
            <p>• DS N°61/2011 — Reglamento que fija el diseño sísmico</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Estructural"
        normativa="NCh 433:2009 / NCh 430:2008 / ACI 318"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Descripcion del Proyecto", contenido: "Analisis sismico y diseno estructural en hormigon armado. Zona sismica: " + zona + " (ao=" + ZONAS_SISMICAS.find(z=>z.zona===zona)?.ao + "g). Sistema resistente: " + sistema + ". Tipo de suelo: " + tipoSuelo + "." },
        { titulo: "2. Parametros Sismicos (NCh 433)", contenido: "Zona: " + zona + " | Suelo tipo: " + tipoSuelo + " | Uso categoria: " + uso + " | R=" + R_SISTEMAS.find(s=>s.sistema===sistema)?.R + " | Sa(T)=" + sismo.Sa + "g | Cd=" + sismo.Cd + " | T=" + T + "s" },
        { titulo: "3. Cortante Basal", contenido: "Peso W: " + peso + " kN | Cortante basal Q: " + sismo.Q + " kN | Cortante minimo Qmin: " + sismo.Qmin + " kN | Q diseño: " + sismo.Q + " kN" },
        { titulo: "4. Diseno Viga HA (NCh 430)", contenido: "f\'c=" + fck + " MPa | fy=" + fy + " MPa | b=" + b + " cm | d=" + d + " cm | Mu=" + Mu + " kN·m | As requerido=" + viga.As + " cm² | Cuantia r=" + viga.rho + "% [" + viga.rhoMin + "%~" + viga.rhoMax + "%]" },
        { titulo: "5. Conclusion", contenido: "Cortante basal de diseno: " + sismo.Q + " kN. Seccion de viga: As=" + viga.As + " cm². " + viga.msg + "." },
      ]}
      />
    </div>
  );
}
