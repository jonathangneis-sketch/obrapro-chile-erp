"use client";
import React, { useState, useMemo } from "react";
import { Thermometer, Download, Eye, Info, ChevronDown, CheckCircle2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

const ZONAS: Record<string,{techo:number;muro:number;piso:number;nombre:string;tempExt:number}> = {
  A:{techo:0.84,muro:2.10,piso:3.60,nombre:"Zona A — Norte arido",tempExt:10},
  B:{techo:0.47,muro:0.80,piso:0.70,nombre:"Zona B — Atacama/Coquimbo",tempExt:8},
  C:{techo:0.47,muro:0.80,piso:0.87,nombre:"Zona C — Valparaiso/Metropolitana",tempExt:5},
  D:{techo:0.38,muro:0.60,piso:0.64,nombre:"Zona D — OHiggins/Maule",tempExt:2},
  E:{techo:0.25,muro:0.40,piso:0.50,nombre:"Zona E — Biobio/Araucania",tempExt:0},
  F:{techo:0.20,muro:0.35,piso:0.43,nombre:"Zona F — Los Rios/Los Lagos",tempExt:-2},
  G:{techo:0.20,muro:0.25,piso:0.40,nombre:"Zona G — Aysen",tempExt:-5},
  H:{techo:0.20,muro:0.25,piso:0.37,nombre:"Zona H — Magallanes",tempExt:-8},
};
const RSI:{techo:number;muro:number;piso:number} = {techo:0.10,muro:0.13,piso:0.17};
const RSE = 0.04;
const MATS = [
  {n:"Hormigon armado",l:1.63},{n:"Ladrillo ceramico",l:0.60},{n:"Bloque hormigon",l:0.79},
  {n:"Madera pino",l:0.14},{n:"Lana mineral 50mm",l:0.040},{n:"Poliestireno EPS",l:0.037},
  {n:"Poliuretano PIR",l:0.028},{n:"Yeso-carton",l:0.25},{n:"OSB 11mm",l:0.13},
  {n:"Camara aire 25mm",l:0.18},
];
interface Capa{mat:string;e:number;lambda:number}
interface Elem{id:string;nombre:string;tipo:"techo"|"muro"|"piso";area:number;capas:Capa[]}

function calcU(tipo:string,capas:Capa[]):number{
  const ri = RSI[tipo as keyof typeof RSI]??0.13;
  const rc = capas.reduce((s,c)=>s+(c.lambda>0?(c.e/1000)/c.lambda:0),0);
  return 1/(ri+rc+RSE);
}

let n=1; const gid=()=>`te${n++}`;

const DEFAULTS:Elem[]=[
  {id:gid(),nombre:"Techo habitado",tipo:"techo",area:80,capas:[
    {mat:"Hormigon armado",e:120,lambda:1.63},{mat:"Lana mineral 50mm",e:80,lambda:0.040},{mat:"Yeso-carton",e:12,lambda:0.25}]},
  {id:gid(),nombre:"Muro exterior",tipo:"muro",area:120,capas:[
    {mat:"Yeso-carton",e:12,lambda:0.25},{mat:"Lana mineral 50mm",e:80,lambda:0.040},{mat:"Bloque hormigon",e:140,lambda:0.79}]},
  {id:gid(),nombre:"Piso sobre terreno",tipo:"piso",area:80,capas:[
    {mat:"Hormigon armado",e:100,lambda:1.63},{mat:"Poliestireno EPS",e:40,lambda:0.037}]},
];

export default function TermicoHerramientaPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [zona,setZona]=useState("C");
  const [elems,setElems]=useState<Elem[]>(DEFAULTS);
  const [expanded,setExpanded]=useState<string|null>(null);
  const tempInt=20;
  const zi=ZONAS[zona];

  const calcs=useMemo(()=>elems.map(el=>{
    const U=calcU(el.tipo,el.capas);
    const Ulim = el.tipo==="techo"?zi.techo:el.tipo==="muro"?zi.muro:zi.piso;
    const R=1/U;
    const q=U*el.area*(tempInt-zi.tempExt);
    return{...el,U:U.toFixed(3),Ulim:Ulim.toFixed(3),R:R.toFixed(3),cumple:U<=Ulim,q:q.toFixed(0)};
  }),[elems,zi,tempInt]);

  const totalQ=calcs.reduce((s,c)=>s+parseFloat(c.q),0);
  const allOk=calcs.every(c=>c.cumple);

  const addElem=(tipo:Elem["tipo"])=>setElems(p=>[...p,{
    id:gid(),nombre:tipo==="techo"?"Techo nuevo":tipo==="muro"?"Muro nuevo":"Piso nuevo",
    tipo,area:20,capas:[{mat:"Lana mineral 50mm",e:80,lambda:0.040}]
  }]);

  const addCapa=(elId:string)=>setElems(p=>p.map(e=>e.id!==elId?e:{
    ...e,capas:[...e.capas,{mat:"Lana mineral 50mm",e:50,lambda:0.040}]
  }));

  const updCapa=(elId:string,ci:number,f:keyof Capa,v:string|number)=>setElems(p=>p.map(e=>e.id!==elId?e:{
    ...e,capas:e.capas.map((c,i)=>i!==ci?c:{...c,[f]:f==="mat"?v:+v})
  }));

  const delCapa=(elId:string,ci:number)=>setElems(p=>p.map(e=>e.id!==elId?e:{
    ...e,capas:e.capas.filter((_,i)=>i!==ci)
  }));

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-red-900/20 rounded-lg flex items-center justify-center">
              <Thermometer size={16} className="text-red-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">OGUC Art.4.1.10 / NCh 853 / RT 2024</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Analisis Termico de Envolvente</h1>
          <p className="text-xs text-slate-400 mt-1">Transmitancia U · Verificacion OGUC por zona · Perdidas termicas</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-red-700 text-white rounded-xl text-xs font-black hover:bg-red-600 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* Zona */}
      <div className="bg-white/3 border border-white/10 rounded-2xl p-4">
        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">Zona Climatica OGUC</p>
        <div className="flex flex-wrap gap-2">
          {Object.keys(ZONAS).map(k=>(
            <button key={k} onClick={()=>setZona(k)}
              className={cn("px-3 py-2 rounded-xl text-xs font-black transition-all",
                zona===k?"bg-red-700 text-white":"bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10")}>
              Zona {k}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-3">{zi.nombre} — Temp. ext. diseno: {zi.tempExt}C</p>
        <div className="flex gap-6 mt-1 text-xs">
          {[["Techo",zi.techo],["Muro",zi.muro],["Piso",zi.piso]].map(([t,v])=>(
            <span key={t as string} className="text-slate-500">U max {t as string}: <strong className="text-red-300">{v} W/m²K</strong></span>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {label:"Elementos",value:String(elems.length),sub:`${calcs.filter(c=>c.cumple).length} cumplen OGUC`},
          {label:"Perdida Total",value:`${totalQ.toFixed(0)} W`,sub:`Delta T = ${tempInt-zi.tempExt}C`},
          {label:"Cumplimiento",value:allOk?"Cumple":"Revisar",sub:allOk?"Todos OK":`${calcs.filter(c=>!c.cumple).length} excedan limite`,ok:allOk},
          {label:"Zona",value:`Zona ${zona}`,sub:zi.nombre.split("—")[1]?.trim()??""}, 
        ].map(k=>(
          <div key={k.label} className={cn("rounded-2xl p-4 border",k.ok===false?"bg-red-500/10 border-red-500/30":"bg-white/5 border-white/10")}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className={cn("text-2xl font-black mt-1",k.ok===false?"text-red-400":"text-red-300")}>{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Acciones */}
      <div className="flex items-center gap-2">
        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mr-2">Agregar:</span>
        {(["techo","muro","piso"] as const).map(t=>(
          <button key={t} onClick={()=>addElem(t)}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-black text-slate-300 hover:bg-white/10 transition-colors uppercase">
            + {t}
          </button>
        ))}
      </div>

      {/* Elementos */}
      <div className="space-y-3">
        {calcs.map(el=>(
          <div key={el.id} className={cn("border rounded-2xl overflow-hidden",el.cumple?"border-white/10":"border-red-500/30")}>
            <button onClick={()=>setExpanded(id=>id===el.id?null:el.id)}
              className="w-full flex items-center gap-4 px-5 py-4 bg-white/3 hover:bg-white/5 transition-colors text-left">
              <div className={cn("w-2 h-2 rounded-full flex-shrink-0",el.cumple?"bg-green-500":"bg-red-500")} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-white">{el.nombre}</p>
                <p className="text-[9px] text-slate-500 uppercase">{el.tipo} · {el.area} m²</p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="text-right">
                  <p className={cn("font-black",el.cumple?"text-green-400":"text-red-400")}>U = {el.U} W/m²K</p>
                  <p className="text-slate-500">Lim: {el.Ulim}</p>
                </div>
                <div className="text-right">
                  <p className="text-slate-300 font-bold">{el.q} W</p>
                  <p className="text-slate-500">perdida</p>
                </div>
                {el.cumple?<CheckCircle2 size={14} className="text-green-400"/>:<AlertTriangle size={14} className="text-red-400"/>}
                <ChevronDown size={14} className={cn("text-slate-500 transition-transform",expanded===el.id&&"rotate-180")}/>
              </div>
            </button>

            {expanded===el.id&&(
              <div className="border-t border-white/10 p-5">
                <div className="flex items-center gap-4 mb-4">
                  <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Area (m2)</label>
                    <input type="number" value={el.area} step="0.5"
                      onChange={e=>setElems(p=>p.map(x=>x.id===el.id?{...x,area:+e.target.value}:x))}
                      className="mt-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-red-500/50 w-24"/>
                  </div>
                  <div className="ml-auto">
                    <button onClick={()=>setElems(p=>p.filter(x=>x.id!==el.id))}
                      className="px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-lg text-[10px] font-black text-red-400 hover:bg-red-500/20 transition-colors">
                      Eliminar elemento
                    </button>
                  </div>
                </div>
                <table className="w-full text-xs mb-3">
                  <thead>
                    <tr className="border-b border-white/10">
                      {["Capa","Espesor (mm)","Lambda (W/mK)","R (m2K/W)",""].map(h=>(
                        <th key={h} className="px-3 py-2 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-white/5 bg-black/10">
                      <td className="px-3 py-2 text-slate-500 italic">Rsi interior</td>
                      <td colSpan={2}/>
                      <td className="px-3 py-2 text-slate-500">{RSI[el.tipo]}</td>
                      <td/>
                    </tr>
                    {el.capas.map((c,ci)=>(
                      <tr key={ci} className="border-b border-white/5 hover:bg-white/3">
                        <td className="px-3 py-2">
                          <select value={c.mat} onChange={e=>updCapa(el.id,ci,"mat",e.target.value)}
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-44">
                            {MATS.map(m=><option key={m.n} value={m.n}>{m.n}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" value={c.e} step="5" onChange={e=>updCapa(el.id,ci,"e",+e.target.value)}
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-20 text-right"/>
                        </td>
                        <td className="px-3 py-2">
                          <input type="number" value={c.lambda} step="0.001" onChange={e=>updCapa(el.id,ci,"lambda",+e.target.value)}
                            className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-20 text-right"/>
                        </td>
                        <td className="px-3 py-2 text-slate-300 font-bold text-right">
                          {c.lambda>0?((c.e/1000)/c.lambda).toFixed(3):"—"}
                        </td>
                        <td className="px-3 py-2">
                          <button onClick={()=>delCapa(el.id,ci)} className="text-slate-600 hover:text-red-400 transition-colors">✕</button>
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-black/10 border-b border-white/5">
                      <td className="px-3 py-2 text-slate-500 italic">Rse exterior</td>
                      <td colSpan={2}/>
                      <td className="px-3 py-2 text-slate-500">{RSE}</td>
                      <td/>
                    </tr>
                    <tr className="bg-red-500/5">
                      <td className="px-3 py-2 text-[10px] font-black text-white uppercase">TOTAL</td>
                      <td colSpan={2}/>
                      <td className="px-3 py-2 font-black text-red-300">R = {el.R} m2K/W</td>
                      <td/>
                    </tr>
                  </tbody>
                </table>
                <button onClick={()=>addCapa(el.id)}
                  className="text-[10px] font-black text-red-400 hover:text-red-300 uppercase tracking-widest transition-colors">
                  + Agregar capa
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-red-900/10 border border-red-900/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-red-400 mt-0.5 flex-shrink-0"/>
          <div className="text-xs text-red-200/70 space-y-1">
            <p className="font-bold text-red-300">Normativa aplicada:</p>
            <p>OGUC Art. 4.1.10 — Aislacion termica obligatoria (DS N47 actualizado)</p>
            <p>NCh 853:2007 — Acondicionamiento termico: envolvente</p>
            <p>Reglamentacion Termica 2024 — Tablas U max por zona climatica A-H</p>
            <p>Resistencias superficiales segun ISO 6946</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Termica"
        normativa="OGUC Art. 4.1.10 / NCh 853 / RT 2024"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Objetivo y Alcance", contenido: "Analisis termico de envolvente edilicia. Verificacion de transmitancias U segun OGUC y Reglamentacion Termica 2024 para " + ZONAS[zona].nombre + "." },
        { titulo: "2. Normativa Aplicada", contenido: "OGUC Art. 4.1.10 — Aislacion termica obligatoria. NCh 853:2007 — Acondicionamiento termico. RT 2024 — Zona climatica " + zona + ": Techo U<=" + ZONAS[zona].techo + ", Muro U<=" + ZONAS[zona].muro + ", Piso U<=" + ZONAS[zona].piso + " W/m2K." },
        { titulo: "3. Analisis por Elemento", contenido: calcs.map(el => el.nombre + " (" + el.tipo + ") | U=" + el.U + " W/m2K | Lim=" + el.Ulim + " W/m2K | " + (el.cumple ? "CUMPLE" : "NO CUMPLE") + " | Perdida=" + el.q + "W").join("\n") },
        { titulo: "4. Perdida Termica Total", contenido: "Perdida total envolvente: " + totalQ.toFixed(0) + " W | Delta T diseno: " + (20-ZONAS[zona].tempExt) + " C | Todos los elementos cumplen: " + (allOk ? "SI" : "NO") },
        { titulo: "5. Conclusiones", contenido: allOk ? "La envolvente cumple con los requisitos minimos de aislacion termica para Zona " + zona + " segun OGUC y RT 2024." : "Se detectan elementos que no cumplen los limites de transmitancia. Se recomienda aumentar el espesor de aislacion." },
      ]}
      />
    </div>
  );
}
