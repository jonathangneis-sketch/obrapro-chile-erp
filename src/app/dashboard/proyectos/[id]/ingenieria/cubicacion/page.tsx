"use client";

import React, { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Ruler,
  Plus,
  Trash2,
  Download,
  Eye,
  Box,
  Maximize,
  Hash,
  X,
  Layers,
  Calculator,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useProGate } from "@/hooks/useProGate";

// ── Tipos locales ─────────────────────────────────────────────────────────────

type TipoAPU = "mano_obra" | "material" | "equipo" | "subcontrato";

interface ItemCubicacion {
  id: string;
  partida: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnit: number;
  categoria: string;
}

interface ItemAPU {
  id: string;
  recurso: string;
  tipo: TipoAPU;
  unidad: string;
  cantidad: number;
  precio: number;
}

interface CubicacionEstado {
  items: ItemCubicacion[];
  apuItems: ItemAPU[];
  apuNombre: string;
  categoriaFiltro: string;
}

// ── Constantes ────────────────────────────────────────────────────────────────

const CATEGORIAS = [
  "Obras de Hormigón",
  "Albañilería",
  "Estructura Metálica",
  "Instalaciones",
  "Terminaciones",
  "Obras Exteriores",
  "Otros",
];
const UNIDADES = ["m²", "m³", "ml", "un", "kg", "gl", "hr", "ton"];

const TIPO_COLORS: Record<TipoAPU, string> = {
  mano_obra: "text-blue-500 bg-blue-500/10",
  material: "text-emerald-500 bg-emerald-500/10",
  equipo: "text-amber-500 bg-amber-500/10",
  subcontrato: "text-purple-500 bg-purple-500/10",
};

const TIPO_LABELS: Record<TipoAPU, string> = {
  mano_obra: "Mano de Obra",
  material: "Material",
  equipo: "Equipo",
  subcontrato: "Subcontrato",
};

const ESTADO_INICIAL: CubicacionEstado = {
  categoriaFiltro: "Todos",
  apuNombre: "Muro albañilería e=14cm",
  items: [],
  apuItems: [],
};

