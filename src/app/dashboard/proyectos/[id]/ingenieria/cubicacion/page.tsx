"use client";
import React, { useState, useMemo } from "react";
import { Ruler, Plus, Trash2, Download, Eye, Calculator } from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";

interface ItemCubicacion {
  id: string; partida: string; descripcion: string; unidad: string;
  cantidad: number; precioUnit: number; categoria: string;
}
interface ItemAPU {
  id: string; recurso: string; tipo: "mano_obra"|"material"|"equipo"|"subcontrato";
  unidad: string; cantidad: number; precio: number;
}

const CATEGORIAS = ["Obras de Hormigón","Albañilería","Estructura Metálica","Instalaciones","Terminaciones","Obras Exteriores","Otros"];
const UNIDADES = ["m²","m³","ml","un","kg","gl","hr","ton"];

let nid = 1;
const gid = () => `cu${nid++}`;
const gidA = () => `ap${nid++}`;

const ITEMS_DEFAULT: ItemCubicacion[] = [
  { id: gid(), partida: "1.1", descripcion: "Excavación en terreno normal", unidad: "m³", cantidad: 45.0, precioUnit: 12000, categoria: "Obras de Hormigón" },
  { id: gid(), partida: "1.2", descripcion: "Hormigón H25 fundaciones", unidad: "m³", cantidad: 18.5, precioUnit: 120000, categoria: "Obras de Hormigón" },
  { id: gid(), partida: "1.3", descripcion: "Acero A630-420H ø10-ø16", unidad: "kg", cantidad: 1850, precioUnit: 1200, categoria: "Obras de Hormigón" },
  { id: gid(), partida: "2.1", descripcion: "Muros albañilería 14cm", unidad: "m²", cantidad: 320, precioUnit: 28000, categoria: "Albañilería" },
  { id: gid(), partida: "3.1", descripcion: "Instalación eléctrica completa", unidad: "gl", cantidad: 1, precioUnit: 2800000, categoria: "Instalaciones" },
  { id: gid(), partida: "3.2", descripcion: "Instalación sanitaria AP+ALC", unidad: "gl", cantidad: 1, precioUnit: 1800000, categoria: "Instalaciones" },
  { id: gid(), partida: "4.1", descripcion: "Estuco interior muros", unidad: "m²", cantidad: 640, precioUnit: 8500, categoria: "Terminaciones" },
  { id: gid(), partida: "4.2", descripcion: "Pintura látex 2 manos", unidad: "m²", cantidad: 640, precioUnit: 4200, categoria: "Terminaciones" },
];

const APU_DEFAULT: ItemAPU[] = [
  { id: gidA(), recurso: "Albañil", tipo: "mano_obra", unidad: "hr", cantidad: 8, precio: 9500 },
  { id: gidA(), recurso: "Ayudante", tipo: "mano_obra", unidad: "hr", cantidad: 8, precio: 6800 },
  { id: gidA(), recurso: "Cemento 42.5R (saco 25kg)", tipo: "material", unidad: "saco", cantidad: 0.35, precio: 8200 },
  { id: gidA(), recurso: "Arena de río", tipo: "material", unidad: "m³", cantidad: 0.05, precio: 35000 },
  { id: gidA(), recurso: "Agua", tipo: "material", unidad: "lt", cantidad: 15, precio: 10 },
  { id: gidA(), recurso: "Mezcladora eléctrica", tipo: "equipo", unidad: "hr", cantidad: 1, precio: 4500 },
];

const TIPO_COLORS = {
  mano_obra: "text-blue-400", material: "text-green-400",
  equipo: "text-yellow-400", subcontrato: "text-purple-400",
};

