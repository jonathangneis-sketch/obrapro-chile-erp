"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { jsPDF } from "jspdf";
import autoTable, { HookData } from "jspdf-autotable";
import {
  FileDown,
  MapPin,
  Navigation,
  ChevronLeft,
  Activity,
  BookOpen,
  Calculator,
  PenTool,
  CheckCircle2,
  Plus,
  Trash2,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── INTERFACES ───────────────────────────────────────────────────────────────

interface MetadatosDocumento {
  codigoDocumento: string;
  revision: string;
  fechaEmision: string;
  instaladorGas: string;
  rutInstalador: string;
  claseCarnet: string;
  receptorITO: string;
}

interface ProyectoGeo {
  nombre: string;
  mandante: string;
  direccionCalle: string;
  comuna: string;
  region: string;
  latitud: string;
  longitud: string;
}

interface Capitulo {
  id: string;
  orden: number;
  titulo: string;
  contenido: string;
}

interface ComputoMetrico {
  id: string;
  item: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitarioCLP: number;
}

interface MemoriaGasState {
  metadatos: MetadatosDocumento;
  proyecto: ProyectoGeo;
  capitulos: Capitulo[];
  computos: ComputoMetrico[];
}

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

const defaultMemoria: MemoriaGasState = {
  metadatos: {
    codigoDocumento: "2140-C-GAS-INF-001",
    revision: "Rev. A",
    fechaEmision: new Date().toISOString().split("T")[0],
    instaladorGas: "Nombre Instalador Gas",
    rutInstalador: "12.345.678-9",
    claseCarnet: "Clase C (GLP/GN)",
    receptorITO: "Nombre Inspector (ITO)",
  },
  proyecto: {
    nombre: "PROYECTO HABITACIONAL",
    mandante: "MANDANTE S.A.",
    direccionCalle: "Av. Principal 1234",
    comuna: "Santiago",
    region: "Metropolitana",
    latitud: "-33.4569",
    longitud: "-70.6483",
  },
  capitulos: [
    {
      id: "cap_1",
      orden: 1,
      titulo: "OBJETIVOS Y ALCANCES",
      contenido:
        "La presente Memoria Explicativa tiene por objetivo definir y justificar los criterios técnicos y normativos utilizados en el diseño de las instalaciones de gas domiciliario del proyecto. El alcance comprende desde la acometida de suministro hasta cada punto de consumo (artefactos a gas).",
    },
    {
      id: "cap_2",
      orden: 2,
      titulo: "NORMATIVA APLICABLE",
      contenido:
        "El diseño, ejecución y recepción de las instalaciones se rige íntegramente por el Reglamento de Instalaciones de Gas promulgado mediante Decreto Supremo N°66 del Ministerio de Economía, Fomento y Turismo, y sus Normas Técnicas complementarias. El dimensionamiento de tuberías se realiza aplicando la Fórmula de Renouard para flujo de gas a baja presión.",
    },
    {
      id: "cap_3",
      orden: 3,
      titulo: "CRITERIOS DE DISEÑO",
      contenido:
        "El sistema de distribución opera a baja presión (presión de servicio ≤ 20 mbar para GLP, ≤ 20 mbar para GN). Las tuberías son de cobre Tipo L según NCh 857, dimensionadas verificando que la pérdida de carga acumulada no supere los 100 Pa (≈ 1 mbar) en GN y 250 Pa en GLP, de acuerdo al DS 66. Los caudales de diseño se calculan según la potencia nominal de cada artefacto y el poder calorífico inferior del gas suministrado.",
    },
  ],
  computos: [
    { id: "cm_1", item: "1.1", descripcion: "Tubería Cobre Tipo L 15mm (Gas)", unidad: "m", cantidad: 20, precioUnitarioCLP: 8500 },
    { id: "cm_2", item: "1.2", descripcion: "Tubería Cobre Tipo L 22mm (Gas, Alimentador)", unidad: "m", cantidad: 10, precioUnitarioCLP: 14000 },
    { id: "cm_3", item: "2.1", descripcion: "Llave de Paso Esférica 1/2\" (Gas)", unidad: "N°", cantidad: 4, precioUnitarioCLP: 12000 },
    { id: "cm_4", item: "2.2", descripcion: "Instalación Medidor Gas / Regulador de Presión", unidad: "Gl", cantidad: 1, precioUnitarioCLP: 85000 },
  ],
};

export default function MemoriaExplicativaGasPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [docState, setDocState] = useState<MemoriaGasState>(defaultMemoria);

  useEffect(() => {
    if (!projectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.memoria_explicativa_gas) {
          setDocState(parsed.memoria_explicativa_gas);
        } else {
          setDocState((prev) => ({
            ...prev,
            proyecto: {
              ...prev.proyecto,
              nombre: parsed.nombre || prev.proyecto.nombre,
              mandante: parsed.mandante || prev.proyecto.mandante,
              region: parsed.region || prev.proyecto.region,
              direccionCalle: parsed.ubicacionDetallada?.direccionCalle || parsed.direccion || prev.proyecto.direccionCalle,
              latitud: parsed.ubicacionDetallada?.latitud || prev.proyecto.latitud,
              longitud: parsed.ubicacionDetallada?.longitud || prev.proyecto.longitud,
            },
          }));
        }
      }
    } catch (err) {
      console.error("Error cargando proyecto:", err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const saveToStorage = (state: MemoriaGasState) => {
    try {
      if (!projectId) return;
      const raw = localStorage.getItem(`project_data_${projectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.memoria_explicativa_gas = state;
      localStorage.setItem(`project_data_${projectId}`, JSON.stringify(parsed));
    } catch (err) {
      console.error("Error guardando memoria gas:", err);
    }
  };

  const indexadoDinamico = useMemo(() => [...docState.capitulos].sort((a, b) => a.orden - b.orden), [docState.capitulos]);

  const calculosFinancieros = useMemo(() => {
    const subtotal = docState.computos.reduce((acc, curr) => acc + curr.cantidad * curr.precioUnitarioCLP, 0);
    const iva = subtotal * 0.19;
    return { subtotal, iva, total: subtotal + iva };
  }, [docState.computos]);

  const googleMapsUrl = useMemo(() => `https://maps.google.com/?q=${docState.proyecto.latitud},${docState.proyecto.longitud}`, [docState.proyecto.latitud, docState.proyecto.longitud]);

  const updateState = (newState: MemoriaGasState) => { setDocState(newState); saveToStorage(newState); };
  const updateMeta = (field: keyof MetadatosDocumento, val: string) => updateState({ ...docState, metadatos: { ...docState.metadatos, [field]: val } });
  const updateProyecto = (field: keyof ProyectoGeo, val: string) => updateState({ ...docState, proyecto: { ...docState.proyecto, [field]: val } });
  const updateCapitulo = (id: string, field: keyof Capitulo, val: string | number) => updateState({ ...docState, capitulos: docState.capitulos.map((c) => c.id === id ? { ...c, [field]: val } : c) });
  const addCapitulo = () => { const maxOrden = docState.capitulos.reduce((m, c) => Math.max(m, c.orden), 0); updateState({ ...docState, capitulos: [...docState.capitulos, { id: uid(), orden: maxOrden + 1, titulo: "NUEVO CAPÍTULO", contenido: "Ingrese el contenido." }] }); };
  const deleteCapitulo = (id: string) => updateState({ ...docState, capitulos: docState.capitulos.filter((c) => c.id !== id) });
  const updateComputo = (id: string, field: keyof ComputoMetrico, val: string | number) => updateState({ ...docState, computos: docState.computos.map((c) => c.id === id ? { ...c, [field]: val } : c) });
  const addComputo = () => updateState({ ...docState, computos: [...docState.computos, { id: uid(), item: `${docState.computos.length + 1}.1`, descripcion: "Nueva partida", unidad: "Gl", cantidad: 1, precioUnitarioCLP: 0 }] });
  const deleteComputo = (id: string) => updateState({ ...docState, computos: docState.computos.filter((c) => c.id !== id) });

  const generatePDF = async () => {
    setIsExporting(true);
    try {
      const doc = new jsPDF({ format: "letter" });
      let pageNum = 1;
      let yPos = 40;

      const renderHeader = (pageInfo: number) => {
        doc.setFillColor(255, 247, 237);
        doc.rect(0, 0, 216, 25, "F");
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`CÓDIGO: ${docState.metadatos.codigoDocumento}`, 14, 12);
        doc.text(`REV: ${docState.metadatos.revision}`, 14, 18);
        doc.setFontSize(10);
        doc.setTextColor(249, 115, 22);
        doc.text("MEMORIA EXPLICATIVA — INSTALACIONES DE GAS DS 66", 108, 15, { align: "center" });
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`FECHA: ${docState.metadatos.fechaEmision}`, 202, 12, { align: "right" });
        doc.text(`PÁGINA: ${pageInfo}`, 202, 18, { align: "right" });
        doc.setDrawColor(249, 115, 22);
        doc.setLineWidth(0.5);
        doc.line(14, 25, 202, 25);
      };

      const checkPageBreak = (neededSpace: number) => {
        if (yPos + neededSpace > 260) { doc.addPage(); pageNum++; renderHeader(pageNum); yPos = 35; }
      };

      renderHeader(pageNum);

      doc.setFont("Helvetica", "bold"); doc.setFontSize(14); doc.setTextColor(15, 23, 42);
      doc.text("A. ANTECEDENTES DEL PROYECTO", 14, yPos); yPos += 8;
      doc.setFont("Helvetica", "normal"); doc.setFontSize(10);
      doc.text(`Obra: ${docState.proyecto.nombre}`, 14, yPos); yPos += 6;
      doc.text(`Mandante: ${docState.proyecto.mandante}`, 14, yPos); yPos += 6;
      doc.text(`Dirección: ${docState.proyecto.direccionCalle}, ${docState.proyecto.comuna}, ${docState.proyecto.region}`, 14, yPos); yPos += 6;
      doc.setFont("Helvetica", "bold");
      doc.text(`Coordenadas GPS: Lat ${docState.proyecto.latitud}, Lng ${docState.proyecto.longitud}`, 14, yPos); yPos += 12;

      checkPageBreak(30);
      doc.setFont("Helvetica", "bold"); doc.setFontSize(14);
      doc.text("B. ÍNDICE DE LA MEMORIA", 14, yPos); yPos += 8;
      doc.setFont("Helvetica", "normal"); doc.setFontSize(10);
      indexadoDinamico.forEach((cap) => { checkPageBreak(8); doc.text(`${cap.orden}. ${cap.titulo}`, 14, yPos); yPos += 6; });
      yPos += 8;

      indexadoDinamico.forEach((cap) => {
        checkPageBreak(20);
        doc.setFont("Helvetica", "bold"); doc.setFontSize(12);
        doc.text(`${cap.orden}. ${cap.titulo}`, 14, yPos); yPos += 6;
        doc.setFont("Helvetica", "normal"); doc.setFontSize(10);
        const lines = doc.splitTextToSize(cap.contenido, 188);
        lines.forEach((line: string) => { checkPageBreak(8); doc.text(line, 14, yPos); yPos += 5; });
        yPos += 8;
      });

      checkPageBreak(40);
      doc.setFont("Helvetica", "bold"); doc.setFontSize(14);
      doc.text("D. CUADRO DE CÓMPUTOS MÉTRICOS (REFERENCIAL)", 14, yPos); yPos += 6;

      autoTable(doc, {
        startY: yPos,
        head: [["Ítem", "Descripción", "Unidad", "Cant.", "P. Unitario ($)", "Total ($)"]],
        body: docState.computos.map((c) => [c.item, c.descripcion, c.unidad, c.cantidad.toString(), c.precioUnitarioCLP.toLocaleString("es-CL"), (c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")]),
        theme: "grid",
        headStyles: { fillColor: [249, 115, 22], textColor: 255, fontStyle: "bold", fontSize: 8 },
        bodyStyles: { fontSize: 8 },
        margin: { left: 14, right: 14 },
        didDrawPage: (data: HookData) => { if (data.cursor) yPos = data.cursor.y + 10; },
      });

      checkPageBreak(30);
      doc.setFont("Helvetica", "bold"); doc.setFontSize(10);
      doc.text(`Subtotal Neto: $${calculosFinancieros.subtotal.toLocaleString("es-CL")}`, 14, yPos); yPos += 5;
      doc.text(`IVA (19%): $${calculosFinancieros.iva.toLocaleString("es-CL")}`, 14, yPos); yPos += 5;
      doc.setTextColor(249, 115, 22);
      doc.text(`TOTAL GENERAL: $${calculosFinancieros.total.toLocaleString("es-CL")}`, 14, yPos); yPos += 15;
      doc.setTextColor(15, 23, 42);

      checkPageBreak(50);
      doc.setDrawColor(15, 23, 42);
      doc.line(30, yPos + 20, 90, yPos + 20);
      doc.setFontSize(8);
      doc.text(docState.metadatos.instaladorGas.toUpperCase(), 60, yPos + 25, { align: "center" });
      doc.setFont("Helvetica", "normal");
      doc.text(`RUT: ${docState.metadatos.rutInstalador}`, 60, yPos + 29, { align: "center" });
      doc.text(`Carnet: ${docState.metadatos.claseCarnet}`, 60, yPos + 33, { align: "center" });
      doc.setFont("Helvetica", "bold");
      doc.text("INSTALADOR AUTORIZADO DE GAS (DS 66)", 60, yPos + 37, { align: "center" });

      doc.line(126, yPos + 20, 186, yPos + 20);
      doc.text(docState.metadatos.receptorITO.toUpperCase(), 156, yPos + 25, { align: "center" });
      doc.setFont("Helvetica", "normal");
      doc.text("V°B° INSPECCIÓN TÉCNICA DE OBRA", 156, yPos + 29, { align: "center" });

      doc.save(`Memoria_Gas_DS66_${docState.metadatos.codigoDocumento}.pdf`);
    } catch (err) {
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-orange-400 font-mono text-xs">
        <Activity className="animate-spin mb-4" size={24} />
        INICIALIZANDO MOTOR DOCUMENTAL GAS DS 66...
      </div>
    );
  }

  const inputClass = "w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-orange-500 transition-colors";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      {/* TOP HUD */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-6 md:px-10 py-4 flex items-center justify-between shadow-sm">
        <button
          onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
          className="flex items-center gap-3 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 hover:text-orange-500 dark:hover:text-orange-400 transition-all font-black text-[10px] uppercase tracking-widest"
        >
          <ChevronLeft size={16} /> Volver al Proyecto
        </button>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 bg-orange-500/10 text-orange-600 dark:text-orange-400 rounded-lg flex items-center gap-2 border border-orange-500/20">
            <CheckCircle2 size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">Auto-guardado Activo</span>
          </div>
          <button
            onClick={generatePDF}
            disabled={isExporting}
            className={cn(
              "flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-md",
              isExporting ? "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed" : "bg-orange-500 hover:bg-orange-600 text-white active:scale-95"
            )}
          >
            {isExporting ? <Activity className="animate-spin" size={16} /> : <FileDown size={16} />}
            {isExporting ? "Compilando..." : "Exportar PDF DS 66"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
        {/* PANEL IZQUIERDO: EDITOR */}
        <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-6 md:p-8 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
          <div className="mb-8">
            <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight flex items-center gap-3">
              <Flame size={20} className="text-orange-500" />
              Editor de Memoria de Gas
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">
              Especificaciones Técnicas DS 66 — Fórmula Renouard
            </p>
          </div>

          <div className="space-y-10">
            {/* Metadatos */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2">
                1. Metadatos del Documento
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Código Interno</label>
                  <input type="text" value={docState.metadatos.codigoDocumento} onChange={(e) => updateMeta("codigoDocumento", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Revisión</label>
                  <input type="text" value={docState.metadatos.revision} onChange={(e) => updateMeta("revision", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Fecha de Emisión</label>
                  <input type="date" value={docState.metadatos.fechaEmision} onChange={(e) => updateMeta("fechaEmision", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Clase Carnet Gas</label>
                  <input type="text" value={docState.metadatos.claseCarnet} onChange={(e) => updateMeta("claseCarnet", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Instalador de Gas (Firma)</label>
                  <input type="text" value={docState.metadatos.instaladorGas} onChange={(e) => updateMeta("instaladorGas", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">RUT Instalador</label>
                  <input type="text" value={docState.metadatos.rutInstalador} onChange={(e) => updateMeta("rutInstalador", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Inspector / ITO</label>
                  <input type="text" value={docState.metadatos.receptorITO} onChange={(e) => updateMeta("receptorITO", e.target.value)} className={inputClass} />
                </div>
              </div>
            </section>

            {/* Georeferenciación */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center gap-2">
                <MapPin size={14} /> 2. Identificación y Georeferenciación
              </h3>
              <div className="space-y-3">
                {[
                  { field: "nombre" as keyof ProyectoGeo, label: "Nombre del Proyecto" },
                  { field: "mandante" as keyof ProyectoGeo, label: "Mandante / Propietario" },
                  { field: "direccionCalle" as keyof ProyectoGeo, label: "Dirección del Inmueble" },
                ].map(({ field, label }) => (
                  <div key={field} className="space-y-1.5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{label}</label>
                    <input type="text" value={docState.proyecto[field]} onChange={(e) => updateProyecto(field, e.target.value)} className={inputClass} />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Latitud</label>
                    <input type="text" value={docState.proyecto.latitud} onChange={(e) => updateProyecto("latitud", e.target.value)} className={inputClass} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Longitud</label>
                    <input type="text" value={docState.proyecto.longitud} onChange={(e) => updateProyecto("longitud", e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div className="p-4 bg-slate-900 rounded-xl border border-slate-800">
                  <div className="flex items-center gap-2 mb-2">
                    <Navigation size={12} className="animate-pulse text-green-400" />
                    <span className="text-[9px] font-black text-green-400 uppercase tracking-widest">GPS Vinculado</span>
                  </div>
                  <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="text-[10px] font-mono text-blue-400 hover:text-blue-300 underline break-all">{googleMapsUrl}</a>
                </div>
              </div>
            </section>

            {/* Capítulos */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-widest flex items-center gap-2">
                  <BookOpen size={14} /> 3. Estructura Narrativa
                </h3>
                <button onClick={addCapitulo} className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all">
                  <Plus size={11} /> Capítulo
                </button>
              </div>
              <div className="space-y-4">
                {indexadoDinamico.map((cap, idx) => (
                  <div key={cap.id} className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-500 uppercase">Capítulo {idx + 1}</span>
                      <button onClick={() => deleteCapitulo(cap.id)} className="p-1 text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={12} /></button>
                    </div>
                    <input type="text" value={cap.titulo} onChange={(e) => updateCapitulo(cap.id, "titulo", e.target.value)} className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-orange-500" />
                    <textarea value={cap.contenido} onChange={(e) => updateCapitulo(cap.id, "contenido", e.target.value)} rows={4} className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-600 dark:text-slate-300 outline-none focus:border-orange-500 leading-relaxed" />
                  </div>
                ))}
              </div>
            </section>

            {/* Cómputos */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-widest flex items-center gap-2">
                  <Calculator size={14} /> 4. Cómputos Métricos
                </h3>
                <button onClick={addComputo} className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all">
                  <Plus size={11} /> Partida
                </button>
              </div>
              <div className="space-y-3">
                {docState.computos.map((c) => (
                  <div key={c.id} className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <input type="text" value={c.item} onChange={(e) => updateComputo(c.id, "item", e.target.value)} className="w-16 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-orange-500" placeholder="Ítem" />
                      <input type="text" value={c.descripcion} onChange={(e) => updateComputo(c.id, "descripcion", e.target.value)} className="flex-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold outline-none focus:border-orange-500" placeholder="Descripción" />
                      <button onClick={() => deleteComputo(c.id)} className="p-1 text-slate-300 hover:text-red-500 transition-colors shrink-0"><Trash2 size={12} /></button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input type="text" value={c.unidad} onChange={(e) => updateComputo(c.id, "unidad", e.target.value)} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-orange-500" placeholder="Unidad" />
                      <input type="number" value={c.cantidad} onChange={(e) => updateComputo(c.id, "cantidad", Number(e.target.value))} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-orange-500" placeholder="Cant." />
                      <input type="number" value={c.precioUnitarioCLP} onChange={(e) => updateComputo(c.id, "precioUnitarioCLP", Number(e.target.value))} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-orange-500" placeholder="P. Unit. $" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 font-mono text-right">Total: ${(c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* PANEL DERECHO: PREVISUALIZACIÓN */}
        <div className="lg:col-span-7 bg-slate-100 dark:bg-slate-950 p-6 md:p-10 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
          <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 shadow-2xl rounded-sm border border-slate-200 dark:border-slate-800 min-h-[1056px] p-10 md:p-14">
            <div className="flex items-start justify-between border-b-2 border-orange-500 pb-4 mb-10">
              <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500">
                <p>CÓDIGO: {docState.metadatos.codigoDocumento}</p>
                <p>REV: {docState.metadatos.revision}</p>
              </div>
              <div className="text-center">
                <h1 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-widest">
                  MEMORIA EXPLICATIVA — GAS DS 66
                </h1>
                <p className="text-[9px] font-bold text-orange-500 uppercase tracking-widest mt-1">Fórmula Renouard</p>
              </div>
              <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500 text-right">
                <p>FECHA: {docState.metadatos.fechaEmision}</p>
                <p>PÁGINA: 1 / N</p>
              </div>
            </div>

            <div className="space-y-10">
              <section>
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase bg-orange-50 dark:bg-orange-950/30 border-l-4 border-orange-500 p-2 mb-4">A. ANTECEDENTES DEL PROYECTO</h2>
                <div className="font-mono text-xs text-slate-700 dark:text-slate-300 space-y-2 pl-2">
                  <p><span className="text-slate-400">Obra:</span> {docState.proyecto.nombre}</p>
                  <p><span className="text-slate-400">Mandante:</span> {docState.proyecto.mandante}</p>
                  <p><span className="text-slate-400">Dirección:</span> {docState.proyecto.direccionCalle}, {docState.proyecto.comuna}, {docState.proyecto.region}</p>
                  <p className="font-bold text-orange-600 dark:text-orange-400">GPS: Lat {docState.proyecto.latitud}, Lng {docState.proyecto.longitud}</p>
                </div>
              </section>

              <section>
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase bg-orange-50 dark:bg-orange-950/30 border-l-4 border-orange-500 p-2 mb-4">B. ÍNDICE</h2>
                <div className="font-mono text-xs text-slate-700 dark:text-slate-300 space-y-2 pl-2">
                  {indexadoDinamico.map((cap) => (<p key={`idx_${cap.id}`}>{cap.orden}. {cap.titulo}</p>))}
                </div>
              </section>

              <div className="space-y-8">
                {indexadoDinamico.map((cap) => (
                  <section key={`content_${cap.id}`} className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">{cap.orden}. {cap.titulo}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed text-justify">{cap.contenido}</p>
                  </section>
                ))}
              </div>

              <section className="pt-6 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase bg-orange-50 dark:bg-orange-950/30 border-l-4 border-orange-500 p-2 mb-4">D. CÓMPUTOS MÉTRICOS</h2>
                <table className="w-full text-left border-collapse font-mono text-[10px]">
                  <thead>
                    <tr className="border-b-2 border-slate-800 text-slate-900 dark:text-slate-200">
                      <th className="py-2 pr-2">Ítem</th><th className="py-2 px-2">Descripción</th><th className="py-2 px-2 text-center">Unidad</th><th className="py-2 px-2 text-right">Cant.</th><th className="py-2 px-2 text-right">P. Unit. ($)</th><th className="py-2 pl-2 text-right font-black">Total ($)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-400">
                    {docState.computos.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 pr-2 font-bold">{c.item}</td>
                        <td className="py-3 px-2">{c.descripcion}</td>
                        <td className="py-3 px-2 text-center">{c.unidad}</td>
                        <td className="py-3 px-2 text-right">{c.cantidad}</td>
                        <td className="py-3 px-2 text-right tabular-nums">{c.precioUnitarioCLP.toLocaleString("es-CL")}</td>
                        <td className="py-3 pl-2 text-right font-black text-slate-900 dark:text-slate-200 tabular-nums">{(c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex justify-end pt-4">
                  <div className="w-56 space-y-1 font-mono text-xs">
                    <div className="flex justify-between text-slate-600"><span>Subtotal:</span><span>${calculosFinancieros.subtotal.toLocaleString("es-CL")}</span></div>
                    <div className="flex justify-between text-slate-600"><span>IVA (19%):</span><span>${calculosFinancieros.iva.toLocaleString("es-CL")}</span></div>
                    <div className="flex justify-between text-orange-500 font-black border-t pt-2"><span>TOTAL:</span><span>${calculosFinancieros.total.toLocaleString("es-CL")}</span></div>
                  </div>
                </div>
              </section>

              <section className="pt-20 pb-10 grid grid-cols-2 gap-10">
                <div className="border-t border-slate-400 pt-4 text-center space-y-1 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                  <p className="font-bold text-slate-900 dark:text-slate-200">{docState.metadatos.instaladorGas.toUpperCase()}</p>
                  <p>RUT: {docState.metadatos.rutInstalador}</p>
                  <p>Carnet: {docState.metadatos.claseCarnet}</p>
                  <p className="font-black text-slate-900 dark:text-slate-200 pt-2 uppercase">Instalador Autorizado DS 66</p>
                </div>
                <div className="border-t border-slate-400 pt-4 text-center space-y-1 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                  <p className="font-bold text-slate-900 dark:text-slate-200">{docState.metadatos.receptorITO.toUpperCase()}</p>
                  <p className="font-black text-slate-900 dark:text-slate-200 pt-2 uppercase mt-6">V°B° Inspección Técnica (ITO)</p>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