let _nid = 1;
const uid = () => `i${Date.now()}-${_nid++}`;

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n.toLocaleString("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  });

// ── Componente principal ──────────────────────────────────────────────────────

export default function CubicacionPage() {
  const { proyectoId, proyecto } = useProyectoActivo();
  const { requirePro } = useProGate();

  const [previewOpen, setPreviewOpen] = useState(false);
  const [tab, setTab] = useState<"cubicacion" | "apu">("cubicacion");

  // Calculator State
  type ToolType = "area" | "volumen" | "lineal" | "unidad" | null;
  const [measureTool, setMeasureTool] = useState<ToolType>(null);
  
  const [calcName, setCalcName] = useState("");
  const [calcCategoria, setCalcCategoria] = useState("Otros");
  const [calcLargo, setCalcLargo] = useState<number | "">("");
  const [calcAncho, setCalcAncho] = useState<number | "">("");
  const [calcAlto, setCalcAlto] = useState<number | "">("");
  const [calcRepeticiones, setCalcRepeticiones] = useState<number | "">(1);
  const [calcPrecioUnit, setCalcPrecioUnit] = useState<number | "">("");

  // ── Persistencia Firebase via useEstadoHerramienta ───────────────────────
  const { estado, setEstado, cargando, guardando, version } =
    useEstadoHerramienta<CubicacionEstado>(
      proyectoId,
      "cubicaciones",
      ESTADO_INICIAL,
    );

  const { items = [], apuItems = [], apuNombre = "APU", categoriaFiltro = "Todos" } = estado || {};

  // ── Mutadores tipados ─────────────────────────────────────────────────────

  const setItems = useCallback(
    (updater: ItemCubicacion[] | ((prev: ItemCubicacion[]) => ItemCubicacion[])) => {
      setEstado((prev) => ({
        ...prev,
        items:
          typeof updater === "function" ? updater(prev.items) : updater,
      }), "Actualizar partidas cubicación");
    },
    [setEstado],
  );

  const setApuItems = useCallback(
    (updater: ItemAPU[] | ((prev: ItemAPU[]) => ItemAPU[])) => {
      setEstado((prev) => ({
        ...prev,
        apuItems:
          typeof updater === "function" ? updater(prev.apuItems) : updater,
      }), "Actualizar ítems APU");
    },
    [setEstado],
  );

  const setApuNombre = useCallback(
    (nombre: string) => {
      setEstado((prev) => ({ ...prev, apuNombre: nombre }), "Renombrar APU");
    },
    [setEstado],
  );

  const setCategoriaFiltro = useCallback(
    (cat: string) => {
      setEstado((prev) => ({ ...prev, categoriaFiltro: cat }));
    },
    [setEstado],
  );

  // ── Cálculos derivados ────────────────────────────────────────────────────

  const resumen = useMemo(() => {
    const porCategoria = CATEGORIAS.map((cat) => {
      const catItems = items.filter((i) => i.categoria === cat);
      const subtotal = catItems.reduce((s, i) => s + i.cantidad * i.precioUnit, 0);
      return { cat, subtotal, count: catItems.length };
    }).filter((c) => c.subtotal > 0);
    const neto = items.reduce((s, i) => s + i.cantidad * i.precioUnit, 0);
    return {
      porCategoria,
      neto,
      iva: neto * 0.19,
      total: neto * 1.19,
    };
  }, [items]);

  const apuTotal = useMemo(
    () => apuItems.reduce((s, i) => s + i.cantidad * i.precio, 0),
    [apuItems],
  );

  const filteredItems =
    categoriaFiltro === "Todos"
      ? items
      : items.filter((i) => i.categoria === categoriaFiltro);

  const computedCantidad = useMemo(() => {
    const l = Number(calcLargo) || 0;
    const w = Number(calcAncho) || 0;
    const h = Number(calcAlto) || 0;
    const r = Number(calcRepeticiones) || 1;
    
    if (measureTool === "area") return l * w * r;
    if (measureTool === "volumen") return l * w * h * r;
    if (measureTool === "lineal") return l * r;
    if (measureTool === "unidad") return r;
    return 0;
  }, [measureTool, calcLargo, calcAncho, calcAlto, calcRepeticiones]);

  // ── Acciones ──────────────────────────────────────────────────────────────

  const resetCalculator = () => {
    setMeasureTool(null);
    setCalcName("");
    setCalcLargo("");
    setCalcAncho("");
    setCalcAlto("");
    setCalcRepeticiones(1);
    setCalcPrecioUnit("");
  };

  const handleSaveCalc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calcName.trim() || computedCantidad <= 0) return;

    const newItem: ItemCubicacion = {
      id: uid(),
      partida: `${items.length + 1}.0`,
      descripcion: calcName,
      unidad: measureTool === "area" ? "m²" : measureTool === "volumen" ? "m³" : measureTool === "lineal" ? "ml" : "un",
      cantidad: computedCantidad,
      precioUnit: Number(calcPrecioUnit) || 0,
      categoria: calcCategoria
    };

    setItems((p) => [newItem, ...p]);
    resetCalculator();
  };

  const deleteItem = (id: string) =>
    setItems((p) => p.filter((i) => i.id !== id));

  const addAPU = () =>
    setApuItems((p) => [
      ...p,
      {
        id: uid(),
        recurso: "Nuevo recurso",
        tipo: "material",
        unidad: "un",
        cantidad: 1,
        precio: 0,
      },
    ]);

  const updateAPU = (id: string, f: keyof ItemAPU, v: string | number) =>
    setApuItems((p) => p.map((i) => (i.id === id ? { ...i, [f]: v } : i)));

  const deleteAPU = (id: string) =>
    setApuItems((p) => p.filter((i) => i.id !== id));

  // ── Clases compartidas ────────────────────────────────────────────────────
  const inputCls =
    "bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-[13px] font-medium outline-none focus:border-[var(--primary)] transition-all w-full placeholder:font-normal placeholder:text-[var(--text-muted)]";
  const selectCls = `${inputCls} cursor-pointer`;
  const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2";

  // ── Render: Cargando ──────────────────────────────────────────────────────

  if (cargando) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] flex-col gap-4">
        <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
        <p className="text-[13px] text-[var(--text-muted)] font-medium">
          Cargando cubicación del proyecto...
        </p>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <EngineeringPageShell
      proyectoId={proyectoId ?? ""}
      titulo="Cubicación y Presupuesto"
      normativa="Itemizado de obras · APU"
      icon={Layers}
      accent="#10B981"
      nombreProyecto={proyecto?.nombre}
      tabs={[
        { id: "cubicacion", label: "Cubicación / Itemizado" },
        { id: "apu", label: "Análisis Precios Unitarios" },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as "cubicacion" | "apu")}
      actions={
        <div className="flex gap-3 items-center">
          <div className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl">
            {guardando ? (
              <>
                <div className="w-3 h-3 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                <span className="text-[11px] font-bold text-[var(--text-muted)]">Guardando...</span>
              </>
            ) : version > 0 ? (
              <>
                <CheckCircle2 size={14} className="text-emerald-500" />
                <span className="text-[11px] font-bold text-emerald-600">Guardado v{version}</span>
              </>
            ) : (
              <>
                <AlertTriangle size={14} className="text-amber-500" />
                <span className="text-[11px] font-bold text-amber-600">Sin guardar</span>
              </>
            )}
          </div>

          <button
            className="flex items-center gap-2 px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-muted)] rounded-xl text-xs font-bold hover:bg-[var(--bg-elevated)] transition-colors"
            onClick={() => requirePro(() => setPreviewOpen(true), "pdfExport")}
          >
            <Eye size={14} /> Previsualizar Memoria
          </button>
        </div>
      }
    >
      <div className="px-5 pt-4 flex flex-col gap-8 min-h-screen pb-20">
        
        {/* ── KPIs ───────────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Neto (sin IVA)",
              value: fmt(resumen.neto),
              sub: `${items.length} partidas`,
              color: "text-[var(--text-primary)]",
              bg: "bg-[var(--bg-surface)]",
            },
            {
              label: "IVA 19%",
              value: fmt(resumen.iva),
              sub: "D.L. 825",
              color: "text-[var(--text-primary)]",
              bg: "bg-[var(--bg-surface)]",
            },
            {
              label: "Total con IVA",
              value: fmt(resumen.total),
              sub: "Presupuesto final",
              color: "text-emerald-500",
              bg: "bg-emerald-500/5 border-emerald-500/20",
            },
            {
              label: "APU Unitario",
              value: fmt(apuTotal),
              sub: `1 un. de ${apuNombre.slice(0, 22)}...`,
              color: "text-[var(--primary)]",
              bg: "bg-[var(--primary)]/5 border-[var(--primary)]/20",
            },
          ].map((k) => (
            <div
              key={k.label}
              className={cn(
                "rounded-2xl p-5 border border-[var(--border-subtle)]",
                k.bg,
              )}
            >
              <p className="text-[10px] font-black uppercase tracking-[0.1em] text-[var(--text-muted)] mb-2">
                {k.label}
              </p>
              <p className={cn("text-xl font-black leading-tight mb-1", k.color)}>
                {k.value}
              </p>
              <p className="text-[10px] font-medium text-[var(--text-muted)]">
                {k.sub}
              </p>
            </div>
          ))}
        </div>

        {/* ── Tabs Content ───────────────────────────────────────────────────────────── */}
        <AnimatePresence mode="wait">
          {tab === "cubicacion" && (
            <motion.div
              key="cubicacion"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-col gap-6"
            >
              
              {/* Grid de Herramientas (Estilo App) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <button onClick={() => setMeasureTool("area")} className="flex flex-col items-center gap-3 bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-default)] hover:border-[var(--primary)] hover:shadow-[0_8px_30px_rgba(16,185,129,0.12)] transition-all group">
                  <div className="w-14 h-14 bg-emerald-500/10 text-emerald-500 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Maximize size={24} strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <h3 className="text-[13px] font-black text-[var(--text-primary)]">Área (m²)</h3>
                    <p className="text-[11px] text-[var(--text-muted)] font-medium mt-1">Muros, Losas, Pintura</p>
                  </div>
                </button>
                
                <button onClick={() => setMeasureTool("volumen")} className="flex flex-col items-center gap-3 bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-default)] hover:border-[var(--primary)] hover:shadow-[0_8px_30px_rgba(59,130,246,0.12)] transition-all group">
                  <div className="w-14 h-14 bg-blue-500/10 text-blue-500 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Box size={24} strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <h3 className="text-[13px] font-black text-[var(--text-primary)]">Volumen (m³)</h3>
                    <p className="text-[11px] text-[var(--text-muted)] font-medium mt-1">Hormigón, Excavación</p>
                  </div>
                </button>

                <button onClick={() => setMeasureTool("lineal")} className="flex flex-col items-center gap-3 bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-default)] hover:border-[var(--primary)] hover:shadow-[0_8px_30px_rgba(245,158,11,0.12)] transition-all group">
                  <div className="w-14 h-14 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Ruler size={24} strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <h3 className="text-[13px] font-black text-[var(--text-primary)]">Lineal (ml)</h3>
                    <p className="text-[11px] text-[var(--text-muted)] font-medium mt-1">Guardapolvos, Tuberías</p>
                  </div>
                </button>

                <button onClick={() => setMeasureTool("unidad")} className="flex flex-col items-center gap-3 bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-default)] hover:border-[var(--primary)] hover:shadow-[0_8px_30px_rgba(139,92,246,0.12)] transition-all group">
                  <div className="w-14 h-14 bg-purple-500/10 text-purple-500 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Hash size={24} strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <h3 className="text-[13px] font-black text-[var(--text-primary)]">Global (un)</h3>
                    <p className="text-[11px] text-[var(--text-muted)] font-medium mt-1">Puertas, Ventanas</p>
                  </div>
                </button>
              </div>

              {/* Filtro por categoría */}
              <div className="flex gap-2 flex-wrap items-center mt-4 bg-[var(--bg-surface)] p-2 rounded-2xl border border-[var(--border-subtle)]">
                <span className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider mx-3">Filtrar:</span>
                {["Todos", ...CATEGORIAS].map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategoriaFiltro(c)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                      categoriaFiltro === c
                        ? "bg-[var(--text-primary)] text-[var(--bg-base)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>

              {/* Cards de Partidas */}
              {filteredItems.length === 0 ? (
                <div className="p-16 text-center border-2 border-dashed border-[var(--border-subtle)] rounded-[2rem] bg-[var(--bg-surface)]">
                  <Calculator size={32} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" />
                  <p className="text-[13px] font-medium text-[var(--text-muted)] m-0 max-w-sm mx-auto leading-relaxed">
                    Tu presupuesto está vacío. Selecciona una herramienta de medición arriba para comenzar a cubicar.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <AnimatePresence>
                    {filteredItems.map(item => (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        key={item.id} 
                        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 rounded-2xl flex flex-col gap-4 relative overflow-hidden group shadow-sm hover:border-[var(--border-default)] hover:shadow-md transition-all"
                      >
                        <button onClick={() => deleteItem(item.id)} className="absolute top-4 right-4 p-1.5 bg-red-500/10 text-red-500 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500 hover:text-white"><Trash2 size={14}/></button>
                        
                        <div className="flex items-start gap-3 pr-8">
                          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", 
                            item.unidad === 'm²' ? 'bg-emerald-500/10 text-emerald-500' :
                            item.unidad === 'm³' ? 'bg-blue-500/10 text-blue-500' :
                            item.unidad === 'ml' ? 'bg-amber-500/10 text-amber-500' : 'bg-purple-500/10 text-purple-500'
                          )}>
                            {item.unidad === 'm²' ? <Maximize size={18}/> : item.unidad === 'm³' ? <Box size={18}/> : item.unidad === 'ml' ? <Ruler size={18}/> : <Hash size={18}/>}
                          </div>
                          <div>
                            <h4 className="text-[13px] font-bold text-[var(--text-primary)] leading-tight mb-2 line-clamp-2">{item.descripcion}</h4>
                            <span className="text-[9px] text-[var(--text-secondary)] font-black uppercase tracking-widest bg-[var(--bg-elevated)] px-2 py-1 rounded-md border border-[var(--border-subtle)]">{item.categoria}</span>
                          </div>
                        </div>
                        
                        <div className="flex justify-between items-end border-t border-[var(--border-subtle)] pt-4 mt-auto">
                          <div>
                            <p className="text-[9px] text-[var(--text-muted)] font-black mb-1 uppercase tracking-widest">Cant.</p>
                            <p className="text-[15px] font-black text-[var(--text-primary)]">{item.cantidad.toLocaleString('es-CL', {maximumFractionDigits:2})} <span className="text-[11px] font-bold text-[var(--text-secondary)]">{item.unidad}</span></p>
                          </div>
                          <div className="text-right">
                            <p className="text-[9px] text-[var(--text-muted)] font-black mb-1 uppercase tracking-widest">Total Línea</p>
                            <p className="text-[15px] font-black text-emerald-600">{fmt(item.cantidad * item.precioUnit)}</p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}

          {/* ── Tab: APU ───────────────────────────────────────────────────── */}
          {tab === "apu" && (
            <motion.div
              key="apu"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
                <div className="flex-1">
                  <label className="block mb-2 text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider">
                    Partida analizada
                  </label>
                  <input
                    value={apuNombre}
                    onChange={(e) => setApuNombre(e.target.value)}
                    className={inputCls}
                    placeholder="Nombre de la partida a analizar..."
                  />
                </div>
              </div>

              <div className="bg-[var(--bg-surface)] rounded-[2rem] border border-[var(--border-subtle)] overflow-hidden">
                <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Calculator size={16} className="text-[var(--primary)]" />
                      <h2 className="text-[13px] font-black text-[var(--text-primary)] uppercase tracking-tight m-0">
                        APU — {apuNombre}
                      </h2>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] font-medium m-0">
                      Costo directo por unidad de medida
                    </p>
                  </div>
                  <button
                    onClick={addAPU}
                    className="flex items-center gap-2 px-4 py-2 bg-[var(--primary)]/10 border border-[var(--primary)]/20 rounded-xl text-[11px] font-black text-[var(--primary)] hover:bg-[var(--primary)]/20 transition-colors"
                  >
                    <Plus size={12} /> Agregar Recurso
                  </button>
                </div>

                {apuItems.length === 0 ? (
                  <div className="p-16 text-center">
                    <Calculator size={32} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" />
                    <p className="text-[13px] font-medium text-[var(--text-muted)] m-0">
                      Sin recursos. Agrega mano de obra, materiales y equipos.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                          {["Recurso", "Tipo", "Unidad", "Cantidad", "Precio Unit.", "Total", ""].map((h) => (
                            <th
                              key={h}
                              className="px-5 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.08em]"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {apuItems.map((item) => (
                          <tr
                            key={item.id}
                            className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-elevated)] transition-colors"
                          >
                            <td className="px-5 py-3">
                              <input
                                value={item.recurso}
                                onChange={(e) => updateAPU(item.id, "recurso", e.target.value)}
                                className={cn(inputCls, "w-48 !px-3 !py-2")}
                              />
                            </td>
                            <td className="px-5 py-3">
                              <select
                                value={item.tipo}
                                onChange={(e) =>
                                  updateAPU(item.id, "tipo", e.target.value as TipoAPU)
                                }
                                className={cn(
                                  "text-xs font-bold px-3 py-2 rounded-xl border border-transparent outline-none cursor-pointer",
                                  TIPO_COLORS[item.tipo],
                                )}
                              >
                                {Object.entries(TIPO_LABELS).map(([val, label]) => (
                                  <option key={val} value={val}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-5 py-3">
                              <input
                                value={item.unidad}
                                onChange={(e) => updateAPU(item.id, "unidad", e.target.value)}
                                className={cn(inputCls, "w-16 !px-3 !py-2")}
                              />
                            </td>
                            <td className="px-5 py-3">
                              <input
                                type="number"
                                value={item.cantidad}
                                step="0.01"
                                onChange={(e) => updateAPU(item.id, "cantidad", +e.target.value)}
                                className={cn(inputCls, "w-20 text-right !px-3 !py-2")}
                              />
                            </td>
                            <td className="px-5 py-3">
                              <input
                                type="number"
                                value={item.precio}
                                onChange={(e) => updateAPU(item.id, "precio", +e.target.value)}
                                className={cn(inputCls, "w-28 text-right !px-3 !py-2")}
                              />
                            </td>
                            <td className="px-5 py-3 text-[var(--primary)] font-black text-right whitespace-nowrap">
                              {fmt(item.cantidad * item.precio)}
                            </td>
                            <td className="px-5 py-3">
                              <button
                                onClick={() => deleteAPU(item.id)}
                                className="p-2 rounded-xl text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Totales APU */}
                    <div className="border-t border-[var(--border-subtle)] p-6 flex flex-col gap-2">
                      {[
                        { label: "Costo Directo Total / Unidad", value: apuTotal, bold: true, color: "text-[var(--text-primary)]" },
                        { label: "GG + Utilidad (25%)", value: apuTotal * 0.25, bold: false, color: "text-[var(--text-secondary)]" },
                        { label: "Precio Unitario Final (sin IVA)", value: apuTotal * 1.25, bold: true, color: "text-emerald-600" },
                      ].map((row) => (
                        <div key={row.label} className="flex items-center justify-between px-5 py-3 rounded-xl bg-[var(--bg-elevated)]">
                          <span className={cn("text-[11px] uppercase tracking-wider", row.bold ? "font-black" : "font-medium", "text-[var(--text-secondary)]")}>
                            {row.label}
                          </span>
                          <span className={cn("text-[14px]", row.bold ? "font-black" : "font-medium", row.color)}>
                            {fmt(row.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Modal de Medición / Calculadora ── */}
      <AnimatePresence>
        {measureTool && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={resetCalculator}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-[var(--bg-surface)] rounded-[2rem] border border-[var(--border-default)] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-default)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
                    {measureTool === "area" ? <Maximize size={18}/> : measureTool === "volumen" ? <Box size={18}/> : measureTool === "lineal" ? <Ruler size={18}/> : <Hash size={18}/>}
                  </div>
                  <div>
                    <h3 className="text-[15px] font-black text-[var(--text-primary)]">
                      Calculadora de {measureTool === 'area' ? 'Área' : measureTool === 'volumen' ? 'Volumen' : measureTool === 'lineal' ? 'Longitud' : 'Unidades'}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] font-medium">Ingresa las dimensiones para cubicar</p>
                  </div>
                </div>
                <button onClick={resetCalculator} className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-2 bg-[var(--bg-elevated)] rounded-full hover:bg-[var(--border-subtle)]"><X size={18}/></button>
              </div>

              <form onSubmit={handleSaveCalc} className="p-6 overflow-y-auto max-h-[70vh]">
                <div className="space-y-6">
                  
                  {/* Nombre y Categoría */}
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className={labelCls}>Nombre de Partida</label>
                      <input required autoFocus value={calcName} onChange={e => setCalcName(e.target.value)} className={inputCls} placeholder="Ej: Muros Hormigón Armado" />
                    </div>
                    <div>
                      <label className={labelCls}>Categoría</label>
                      <select value={calcCategoria} onChange={e => setCalcCategoria(e.target.value)} className={selectCls}>
                        {CATEGORIAS.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="h-px bg-[var(--border-default)] w-full" />

                  {/* Dimensiones */}
                  <div className="grid grid-cols-2 gap-4">
                    {(measureTool === "area" || measureTool === "volumen" || measureTool === "lineal") && (
                      <div>
                        <label className={labelCls}>Largo (m)</label>
                        <input type="number" step="0.01" required min="0" value={calcLargo} onChange={e => setCalcLargo(Number(e.target.value) || "")} className={inputCls} placeholder="0.0" />
                      </div>
                    )}
                    
                    {(measureTool === "area" || measureTool === "volumen") && (
                      <div>
                        <label className={labelCls}>Ancho/Alto (m)</label>
                        <input type="number" step="0.01" required min="0" value={calcAncho} onChange={e => setCalcAncho(Number(e.target.value) || "")} className={inputCls} placeholder="0.0" />
                      </div>
                    )}
                    
                    {measureTool === "volumen" && (
                      <div>
                        <label className={labelCls}>Espesor/Prof (m)</label>
                        <input type="number" step="0.01" required min="0" value={calcAlto} onChange={e => setCalcAlto(Number(e.target.value) || "")} className={inputCls} placeholder="0.0" />
                      </div>
                    )}
                    
                    <div>
                      <label className={labelCls}>Caras / Unidades</label>
                      <input type="number" step="1" required min="1" value={calcRepeticiones} onChange={e => setCalcRepeticiones(Number(e.target.value) || 1)} className={inputCls} placeholder="1" />
                    </div>
                  </div>

                  <div className="h-px bg-[var(--border-default)] w-full" />

                  {/* Precio Unitario */}
                  <div>
                    <label className={labelCls}>Precio Unitario ($ CLP)</label>
                    <input type="number" step="1" required min="0" value={calcPrecioUnit} onChange={e => setCalcPrecioUnit(Number(e.target.value) || "")} className={inputCls} placeholder="0" />
                  </div>

                </div>
              </form>
              
              {/* Resumen & Submit */}
              <div className="px-6 py-5 bg-[var(--bg-elevated)] border-t border-[var(--border-default)] flex items-center justify-between mt-auto">
                <div>
                  <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Total Calculado</p>
                  <p className="text-[18px] font-black text-[var(--text-primary)]">
                    {computedCantidad.toLocaleString('es-CL', {maximumFractionDigits:2})} <span className="text-[12px] font-bold text-[var(--text-secondary)]">{measureTool === 'area' ? 'm²' : measureTool === 'volumen' ? 'm³' : measureTool === 'lineal' ? 'ml' : 'un'}</span>
                  </p>
                </div>
                <button onClick={handleSaveCalc} disabled={!calcName.trim() || computedCantidad <= 0} className="px-8 py-3.5 bg-[var(--primary)] text-white rounded-xl text-[13px] font-bold shadow-lg shadow-[var(--primary)]/20 hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:hover:translate-y-0 disabled:shadow-none disabled:cursor-not-allowed">
                  Guardar
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Memoria Preview ─────────────────────────────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Cubicación y Presupuesto"
        normativa="MINVU / Mercado Local CL"
        proyecto={{
          nombre: proyecto?.nombre ?? "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
          {
            titulo: "1. Descripción del Proyecto",
            contenido:
              `Cubicación y presupuesto de obras. Total de partidas: ${items.length} ítems. Categorías incluidas: ${[...new Set(items.map((i) => i.categoria))].join(", ")}.`,
          },
          {
            titulo: "2. Resumen por Categoría",
            contenido: resumen.porCategoria
              .map((c) => `${c.cat}: ${fmt(c.subtotal)}`)
              .join("\n"),
          },
          {
            titulo: "3. Análisis de Precios Unitarios",
            contenido: `APU analizada: ${apuNombre}\nCosto directo: ${fmt(apuTotal)}\nCon GG+Util (25%): ${fmt(apuTotal * 1.25)}`,
          },
          {
            titulo: "4. Presupuesto General",
            contenido: `Neto (sin IVA): ${fmt(resumen.neto)}\nIVA 19%: ${fmt(resumen.iva)}\nTOTAL con IVA: ${fmt(resumen.total)}`,
          },
          {
            titulo: "5. Observaciones",
            contenido: `Precios referenciales al ${new Date().toLocaleDateString("es-CL")}. Valores en CLP sin reajuste. Se recomienda actualizar precios unitarios con cotizaciones formales antes de la licitación.`,
          },
        ]}
      />
    </EngineeringPageShell>
  );
}
