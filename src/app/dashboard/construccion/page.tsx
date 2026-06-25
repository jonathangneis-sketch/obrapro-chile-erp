"use client";

/**
 * LIBRO DE OBRA DIGITAL — DS594 / NCh ISO 9001 / Registro ITO
 * Persistencia: localStorage por proyecto activo
 */

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  HardHat, ChevronLeft, Plus, Trash2, ChevronDown, ChevronUp,
  CloudSun, CloudRain, Cloud, Sun, AlertTriangle, CheckCircle2,
  FileText, Users, Package, FileDown,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useProyectoActivo } from "@/lib/hooks/useProyectoActivo";

// ── Tipos ────────────────────────────────────────────────────────────────────

type Clima = "soleado" | "nublado" | "lluvia" | "viento";
type TipoRegistro = "avance" | "ito" | "seguridad" | "material" | "incidente";

interface RegistroObra {
  id: string;
  fecha: string;
  hora: string;
  tipo: TipoRegistro;
  clima: Clima;
  temperatura: number;
  personalEnObra: number;
  actividades: string;
  materialesRecibidos: string;
  observaciones: string;
  responsable: string;
}

let _uid = 0;
function uid() { return `reg_${Date.now()}_${++_uid}`; }

// ── Configuración visual ─────────────────────────────────────────────────────

const TIPOS: Record<TipoRegistro, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  avance:    { label: "Avance de Obra",  color: "#2D6BE4", bg: "rgba(45,107,228,0.12)",  icon: HardHat       },
  ito:       { label: "Instrucción ITO", color: "#D97706", bg: "rgba(217,119,6,0.12)",   icon: FileText      },
  seguridad: { label: "Seguridad DS594", color: "#DC2626", bg: "rgba(220,38,38,0.12)",   icon: AlertTriangle },
  material:  { label: "Recepción Mat.",  color: "#16A34A", bg: "rgba(22,163,74,0.12)",   icon: Package       },
  incidente: { label: "Incidente",       color: "#7C3AED", bg: "rgba(124,58,237,0.12)",  icon: AlertTriangle },
};

const CLIMAS: Record<Clima, { label: string; icon: React.ElementType }> = {
  soleado: { label: "Soleado", icon: Sun      },
  nublado: { label: "Nublado", icon: Cloud    },
  lluvia:  { label: "Lluvia",  icon: CloudRain },
  viento:  { label: "Viento",  icon: CloudSun  },
};

function nuevoRegistro(): RegistroObra {
  const ahora = new Date();
  return {
    id: uid(),
    fecha: ahora.toISOString().split("T")[0],
    hora: ahora.toTimeString().slice(0, 5),
    tipo: "avance",
    clima: "soleado",
    temperatura: 18,
    personalEnObra: 0,
    actividades: "",
    materialesRecibidos: "",
    observaciones: "",
    responsable: "",
  };
}

// ── Componente principal ─────────────────────────────────────────────────────

