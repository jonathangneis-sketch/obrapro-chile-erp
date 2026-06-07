"use client";

/**
 * PRESUPUESTO MAESTRO — Cierre Financiero NCh 1156
 * Capítulos + partidas + CD + GG + Utilidad + Imprevistos + IVA 19%
 */

import React, { useState, useMemo, startTransition, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, ChevronLeft, FileDown, Activity,
  ChevronDown, ChevronUp, BarChart3, BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { type PartidaAPU, type ConfiguracionCierre } from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156, UNIDADES_MEDIDA } from "@/lib/data/apuData";
import CatalogoPicker from "@/components/engineering/presupuesto/CatalogoPicker";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ─── Tipos ──────────────────────────────────────────────────────────────────

interface Capitulo {
  id: string;
  nombre: string;
  partidas: PartidaAPU[];
}

let _uidCtr = 0;
function uid() { return `item_${++_uidCtr}`; }
function fmt(n: number) { return "$ " + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

function nuevaPartida(capitulo: string): PartidaAPU {
  return {
    id: uid(),
    codigo: `${capitulo}.1`,
    descripcion: "Nueva partida",
    unidad: "m2",
    cantidad: 1,
    precioUnitario: 0,
    totalNeto: 0,
  };
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function PresupuestoPage() {
  const [nombreProyecto, setNombreProyecto] = useState("Proyecto sin nombre");
  const [mandante, setMandante] = useState("Mandante");
  const [contratista, setContratista] = useState("Contratista");
  const [fecha, setFecha] = useState(new Date().toLocaleDateString("es-CL"));

  const [capitulos, setCapitulos] = useState<Capitulo[]>(() =>
    CAPITULOS_NCH1156.map(c => ({
      id: c.id,
      nombre: c.nombre,
      partidas: [],
    }))
  );

  const [cierre, setCierre] = useState<ConfiguracionCierre>({
    gastosGeneralesPct: 12,
    utilidadPct: 8,
    imprevistosPct: 3,
  });

  const [openCapitulos, setOpenCapitulos] = useState<Set<string>>(new Set(["1"]));
  const [memoriaVisible, setMemoriaVisible] = useState(false);
  // null = cerrado; string = capituloId que abrió el picker
  const [pickerCapitulo, setPickerCapitulo] = useState<string | null>(null);

  // ── Persistencia por proyecto activo ────────────────────────────────────────
  const { meta, proyectoId } = useProyectoActivo();

  // Cargar estado guardado cuando se identifica el proyecto activo
  useEffect(() => {
    if (!proyectoId) return;
    if (meta?.nombre) setNombreProyecto(meta.nombre);
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_presupuesto`);
      if (!raw) return;
      const payload = JSON.parse(raw) as {
        capitulos?: Capitulo[];
        cierre?: ConfiguracionCierre;
        mandante?: string;
        contratista?: string;
      };
      if (Array.isArray(payload.capitulos) && payload.capitulos.length > 0)
        setCapitulos(payload.capitulos);
      if (payload.cierre) setCierre(payload.cierre);
      if (payload.mandante) setMandante(payload.mandante);
      if (payload.contratista) setContratista(payload.contratista);
    } catch { /* ignore — datos corruptos */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectoId]);

  // Guardar en cada cambio
  useEffect(() => {
    if (!proyectoId) return;
    try {
      localStorage.setItem(
        `proyecto_${proyectoId}_presupuesto`,
        JSON.stringify({ capitulos, cierre, nombreProyecto, mandante, contratista, savedAt: Date.now() })
      );
    } catch { /* quota exceeded */ }
  }, [capitulos, cierre, nombreProyecto, mandante, contratista, proyectoId]);

  // ─── Cálculos ──────────────────────────────────────────────────────────────
  const resumen = useMemo(() => {
    const calcCapitulos = capitulos.map(cap => {
      const partidas = cap.partidas.map(p => ({
        ...p,
        totalNeto: p.cantidad * p.precioUnitario,
      }));
      const subtotal = partidas.reduce((s, p) => s + (p.totalNeto ?? 0), 0);
      return { ...cap, partidas, subtotal };
    });

    const costoDirecto = calcCapitulos.reduce((s, c) => s + c.subtotal, 0);
    const gg = costoDirecto * cierre.gastosGeneralesPct / 100;
    const util = costoDirecto * cierre.utilidadPct / 100;
    const impr = costoDirecto * cierre.imprevistosPct / 100;
    const subtotalNeto = costoDirecto + gg + util + impr;
    const iva = subtotalNeto * 0.19;
    const total = subtotalNeto + iva;
    return { calcCapitulos, costoDirecto, gg, util, impr, subtotalNeto, iva, total };
  }, [capitulos, cierre]);

  // ─── Handlers ──────────────────────────────────────────────────────────────
  const toggleCapitulo = (id: string) => {
    setOpenCapitulos(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const addPartida = (capId: string) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? { ...c, partidas: [...c.partidas, nuevaPartida(capId)] } : c
    )));
  };

  const removePartida = (capId: string, pid: string) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? { ...c, partidas: c.partidas.filter(p => p.id !== pid) } : c
    )));
  };

  const updatePartida = (capId: string, pid: string, patch: Partial<PartidaAPU>) => {
    startTransition(() => setCapitulos(prev => prev.map(c =>
      c.id === capId ? {
        ...c,
        partidas: c.partidas.map(p => {
          if (p.id !== pid) return p;
          const merged = { ...p, ...patch };
          return { ...merged, totalNeto: merged.cantidad * merged.precioUnitario };
        }),
      } : c
    )));
  };

  // ─── PDF Export ───────────────────────────────────────────────────────────
  const exportarPDF = () => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });

    // Portada
    doc.setFillColor(9, 9, 11); doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(245, 158, 11); doc.setFontSize(20); doc.setFont("helvetica", "bold");
    doc.text("PRESUPUESTO OFICIAL DE OBRA", 105, 50, { align: "center" });
    doc.setTextColor(255, 255, 255); doc.setFontSize(14);
    doc.text(nombreProyecto, 105, 65, { align: "center" });
    doc.setFontSize(9); doc.setTextColor(148, 163, 184);
    doc.text(`Mandante: ${mandante}  |  Contratista: ${contratista}`, 105, 78, { align: "center" });
    doc.text(`Fecha: ${fecha}  |  Normativa: NCh 1156`, 105, 86, { align: "center" });
    doc.setFontSize(12); doc.setTextColor(245, 158, 11);
    doc.text(`TOTAL PRESUPUESTO: ${fmt(resumen.total)}`, 105, 102, { align: "center" });

    // Tablas por capítulo
    doc.addPage();
    let y = 20;
    for (const cap of resumen.calcCapitulos) {
      if (cap.partidas.length === 0) continue;
      doc.setFontSize(10); doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold");
      doc.text(`CAPÍTULO ${cap.id}: ${cap.nombre.toUpperCase()}`, 14, y); y += 5;
      autoTable(doc, {
        startY: y,
        head: [["Código", "Descripción", "Unidad", "Cantidad", "P. Unitario ($)", "Total Neto ($)"]],
        body: cap.partidas.map(p => [
          p.codigo, p.descripcion, p.unidad,
          p.cantidad.toLocaleString("es-CL"),
          p.precioUnitario.toFixed(0),
          (p.totalNeto ?? 0).toFixed(0),
        ]),
        foot: [["", "", "", "", "SUBTOTAL CAPÍTULO:", cap.subtotal.toFixed(0)]],
        styles: { fontSize: 8, textColor: [30, 30, 40] },
        headStyles: { fillColor: [100, 80, 5], textColor: [255, 255, 255] },
        footStyles: { fillColor: [255, 240, 180], fontStyle: "bold", textColor: [40, 30, 5] },
      });
      y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 10;
      if (y > 240) { doc.addPage(); y = 20; }
    }

    // Cierre financiero
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(255, 255, 255);
    doc.text("CIERRE FINANCIERO", 14, y);
    autoTable(doc, {
      startY: y + 5,
      body: [
        ["COSTO DIRECTO (CD)", fmt(resumen.costoDirecto)],
        [`Gastos Generales (${cierre.gastosGeneralesPct}% CD)`, fmt(resumen.gg)],
        [`Utilidad (${cierre.utilidadPct}% CD)`, fmt(resumen.util)],
        [`Imprevistos (${cierre.imprevistosPct}% CD)`, fmt(resumen.impr)],
        ["SUBTOTAL NETO", fmt(resumen.subtotalNeto)],
        ["IVA 19%", fmt(resumen.iva)],
        ["TOTAL PRESUPUESTO", fmt(resumen.total)],
      ],
      styles: { fontSize: 9, textColor: [30, 30, 40] },
      columnStyles: { 0: { fontStyle: "bold" }, 1: { halign: "right" } },
      alternateRowStyles: { fillColor: [245, 248, 230] },
    });

    doc.save(`Presupuesto_${nombreProyecto.replace(/\s/g, "_")}.pdf`);
  };

  // ─── Render ──────────────────────────────────────────────────────────────

  // Estilos reutilizables Blueprint Glass UI
  const card = { background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" } as React.CSSProperties;
  const inputSt = { background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" } as React.CSSProperties;
  const labelSt = { color: "var(--text-muted)" } as React.CSSProperties;

  return (
    <div className="min-h-screen p-4 md:p-8 pb-24" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>

      {/* HEADER */}
      <div className="relative overflow-hidden rounded-2xl p-6 mb-6 border" style={card}>
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link
              href="/dashboard/herramientas"
              className="flex items-center gap-2 px-4 py-2.5 mt-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
            >
              <ChevronLeft size={14} /> Volver
            </Link>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--primary)" }} />
                <span className="text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: "var(--text-muted)" }}>Herramienta Activa</span>
              </div>
              <h1 className="text-3xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
                Presupuesto Maestro
              </h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
                NCh 1156 — CD + GG + Utilidad + Imprevistos + IVA 19%
              </p>
            </div>
          </div>
          <button
            onClick={exportarPDF}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all hover:scale-105"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <FileDown size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* KPIs cierre */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {[
          { label: "Costo Directo",        value: fmt(resumen.costoDirecto),                           color: "var(--text-primary)" },
          { label: "GG + Utilidad + Impr.", value: fmt(resumen.gg + resumen.util + resumen.impr),       color: "#D97706"             },
          { label: "Subtotal Neto",         value: fmt(resumen.subtotalNeto),                           color: "var(--text-primary)" },
          { label: "TOTAL c/IVA",           value: fmt(resumen.total),                                  color: "#16A34A"             },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-2xl p-4 border" style={card}>
            <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={labelSt}>{label}</p>
            <p className="text-lg font-black truncate" style={{ color, fontFamily: "JetBrains Mono, monospace" }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Datos del proyecto */}
      <div className="rounded-2xl p-5 mb-4 border" style={card}>
        <h2 className="text-[10px] font-black uppercase tracking-widest mb-4" style={labelSt}>Datos del Proyecto</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Nombre del Proyecto",  val: nombreProyecto, set: setNombreProyecto },
            { label: "Mandante / Propietario", val: mandante,     set: setMandante },
            { label: "Contratista / Empresa",  val: contratista,  set: setContratista },
            { label: "Fecha",                  val: fecha,        set: setFecha },
          ].map(({ label, val, set }) => (
            <div key={label} className="flex flex-col gap-1">
              <label className="text-[9px] font-bold uppercase" style={labelSt}>{label}</label>
              <input
                value={val}
                onChange={e => set(e.target.value)}
                className="w-full p-3 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                style={inputSt}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Cierre financiero */}
      <div className="rounded-2xl p-5 mb-4 border" style={card}>
        <h2 className="text-[10px] font-black uppercase tracking-widest mb-4" style={labelSt}>Parámetros Cierre Financiero</h2>
        <div className="grid grid-cols-3 gap-4 mb-4">
          {[
            { label: "Gastos Generales (%)", val: cierre.gastosGeneralesPct, key: "gastosGeneralesPct" as const },
            { label: "Utilidad (%)",          val: cierre.utilidadPct,       key: "utilidadPct" as const },
            { label: "Imprevistos (%)",        val: cierre.imprevistosPct,    key: "imprevistosPct" as const },
          ].map(({ label, val, key }) => (
            <div key={key} className="flex flex-col gap-1">
              <label className="text-[9px] font-bold uppercase" style={labelSt}>{label}</label>
              <input
                type="number" step="0.5" value={val}
                onChange={e => setCierre(c => ({ ...c, [key]: Number(e.target.value) }))}
                className="w-full p-3 rounded-xl text-sm font-bold focus:outline-none text-right"
                style={{ ...inputSt, fontFamily: "JetBrains Mono, monospace" }}
              />
            </div>
          ))}
        </div>
        {/* Tabla cierre */}
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--border-subtle)" }}>
          <table className="w-full">
            <tbody>
              {[
                { label: "Costo Directo (CD)",                               val: resumen.costoDirecto,  bold: false, color: "var(--text-primary)" },
                { label: `+ Gastos Generales (${cierre.gastosGeneralesPct}%)`, val: resumen.gg,           bold: false, color: "#D97706"             },
                { label: `+ Utilidad (${cierre.utilidadPct}%)`,              val: resumen.util,          bold: false, color: "#D97706"             },
                { label: `+ Imprevistos (${cierre.imprevistosPct}%)`,        val: resumen.impr,          bold: false, color: "#D97706"             },
                { label: "= Subtotal Neto",                                   val: resumen.subtotalNeto,  bold: true,  color: "var(--text-primary)" },
                { label: "+ IVA 19%",                                         val: resumen.iva,           bold: false, color: "#DC2626"             },
                { label: "= TOTAL PRESUPUESTO",                               val: resumen.total,         bold: true,  color: "#16A34A"             },
              ].map(({ label, val, bold, color }) => (
                <tr key={label} className="border-b" style={{ borderColor: "var(--border-subtle)" }}>
                  <td className="px-4 py-2.5 text-xs" style={{ color: bold ? "var(--text-primary)" : "var(--text-secondary)", fontWeight: bold ? 900 : 500 }}>{label}</td>
                  <td className="px-4 py-2.5 text-right text-xs font-black" style={{ color, fontFamily: "JetBrains Mono, monospace" }}>{fmt(val)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Capítulos con partidas */}
      {capitulos.map(cap => {
        const capCalc = resumen.calcCapitulos.find(c => c.id === cap.id);
        const isOpen = openCapitulos.has(cap.id);
        return (
          <div key={cap.id} className="rounded-2xl overflow-hidden mb-3 border" style={card}>
            <div className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-[rgba(45,107,228,0.03)] transition-colors" onClick={() => toggleCapitulo(cap.id)}>
              <div className="flex items-center gap-3">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm"
                  style={{ background: "rgba(217,119,6,0.12)", color: "#D97706" }}
                >{cap.id}</span>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-widest" style={{ color: "var(--text-primary)" }}>{cap.nombre}</p>
                  <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{cap.partidas.length} partida{cap.partidas.length !== 1 ? "s" : ""}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <p className="text-base font-black" style={{ color: "#D97706", fontFamily: "JetBrains Mono, monospace" }}>{fmt(capCalc?.subtotal ?? 0)}</p>
                {isOpen ? <ChevronUp size={16} style={{ color: "var(--text-muted)" }} /> : <ChevronDown size={16} style={{ color: "var(--text-muted)" }} />}
              </div>
            </div>
            <AnimatePresence>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
                    {cap.partidas.length === 0 ? (
                      <p className="px-5 py-4 text-xs text-center" style={{ color: "var(--text-muted)" }}>Sin partidas — agrega una o importa desde el Catálogo.</p>
                    ) : (
                      <table className="w-full">
                        <thead>
                          <tr style={{ background: "var(--bg-elevated)" }}>
                            {["Código", "Descripción", "Unidad", "Cantidad", "P. Unitario ($)", "Total Neto ($)", ""].map(h => (
                              <th key={h} className="px-3 py-2 text-left font-black text-[9px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {cap.partidas.map(p => {
                            const pCalc = capCalc?.partidas.find(x => x.id === p.id);
                            return (
                              <tr key={p.id} className="border-b hover:bg-[rgba(45,107,228,0.02)] transition-colors" style={{ borderColor: "var(--border-subtle)" }}>
                                <td className="px-3 py-2">
                                  <input value={p.codigo} onChange={e => updatePartida(cap.id, p.id, { codigo: e.target.value })} className="rounded px-1 py-0.5 text-[9px] w-14 focus:outline-none" style={inputSt} />
                                </td>
                                <td className="px-3 py-2">
                                  <input value={p.descripcion} onChange={e => updatePartida(cap.id, p.id, { descripcion: e.target.value })} className="rounded px-2 py-0.5 text-[9px] w-48 focus:outline-none" style={inputSt} />
                                </td>
                                <td className="px-3 py-2">
                                  <select value={p.unidad} onChange={e => updatePartida(cap.id, p.id, { unidad: e.target.value })} className="rounded px-1 py-0.5 text-[9px] focus:outline-none" style={inputSt}>
                                    {UNIDADES_MEDIDA.map(u => <option key={u} value={u}>{u}</option>)}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <input type="number" value={p.cantidad} onChange={e => updatePartida(cap.id, p.id, { cantidad: Number(e.target.value) })} className="rounded px-2 py-0.5 text-[9px] w-20 focus:outline-none text-right" style={inputSt} />
                                </td>
                                <td className="px-3 py-2">
                                  <input type="number" value={p.precioUnitario} onChange={e => updatePartida(cap.id, p.id, { precioUnitario: Number(e.target.value) })} className="rounded px-2 py-0.5 text-[9px] w-28 focus:outline-none text-right" style={{ ...inputSt, fontFamily: "JetBrains Mono" }} />
                                </td>
                                <td className="px-3 py-2 font-black text-[11px]" style={{ color: "#D97706", fontFamily: "JetBrains Mono" }}>{fmt(pCalc?.totalNeto ?? 0)}</td>
                                <td className="px-3 py-2">
                                  <button onClick={() => removePartida(cap.id, p.id)} className="transition-colors hover:text-red-500" style={{ color: "var(--text-muted)" }}>
                                    <Trash2 size={11} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr style={{ background: "rgba(217,119,6,0.08)" }}>
                            <td colSpan={5} className="px-3 py-2 text-[9px] uppercase font-black" style={{ color: "var(--text-muted)" }}>Subtotal Capítulo {cap.id}</td>
                            <td className="px-3 py-2 font-black" style={{ color: "#D97706", fontFamily: "JetBrains Mono" }}>{fmt(capCalc?.subtotal ?? 0)}</td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    )}
                    <div className="px-5 py-3 border-t flex items-center gap-4" style={{ borderColor: "var(--border-subtle)" }}>
                      <button onClick={() => addPartida(cap.id)} className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider transition-colors" style={{ color: "#D97706" }}>
                        <Plus size={10} /> Agregar partida en Cap. {cap.id}
                      </button>
                      <button
                        onClick={() => { setPickerCapitulo(cap.id); setOpenCapitulos(prev => { const n = new Set(prev); n.add(cap.id); return n; }); }}
                        className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider transition-colors"
                        style={{ color: "var(--primary)" }}
                        title="Importar precio unitario calculado desde el Catálogo Maestro (Edificio Ñuñoa 2024)"
                      >
                        <BookOpen size={10} /> Desde Catálogo
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}

      {/* Nota normativa */}
      <div className="rounded-2xl p-4 mt-2 border" style={card}>
        <p className="text-[9px] uppercase tracking-widest leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Normativa: NCh 1156 · NCh 353 · IVA 19% (D.L. 825). &ldquo;Desde Catálogo&rdquo;: importa precios referenciales Edificio Ñuñoa 2024. Actualizar semestralmente.
        </p>
      </div>

      {/* Picker del catálogo maestro */}
      {pickerCapitulo !== null && (
        <CatalogoPicker
          mode="partida"
          capituloActivo={pickerCapitulo}
          onSelectPartida={(partida) => {
            startTransition(() =>
              setCapitulos((prev) =>
                prev.map((c) =>
                  c.id === pickerCapitulo
                    ? { ...c, partidas: [...c.partidas, partida] }
                    : c
                )
              )
            );
          }}
          onClose={() => setPickerCapitulo(null)}
        />
      )}
    </div>
  );
}