export default function CubicacionPage({ params }: { params: { id: string } }) {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [items, setItems] = useState<ItemCubicacion[]>(ITEMS_DEFAULT);
  const [apuItems, setApuItems] = useState<ItemAPU[]>(APU_DEFAULT);
  const [categoriaFiltro, setCategoriaFiltro] = useState("Todos");
  const [tab, setTab] = useState<"cubicacion"|"apu">("cubicacion");
  const [apuNombre, setApuNombre] = useState("Muro albañilería e=14cm");

  const IVA = 0.19;

  const resumen = useMemo(() => {
    const porCategoria = CATEGORIAS.map(cat => {
      const catItems = items.filter(i => i.categoria === cat);
      const subtotal = catItems.reduce((s, i) => s + i.cantidad * i.precioUnit, 0);
      return { cat, subtotal, count: catItems.length };
    }).filter(c => c.subtotal > 0);
    const neto = items.reduce((s, i) => s + i.cantidad * i.precioUnit, 0);
    return { porCategoria, neto, iva: neto * IVA, total: neto * (1 + IVA) };
  }, [items]);

  const apuTotal = useMemo(() => {
    return apuItems.reduce((s, i) => s + i.cantidad * i.precio, 0);
  }, [apuItems]);

  const filteredItems = categoriaFiltro === "Todos" ? items : items.filter(i => i.categoria === categoriaFiltro);

  const addItem = () => setItems(p => [...p, { id: gid(), partida: `${p.length+1}.0`, descripcion: "Nueva partida", unidad: "m²", cantidad: 1, precioUnit: 0, categoria: "Otros" }]);
  const updateItem = (id: string, f: keyof ItemCubicacion, v: string|number) => setItems(p => p.map(i => i.id === id ? {...i, [f]: v} : i));
  const addAPU = () => setApuItems(p => [...p, { id: gidA(), recurso: "Nuevo recurso", tipo: "material", unidad: "un", cantidad: 1, precio: 0 }]);
  const updateAPU = (id: string, f: keyof ItemAPU, v: string|number) => setApuItems(p => p.map(i => i.id === id ? {...i, [f]: v} : i));

  const fmt = (n: number) => `$${n.toLocaleString("es-CL")}`;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-emerald-900/30 rounded-lg flex items-center justify-center">
              <Ruler size={16} className="text-emerald-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Cubicación · Presupuesto · APU</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Cubicación y Presupuesto</h1>
          <p className="text-xs text-slate-400 mt-1">Itemizado de obras · Análisis de Precios Unitarios · Presupuesto total IVA incluido</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black hover:bg-emerald-500 transition-colors">
            <Download size={14} /> Exportar Excel
          </button>
        </div>
      </div>

      {/* Resumen financiero */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Neto (sin IVA)", value: fmt(resumen.neto), sub: `${items.length} partidas` },
          { label: "IVA 19%", value: fmt(resumen.iva), sub: "D.L. 825" },
          { label: "Total con IVA", value: fmt(resumen.total), sub: "Presupuesto final", highlight: true },
          { label: "APU Unitario", value: fmt(apuTotal), sub: `1 m² de ${apuNombre.slice(0,20)}` },
        ].map(k => (
          <div key={k.label} className={cn("rounded-2xl p-4 border", k.highlight ? "bg-emerald-500/10 border-emerald-500/30" : "bg-white/5 border-white/10")}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className={cn("text-xl font-black mt-1 leading-tight", k.highlight ? "text-emerald-300" : "text-white")}>{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/10 pb-0">
        {(["cubicacion","apu"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={cn("px-5 py-2.5 text-xs font-black uppercase tracking-widest transition-all border-b-2 -mb-px",
              tab === t ? "text-emerald-400 border-emerald-400" : "text-slate-500 border-transparent hover:text-slate-300")}>
            {t === "cubicacion" ? "Cubicación / Presupuesto" : "APU — Análisis Precios Unitarios"}
          </button>
        ))}
      </div>

      {tab === "cubicacion" && (
        <>
          <div className="flex gap-2 flex-wrap">
            {["Todos", ...CATEGORIAS].map(c => (
              <button key={c} onClick={() => setCategoriaFiltro(c)}
                className={cn("px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all",
                  categoriaFiltro === c ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-white/5 text-slate-500 border border-white/10 hover:text-slate-300")}>
                {c}
              </button>
            ))}
          </div>

          <div className="bg-white/3 border border-white/10 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <h2 className="text-sm font-black text-white uppercase tracking-tight">Itemizado de Obras</h2>
              <button onClick={addItem} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[10px] font-black text-emerald-400 hover:bg-emerald-500/20">
                <Plus size={10} /> Agregar Partida
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-black/20">
                    {["Ítem","Descripción","Unid.","Cantidad","P. Unit. ($)","Subtotal ($)","Categoría",""].map(h => (
                      <th key={h} className="px-3 py-3 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map(item => (
                    <tr key={item.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                      <td className="px-3 py-3">
                        <input value={item.partida} onChange={e => updateItem(item.id,"partida",e.target.value)}
                          className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-12" />
                      </td>
                      <td className="px-3 py-3">
                        <input value={item.descripcion} onChange={e => updateItem(item.id,"descripcion",e.target.value)}
                          className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-52" />
                      </td>
                      <td className="px-3 py-3">
                        <select value={item.unidad} onChange={e => updateItem(item.id,"unidad",e.target.value)}
                          className="bg-white/5 border border-white/10 rounded px-1 py-1 text-white text-xs outline-none">
                          {UNIDADES.map(u => <option key={u} value={u}>{u}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <input type="number" value={item.cantidad} step="0.01" onChange={e => updateItem(item.id,"cantidad",+e.target.value)}
                          className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-20 text-right" />
                      </td>
                      <td className="px-3 py-3">
                        <input type="number" value={item.precioUnit} onChange={e => updateItem(item.id,"precioUnit",+e.target.value)}
                          className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-24 text-right" />
                      </td>
                      <td className="px-3 py-3 text-emerald-300 font-bold text-right whitespace-nowrap">
                        {fmt(item.cantidad * item.precioUnit)}
                      </td>
                      <td className="px-3 py-3">
                        <select value={item.categoria} onChange={e => updateItem(item.id,"categoria",e.target.value)}
                          className="bg-white/5 border border-white/10 rounded px-1 py-1 text-white text-xs outline-none">
                          {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <button onClick={() => setItems(p => p.filter(i => i.id !== item.id))} className="text-slate-600 hover:text-red-400 transition-colors">
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Resumen por categoría */}
            <div className="border-t border-white/10 p-5 grid grid-cols-2 lg:grid-cols-3 gap-3">
              {resumen.porCategoria.map(c => (
                <div key={c.cat} className="flex items-center justify-between px-3 py-2 bg-white/3 rounded-xl">
                  <span className="text-[10px] text-slate-400 font-bold uppercase">{c.cat}</span>
                  <span className="text-[10px] text-emerald-300 font-black">{fmt(c.subtotal)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between px-3 py-2 bg-emerald-500/10 rounded-xl border border-emerald-500/20 col-span-full lg:col-span-1">
                <span className="text-[10px] text-emerald-400 font-black uppercase">Total con IVA</span>
                <span className="text-[10px] text-emerald-300 font-black">{fmt(resumen.total)}</span>
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "apu" && (
        <div className="space-y-4">
          <div>
            <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Partida analizada</label>
            <input value={apuNombre} onChange={e => setApuNombre(e.target.value)}
              className="mt-1 block bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/50 w-full max-w-md" />
          </div>

          <div className="bg-white/3 border border-white/10 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-tight">APU — {apuNombre}</h2>
                <p className="text-[9px] text-slate-500 mt-0.5 uppercase">Costo por unidad de medida</p>
              </div>
              <button onClick={addAPU} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-[10px] font-black text-emerald-400 hover:bg-emerald-500/20">
                <Plus size={10} /> Agregar Recurso
              </button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/20">
                  {["Recurso","Tipo","Unidad","Cantidad","Precio Unit.","Total",""].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {apuItems.map(item => (
                  <tr key={item.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3">
                      <input value={item.recurso} onChange={e => updateAPU(item.id,"recurso",e.target.value)}
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-44" />
                    </td>
                    <td className="px-4 py-3">
                      <select value={item.tipo} onChange={e => updateAPU(item.id,"tipo",e.target.value as ItemAPU["tipo"])}
                        className={cn("bg-white/5 border border-white/10 rounded px-2 py-1 text-xs outline-none font-black", TIPO_COLORS[item.tipo])}>
                        <option value="mano_obra">Mano de obra</option>
                        <option value="material">Material</option>
                        <option value="equipo">Equipo</option>
                        <option value="subcontrato">Subcontrato</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input value={item.unidad} onChange={e => updateAPU(item.id,"unidad",e.target.value)}
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-16" />
                    </td>
                    <td className="px-4 py-3">
                      <input type="number" value={item.cantidad} step="0.01" onChange={e => updateAPU(item.id,"cantidad",+e.target.value)}
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-20 text-right" />
                    </td>
                    <td className="px-4 py-3">
                      <input type="number" value={item.precio} onChange={e => updateAPU(item.id,"precio",+e.target.value)}
                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none w-24 text-right" />
                    </td>
                    <td className="px-4 py-3 text-emerald-300 font-black text-right whitespace-nowrap">{fmt(item.cantidad * item.precio)}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setApuItems(p => p.filter(i => i.id !== item.id))} className="text-slate-600 hover:text-red-400 transition-colors">
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-emerald-500/10 border-t border-emerald-500/30">
                  <td colSpan={5} className="px-4 py-3 text-[10px] font-black text-emerald-400 uppercase tracking-widest">
                    COSTO DIRECTO TOTAL / UNIDAD
                  </td>
                  <td className="px-4 py-3 text-emerald-300 font-black text-right text-sm whitespace-nowrap">{fmt(apuTotal)}</td>
                  <td />
                </tr>
                <tr className="bg-white/3">
                  <td colSpan={5} className="px-4 py-2 text-[9px] text-slate-500 uppercase tracking-widest">GG + Utilidad (25%)</td>
                  <td className="px-4 py-2 text-slate-400 font-bold text-right whitespace-nowrap">{fmt(apuTotal * 0.25)}</td>
                  <td />
                </tr>
                <tr className="bg-white/3">
                  <td colSpan={5} className="px-4 py-2 text-[10px] font-black text-white uppercase">PRECIO UNITARIO FINAL (sin IVA)</td>
                  <td className="px-4 py-2 text-white font-black text-right text-sm whitespace-nowrap">{fmt(apuTotal * 1.25)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Cubicacion y Presupuesto"
        normativa="MINVU / Mercado Local CL"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Descripcion del Proyecto", contenido: "Cubicacion y presupuesto de obras. Total de partidas: " + items.length + " items. Categorias incluidas: " + [...new Set(items.map(i=>i.categoria))].join(", ") + "." },
        { titulo: "2. Resumen por Categoria", contenido: resumen.porCategoria.map(c => c.cat + ": $" + c.subtotal.toLocaleString("es-CL")).join("\n") },
        { titulo: "3. Analisis de Precios Unitarios", contenido: "APU analizada: " + apuNombre + " | Costo directo: $" + apuTotal.toLocaleString("es-CL") + " | Con GG+Util (25%): $" + (apuTotal*1.25).toLocaleString("es-CL") },
        { titulo: "4. Presupuesto General", contenido: "Neto (sin IVA): $" + resumen.neto.toLocaleString("es-CL") + "\nIVA 19%: $" + resumen.iva.toLocaleString("es-CL") + "\nTOTAL con IVA: $" + resumen.total.toLocaleString("es-CL") },
        { titulo: "5. Observaciones", contenido: "Precios referenciales al " + new Date().toLocaleDateString("es-CL") + ". Valores en CLP sin reajuste. Se recomienda actualizar precios unitarios con cotizaciones formales antes de la licitacion." },
      ]}
      />
    </div>
  );
}
