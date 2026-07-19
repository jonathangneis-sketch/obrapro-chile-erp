"use client";

/**
 * CUBICACIÓN Y PRESUPUESTO — Módulo con Persistencia Firebase
 * Reescrito para conectar a Firestore mediante useEstadoHerramienta.
 *
 * Tabs:
 *  1. Cubicación / Itemizado — partidas de obra con precios unitarios
 *  2. APU — Análisis de Precios Unitarios para una partida específica
 *
 * ObraPro Chile — Julio 2026
 */

import React, { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Ruler,
  Plus,
  Trash2,
  Download,
  Eye,
  ChevronLeft,
  Save,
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

  // ── Persistencia Firebase via useEstadoHerramienta ───────────────────────
  const { estado, setEstado, cargando, guardando, version } =
    useEstadoHerramienta<CubicacionEstado>(
      proyectoId,
      "cubicaciones",
      ESTADO_INICIAL,
    );

  const { items, apuItems, apuNombre, categoriaFiltro } = estado;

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

  // ── Acciones ──────────────────────────────────────────────────────────────

  const addItem = () =>
    setItems((p) => [
      ...p,
      {
        id: uid(),
        partida: `${p.length + 1}.0`,
        descripcion: "Nueva partida",
        unidad: "m²",
        cantidad: 1,
        precioUnit: 0,
        categoria: "Otros",
      },
    ]);

  const updateItem = (id: string, f: keyof ItemCubicacion, v: string | number) =>
    setItems((p) => p.map((i) => (i.id === id ? { ...i, [f]: v } : i)));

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
    "bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-2.5 py-1.5 text-[var(--text-primary)] text-xs outline-none focus:border-[var(--primary)] transition-colors";
  const selectCls = `${inputCls} cursor-pointer`;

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
          {/* Estado de guardado */}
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

          <button
            className="flex items-center gap-2 px-4 py-2 bg-[var(--primary)] text-white rounded-xl text-xs font-bold hover:opacity-90 transition-opacity"
            onClick={() => requirePro(() => {}, "pdfExport")}
          >
            <Download size={14} /> Exportar Excel
          </button>
        </div>
      }
    >
      <div className="px-5 pt-4 flex flex-col gap-8 min-h-screen">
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
        {/* ── Tab: Cubicación ─────────────────────────────────────────────── */}
        {tab === "cubicacion" && (
          <motion.div
            key="cubicacion"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-col gap-6"
          >
            {/* Filtro por categoría */}
            <div className="flex gap-2 flex-wrap">
              {["Todos", ...CATEGORIAS].map((c) => (
                <button
                  key={c}
                  onClick={() => setCategoriaFiltro(c)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all",
                    categoriaFiltro === c
                      ? "bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/30"
                      : "bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-secondary)]",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Tabla de partidas */}
            <div className="bg-[var(--bg-surface)] rounded-[2rem] border border-[var(--border-subtle)] overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
                <div>
                  <h2 className="text-[13px] font-black text-[var(--text-primary)] uppercase tracking-tight m-0">
                    Itemizado de Obras
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5 m-0">
                    {filteredItems.length} partida{filteredItems.length !== 1 ? "s" : ""}
                    {categoriaFiltro !== "Todos" ? ` en ${categoriaFiltro}` : " en total"}
                  </p>
                </div>
                <button
                  onClick={addItem}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-[11px] font-black text-emerald-600 hover:bg-emerald-500/20 transition-colors"
                >
                  <Plus size={12} /> Agregar Partida
                </button>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-16 text-center">
                  <Ruler size={32} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" />
                  <p className="text-[13px] font-medium text-[var(--text-muted)] m-0">
                    Sin partidas. Haz clic en "Agregar Partida" para comenzar.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        {["Ítem", "Descripción", "Unid.", "Cantidad", "P. Unit.", "Subtotal", "Categoría", ""].map(
                          (h) => (
                            <th
                              key={h}
                              className="px-4 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.08em] whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-elevated)] transition-colors"
                        >
                          <td className="px-4 py-3">
                            <input
                              value={item.partida}
                              onChange={(e) => updateItem(item.id, "partida", e.target.value)}
                              className={cn(inputCls, "w-14")}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              value={item.descripcion}
                              onChange={(e) => updateItem(item.id, "descripcion", e.target.value)}
                              className={cn(inputCls, "w-56")}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={item.unidad}
                              onChange={(e) => updateItem(item.id, "unidad", e.target.value)}
                              className={cn(selectCls, "w-16")}
                            >
                              {UNIDADES.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              value={item.cantidad}
                              step="0.01"
                              onChange={(e) => updateItem(item.id, "cantidad", +e.target.value)}
                              className={cn(inputCls, "w-20 text-right")}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              value={item.precioUnit}
                              onChange={(e) => updateItem(item.id, "precioUnit", +e.target.value)}
                              className={cn(inputCls, "w-28 text-right")}
                            />
                          </td>
                          <td className="px-4 py-3 text-emerald-600 font-black text-right whitespace-nowrap">
                            {fmt(item.cantidad * item.precioUnit)}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={item.categoria}
                              onChange={(e) => updateItem(item.id, "categoria", e.target.value)}
                              className={cn(selectCls, "w-36")}
                            >
                              {CATEGORIAS.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => deleteItem(item.id)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Resumen por categoría */}
              {resumen.porCategoria.length > 0 && (
                <div className="border-t border-[var(--border-subtle)] p-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {resumen.porCategoria.map((c) => (
                    <div
                      key={c.cat}
                      className="flex items-center justify-between px-3 py-2.5 bg-[var(--bg-base)] rounded-xl border border-[var(--border-subtle)]"
                    >
                      <span className="text-[10px] text-[var(--text-muted)] font-bold uppercase truncate mr-2">
                        {c.cat}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-black whitespace-nowrap">
                        {fmt(c.subtotal)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between px-3 py-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20 col-span-full lg:col-span-1">
                    <span className="text-[10px] text-emerald-700 font-black uppercase">
                      Total con IVA
                    </span>
                    <span className="text-[10px] text-emerald-600 font-black">
                      {fmt(resumen.total)}
                    </span>
                  </div>
                </div>
              )}
            </div>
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
                  className="w-full max-w-lg px-4 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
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
                              className={cn(inputCls, "w-48")}
                            />
                          </td>
                          <td className="px-5 py-3">
                            <select
                              value={item.tipo}
                              onChange={(e) =>
                                updateAPU(item.id, "tipo", e.target.value as TipoAPU)
                              }
                              className={cn(
                                "text-xs font-bold px-2.5 py-1.5 rounded-lg border border-transparent outline-none cursor-pointer",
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
                              className={cn(inputCls, "w-16")}
                            />
                          </td>
                          <td className="px-5 py-3">
                            <input
                              type="number"
                              value={item.cantidad}
                              step="0.01"
                              onChange={(e) => updateAPU(item.id, "cantidad", +e.target.value)}
                              className={cn(inputCls, "w-20 text-right")}
                            />
                          </td>
                          <td className="px-5 py-3">
                            <input
                              type="number"
                              value={item.precio}
                              onChange={(e) => updateAPU(item.id, "precio", +e.target.value)}
                              className={cn(inputCls, "w-28 text-right")}
                            />
                          </td>
                          <td className="px-5 py-3 text-[var(--primary)] font-black text-right whitespace-nowrap">
                            {fmt(item.cantidad * item.precio)}
                          </td>
                          <td className="px-5 py-3">
                            <button
                              onClick={() => deleteAPU(item.id)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                              <Trash2 size={14} />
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
                      <div key={row.label} className="flex items-center justify-between px-4 py-2 rounded-xl bg-[var(--bg-elevated)]">
                        <span className={cn("text-[11px] uppercase tracking-wider", row.bold ? "font-black" : "font-medium", "text-[var(--text-secondary)]")}>
                          {row.label}
                        </span>
                        <span className={cn("text-[13px]", row.bold ? "font-black" : "font-medium", row.color)}>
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
      </div>
    </EngineeringPageShell>
  );
}