export default function ConstruccionPage() {
  const { meta, proyectoId } = useProyectoActivo();
  const [registros, setRegistros] = useState<RegistroObra[]>([]);
  const [cargando, setCargando] = useState(true);
  const [expandido, setExpandido] = useState<string | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<TipoRegistro | "todos">("todos");

  // Persistencia
  useEffect(() => {
    setCargando(true);
    if (!proyectoId) { setCargando(false); return; }
    try {
      const raw = localStorage.getItem(`proyecto_${proyectoId}_libroobra`);
      setRegistros(raw ? (JSON.parse(raw) as RegistroObra[]) : []);
    } catch { setRegistros([]); }
    finally { setCargando(false); }
  }, [proyectoId]);

  useEffect(() => {
    if (!proyectoId) return;
    try { localStorage.setItem(`proyecto_${proyectoId}_libroobra`, JSON.stringify(registros)); }
    catch { /* quota */ }
  }, [registros, proyectoId]);

  const agregar = useCallback(() => {
    const r = nuevoRegistro();
    setRegistros(prev => [r, ...prev]);
    setExpandido(r.id);
  }, []);

  const actualizar = useCallback(<K extends keyof RegistroObra>(id: string, campo: K, valor: RegistroObra[K]) => {
    setRegistros(prev => prev.map(r => r.id === id ? { ...r, [campo]: valor } : r));
  }, []);

  const eliminar = useCallback((id: string) => {
    setRegistros(prev => prev.filter(r => r.id !== id));
    setExpandido(null);
  }, []);

  // Filtro
  const registrosFiltrados = filtroTipo === "todos"
    ? registros
    : registros.filter(r => r.tipo === filtroTipo);

  // KPIs
  const diasRegistrados = new Set(registros.map(r => r.fecha)).size;
  const ultimoRegistro = registros[0]?.fecha ?? "—";
  const totalPersonal = registros.reduce((s, r) => s + r.personalEnObra, 0);
  const incidentes = registros.filter(r => r.tipo === "incidente").length;

  const kpis = [
    { label: "Días de Obra",    valor: String(diasRegistrados), color: "var(--primary)"    },
    { label: "Último Registro", valor: ultimoRegistro,          color: "var(--text-primary)", mono: false },
    { label: "Personal Acum.",  valor: String(totalPersonal),   color: "#16A34A"            },
    { label: "Incidentes",      valor: String(incidentes),      color: incidentes > 0 ? "#DC2626" : "#16A34A" },
  ];

  // ── Exportar Parte Diario PDF ─────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const proyecto = meta?.nombre ?? proyectoId ?? "Proyecto";

    // ── Encabezado institucional ──────────────────────────────────────────
    doc.setFillColor(30, 58, 95);           // azul blueprint #1E3A5F
    doc.rect(0, 0, W, 38, "F");
    doc.setFillColor(45, 107, 228);         // acento #2D6BE4
    doc.rect(0, 36, W, 2, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15); doc.setFont("helvetica", "bold");
    doc.text("LIBRO DE OBRA DIGITAL", 14, 16);
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.setTextColor(180, 200, 230);
    doc.text(`Proyecto: ${proyecto.toUpperCase()}`, 14, 24);
    doc.text("Normativa: DS N°594 MINSAL · NCh ISO 9001 · OGUC Art. 1.4.1", 14, 30);
    doc.text(`Emisión: ${new Date().toLocaleDateString("es-CL")}`, W - 50, 30);

    // ── KPIs resumen ──────────────────────────────────────────────────────
    let y = 46;
    doc.setFontSize(8); doc.setTextColor(80, 80, 80); doc.setFont("helvetica", "bold");
    const kpiData = [
      ["Días registrados", String(diasRegistrados)],
      ["Total registros", String(registros.length)],
      ["Personal acumulado", String(totalPersonal)],
      ["Incidentes", String(incidentes)],
    ];
    autoTable(doc, {
      startY: y,
      body: kpiData,
      theme: "plain",
      styles: { fontSize: 8, cellPadding: 1.5 },
      columnStyles: { 0: { fontStyle: "bold", textColor: [30, 58, 95], cellWidth: 60 }, 1: { textColor: [45, 107, 228], fontStyle: "bold" } },
      margin: { left: 14, right: 14 },
      tableWidth: 80,
    });

    // ── Registros agrupados por fecha ─────────────────────────────────────
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

    // Agrupar por fecha (desc)
    const porFecha = new Map<string, RegistroObra[]>();
    [...registros].sort((a, b) => b.fecha.localeCompare(a.fecha)).forEach(r => {
      if (!porFecha.has(r.fecha)) porFecha.set(r.fecha, []);
      porFecha.get(r.fecha)!.push(r);
    });

    for (const [fecha, regs] of porFecha) {
      // Título de fecha
      doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 58, 95);
      doc.text(`JORNADA: ${fecha}`, 14, y); y += 5;

      autoTable(doc, {
        startY: y,
        head: [["Hora", "Tipo", "Responsable", "Clima / °C", "Personal", "Actividades / Observaciones"]],
        body: regs.map(r => [
          r.hora,
          TIPOS[r.tipo].label,
          r.responsable || "—",
          `${CLIMAS[r.clima].label} / ${r.temperatura}°C`,
          String(r.personalEnObra),
          [r.actividades, r.materialesRecibidos, r.observaciones].filter(Boolean).join(" | ") || "—",
        ]),
        theme: "grid",
        headStyles: { fillColor: [30, 58, 95], textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold" },
        styles: { fontSize: 7, cellPadding: 2, valign: "middle" },
        columnStyles: {
          0: { cellWidth: 12 },
          1: { cellWidth: 22 },
          2: { cellWidth: 24 },
          3: { cellWidth: 20 },
          4: { cellWidth: 14, halign: "center" },
          5: { cellWidth: "auto" },
        },
        margin: { left: 14, right: 14 },
      });

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
      if (y > 240) { doc.addPage(); y = 20; }
    }

    // ── Zona de firmas ────────────────────────────────────────────────────
    if (y > 220) { doc.addPage(); y = 20; }
    y += 10;
    doc.setDrawColor(180, 180, 180);
    doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(80, 80, 80);

    const firmas = [
      { label: "Residente de Obra", x: 14 },
      { label: "I.T.O. / Dirección de Obras", x: W / 2 + 4 },
    ];
    firmas.forEach(({ label, x }) => {
      doc.line(x, y, x + 70, y);
      doc.text(label, x, y + 5);
      doc.text("Nombre y Firma", x, y + 9);
      doc.text(`Fecha: ___/___/______`, x, y + 13);
    });

    // ── Pie de página ─────────────────────────────────────────────────────
    doc.setFontSize(6); doc.setTextColor(160, 160, 160);
    doc.text("ObraPro Chile v1.0 · Documento generado automáticamente · DS594 MINSAL", 14, 287);

    doc.save(`LibroObra_${proyecto.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`);
  }, [registros, meta, proyectoId, diasRegistrados, totalPersonal, incidentes]);

  const card = { background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" } as React.CSSProperties;
  const inputSt = { background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-primary)" } as React.CSSProperties;

  return (
    <div className="min-h-screen p-4 md:p-8 pb-24" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>

      {/* Header */}
      <div className="flex items-center gap-3 mb-8 flex-wrap">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
        >
          <ChevronLeft size={14} /> Dashboard
        </Link>
        <div className="h-4 w-px" style={{ background: "var(--border-default)" }} />
        <div className="flex items-center gap-2">
          <HardHat size={16} style={{ color: "#D97706" }} />
          <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            Construcción · Libro de Obra
          </span>
          {meta?.nombre && (
            <span className="text-[10px] font-semibold" style={{ color: "var(--text-secondary)" }}>· {meta.nombre}</span>
          )}
        </div>
      </div>

      {/* Título + acción */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>Libro de Obra Digital</h1>
          <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Registro diario DS594 · Instrucciones ITO · Control avance NCh ISO 9001
          </p>
        </div>
        <div className="flex items-center gap-2">
          {registros.length > 0 && (
            <button
              onClick={exportarPDF}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
              style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
            >
              <FileDown size={13} /> Parte Diario PDF
            </button>
          )}
          <button
            onClick={agregar}
            disabled={!proyectoId}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <Plus size={13} /> Nuevo Registro
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className="p-4 rounded-xl border" style={card}
          >
            <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>{k.label}</p>
            <p className="text-xl font-black" style={{ color: k.color, fontFamily: k.mono !== false ? "JetBrains Mono, monospace" : undefined }}>
              {k.valor}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Sin proyecto activo */}
      {!cargando && !proyectoId && (
        <div className="py-16 text-center rounded-xl border" style={card}>
          <AlertTriangle size={36} className="mx-auto mb-4 opacity-30" style={{ color: "#D97706" }} />
          <p className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: "#D97706" }}>Sin proyecto activo</p>
          <p className="text-[11px] mb-4" style={{ color: "var(--text-muted)" }}>Activa un proyecto para llevar el libro de obra</p>
          <Link href="/dashboard/proyectos" className="inline-block px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ background: "var(--primary)", color: "#fff" }}>
            Ir a Proyectos →
          </Link>
        </div>
      )}

      {/* Estado vacío con proyecto */}
      {!cargando && proyectoId && registros.length === 0 && (
        <div className="py-16 text-center rounded-xl border" style={card}>
          <HardHat size={36} className="mx-auto mb-4 opacity-20" style={{ color: "var(--text-muted)" }} />
          <p className="text-xs font-black uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>Libro de obra en blanco</p>
          <p className="text-[11px] mb-4" style={{ color: "var(--text-muted)" }}>Agrega el primer registro del día de hoy</p>
          <button onClick={agregar} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ background: "var(--primary)", color: "#fff" }}>
            <Plus size={12} /> Primer Registro
          </button>
        </div>
      )}

      {/* Filtro por tipo */}
      {registros.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-4">
          {([["todos", "Todos", "var(--primary)"], ...Object.entries(TIPOS).map(([k, v]) => [k, v.label, v.color])] as [string, string, string][]).map(([k, label, color]) => (
            <button
              key={k}
              onClick={() => setFiltroTipo(k as TipoRegistro | "todos")}
              className="px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
              style={{
                background: filtroTipo === k ? color : "var(--bg-elevated)",
                color: filtroTipo === k ? "#fff" : "var(--text-muted)",
                border: `1px solid ${filtroTipo === k ? color : "var(--border-subtle)"}`,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Lista de registros */}
      <div className="space-y-2">
        <AnimatePresence>
          {registrosFiltrados.map((r, i) => {
            const tipo = TIPOS[r.tipo];
            const TIcon = tipo.icon;
            const ClimaIcon = CLIMAS[r.clima].icon;
            const isOpen = expandido === r.id;

            return (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                transition={{ delay: i * 0.025 }}
                className="rounded-xl border overflow-hidden" style={card}
              >
                {/* Fila resumen */}
                <div
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[rgba(45,107,228,0.03)] transition-colors"
                  onClick={() => setExpandido(isOpen ? null : r.id)}
                >
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg flex-shrink-0" style={{ background: tipo.bg }}>
                    <TIcon size={11} style={{ color: tipo.color }} />
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: tipo.color }}>{tipo.label}</span>
                  </div>
                  <span className="text-[10px] font-black flex-shrink-0" style={{ color: "var(--text-secondary)", fontFamily: "JetBrains Mono, monospace" }}>
                    {r.fecha} {r.hora}
                  </span>
                  <ClimaIcon size={13} className="flex-shrink-0" style={{ color: "var(--text-muted)" }} />
                  <p className="flex-1 text-[10px] truncate" style={{ color: "var(--text-secondary)" }}>
                    {r.actividades || <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>Sin descripción</span>}
                  </p>
                  {r.personalEnObra > 0 && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Users size={10} style={{ color: "var(--text-muted)" }} />
                      <span className="text-[9px] font-black" style={{ color: "var(--text-muted)" }}>{r.personalEnObra}</span>
                    </div>
                  )}
                  {isOpen ? <ChevronUp size={14} style={{ color: "var(--text-muted)" }} /> : <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />}
                </div>

                {/* Formulario expandido */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-1 border-t grid grid-cols-2 md:grid-cols-4 gap-3" style={{ borderColor: "var(--border-subtle)" }}>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Tipo</label>
                          <select value={r.tipo} onChange={e => actualizar(r.id, "tipo", e.target.value as TipoRegistro)} className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none" style={inputSt}>
                            {(Object.entries(TIPOS) as [TipoRegistro, typeof TIPOS[TipoRegistro]][]).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Fecha</label>
                          <input type="date" value={r.fecha} onChange={e => actualizar(r.id, "fecha", e.target.value)} className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none" style={inputSt} />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Hora</label>
                          <input type="time" value={r.hora} onChange={e => actualizar(r.id, "hora", e.target.value)} className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none" style={inputSt} />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Responsable / ITO</label>
                          <input value={r.responsable} onChange={e => actualizar(r.id, "responsable", e.target.value)} placeholder="Nombre..." className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none" style={inputSt} />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Clima</label>
                          <select value={r.clima} onChange={e => actualizar(r.id, "clima", e.target.value as Clima)} className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none" style={inputSt}>
                            {(Object.entries(CLIMAS) as [Clima, typeof CLIMAS[Clima]][]).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Temperatura (°C)</label>
                          <input type="number" value={r.temperatura} onChange={e => actualizar(r.id, "temperatura", Number(e.target.value))} className="rounded-lg px-3 py-2 text-xs font-black focus:outline-none text-right" style={{ ...inputSt, fontFamily: "JetBrains Mono" }} />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Personal en Obra</label>
                          <input type="number" min="0" value={r.personalEnObra} onChange={e => actualizar(r.id, "personalEnObra", Number(e.target.value))} className="rounded-lg px-3 py-2 text-xs font-black focus:outline-none text-right" style={{ ...inputSt, fontFamily: "JetBrains Mono" }} />
                        </div>

                        <div className="col-span-2 md:col-span-4 flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Actividades del Día</label>
                          <textarea value={r.actividades} onChange={e => actualizar(r.id, "actividades", e.target.value)} rows={3} placeholder="Describe las actividades realizadas..." className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none resize-none" style={inputSt} />
                        </div>

                        <div className="col-span-2 flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Materiales Recibidos</label>
                          <textarea value={r.materialesRecibidos} onChange={e => actualizar(r.id, "materialesRecibidos", e.target.value)} rows={2} placeholder="Hormigón H30: 12m³, Fierro A630-420H: 850kg..." className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none resize-none" style={inputSt} />
                        </div>

                        <div className="col-span-2 flex flex-col gap-1">
                          <label className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Observaciones ITO / DS594</label>
                          <textarea value={r.observaciones} onChange={e => actualizar(r.id, "observaciones", e.target.value)} rows={2} placeholder="Instrucciones ITO, alertas de seguridad, no conformidades..." className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none resize-none" style={inputSt} />
                        </div>

                        <div className="col-span-2 md:col-span-4 flex justify-end">
                          <button onClick={() => eliminar(r.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all hover:bg-red-500/10" style={{ color: "#DC2626" }}>
                            <Trash2 size={11} /> Eliminar Registro
                          </button>
                        </div>

                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Nota legal */}
      {registros.length > 0 && (
        <div className="mt-6 p-4 rounded-xl border" style={card}>
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 size={11} style={{ color: "#16A34A" }} />
            <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "#16A34A" }}>Cumplimiento Normativo</span>
          </div>
          <p className="text-[9px] uppercase tracking-widest leading-relaxed" style={{ color: "var(--text-muted)" }}>
            DS594 MINSAL · NCh ISO 9001 · Registro ITO obligatorio OGUC Art. 1.4.1
          </p>
        </div>
      )}
    </div>
  );
}
