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
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// ── INTERFACES ───────────────────────────────────────────────────────────────

interface MetadatosDocumento {
  codigoDocumento: string;
  revision: string;
  fechaEmision: string;
  autor: string;
  rutAutor: string;
  instaladorSEC: string;
  rutInstaladorSEC: string;
  claseLicenciaSEC: string;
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

interface MemoriaExplicativaState {
  metadatos: MetadatosDocumento;
  proyecto: ProyectoGeo;
  capitulos: Capitulo[];
  computos: ComputoMetrico[];
}

// ── ESTADO INICIAL ───────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2, 9);
}

const defaultMemoria: MemoriaExplicativaState = {
  metadatos: {
    codigoDocumento: "2140-C-ELE-INF-001",
    revision: "Rev. B",
    fechaEmision: new Date().toISOString().split("T")[0],
    autor: "Ing. Proyectista",
    rutAutor: "12.345.678-9",
    instaladorSEC: "Nombre Instalador",
    rutInstaladorSEC: "9.876.543-2",
    claseLicenciaSEC: "Clase A",
    receptorITO: "Nombre Inspector (ITO)",
  },
  proyecto: {
    nombre: "PROYECTO HABITACIONAL LOS CÓNDORES",
    mandante: "INMOBILIARIA SUR S.A.",
    direccionCalle: "Av. Las Condes 12345",
    comuna: "Las Condes",
    region: "Metropolitana",
    latitud: "-33.3837",
    longitud: "-70.5365",
  },
  capitulos: [
    {
      id: "cap_1",
      orden: 1,
      titulo: "OBJETIVOS Y ALCANCES",
      contenido:
        "La presente Memoria Explicativa tiene por objetivo definir y justificar los criterios técnicos y normativos utilizados en el diseño de las instalaciones eléctricas interiores del proyecto. El alcance comprende desde el empalme de baja tensión hasta la última derivación de los circuitos finales.",
    },
    {
      id: "cap_2",
      orden: 2,
      titulo: "NORMATIVA APLICABLE",
      contenido:
        "El diseño, ejecución y recepción de las instalaciones se rige íntegramente por el Reglamento de Seguridad de las Instalaciones de Consumo de Energía Eléctrica (Decreto Supremo N°8) y sus respectivos Pliegos Técnicos Normativos (RIC N°01 al RIC N°19) vigentes de la Superintendencia de Electricidad y Combustibles (SEC) de Chile.",
    },
    {
      id: "cap_3",
      orden: 3,
      titulo: "CRITERIOS DE DISEÑO",
      contenido:
        "Se adopta un sistema de distribución monofásico a 220V, 50 Hz. Para la protección contra contactos indirectos se utiliza el esquema TT. Los conductores eléctricos serán de cobre, tipo EVA (libre de halógenos), dimensionados asegurando que la caída de tensión máxima no supere el 3% en el alimentador y el 5% en el tramo más desfavorable de los circuitos finales, en estricto cumplimiento del RIC N°10.",
    },
  ],
  computos: [
    { id: "cm_1", item: "1.1", descripcion: "Tablero General Alumbrado y Fuerza (TGAF)", unidad: "Gl", cantidad: 1, precioUnitarioCLP: 450000 },
    { id: "cm_2", item: "1.2", descripcion: "Alimentador EVA 3x4 mm²", unidad: "m", cantidad: 25, precioUnitarioCLP: 4500 },
    { id: "cm_3", item: "2.1", descripcion: "Centro de Alumbrado LED 18W", unidad: "N°", cantidad: 45, precioUnitarioCLP: 22000 },
    { id: "cm_4", item: "2.2", descripcion: "Enchufe Alumbrado Normal 10/16A", unidad: "N°", cantidad: 32, precioUnitarioCLP: 18500 },
  ],
};

// ── COMPONENTE PRINCIPAL ────────────────────────────────────────────────────

export default function MemoriaExplicativaEditorPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [docState, setDocState] = useState<MemoriaExplicativaState>(defaultMemoria);

  // Cargar desde localStorage
  useEffect(() => {
    if (!projectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        // Cargar memoria guardada si existe
        if (parsed.memoria_explicativa_electrico) {
          setDocState(parsed.memoria_explicativa_electrico);
        } else {
          // Pre-cargar datos del proyecto
          setDocState((prev) => ({
            ...prev,
            proyecto: {
              ...prev.proyecto,
              nombre: parsed.nombre || prev.proyecto.nombre,
              mandante: parsed.mandante || prev.proyecto.mandante,
              region: parsed.region || prev.proyecto.region,
              direccionCalle:
                parsed.ubicacionDetallada?.direccionCalle ||
                parsed.direccion ||
                prev.proyecto.direccionCalle,
              latitud: parsed.ubicacionDetallada?.latitud || prev.proyecto.latitud,
              longitud: parsed.ubicacionDetallada?.longitud || prev.proyecto.longitud,
            },
          }));
        }
      }
    } catch (err) {
      console.error("Error cargando contexto del proyecto:", err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Guardar automáticamente
  const saveToStorage = (state: MemoriaExplicativaState) => {
    try {
      if (!projectId) return;
      const raw = localStorage.getItem(`project_data_${projectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.memoria_explicativa_electrico = state;
      localStorage.setItem(`project_data_${projectId}`, JSON.stringify(parsed));
    } catch (err) {
      console.error("Error guardando memoria:", err);
    }
  };

  // Cálculos derivados
  const indexadoDinamico = useMemo(() => {
    return [...docState.capitulos].sort((a, b) => a.orden - b.orden);
  }, [docState.capitulos]);

  const calculosFinancieros = useMemo(() => {
    const subtotal = docState.computos.reduce(
      (acc, curr) => acc + curr.cantidad * curr.precioUnitarioCLP,
      0
    );
    const iva = subtotal * 0.19;
    const total = subtotal + iva;
    return { subtotal, iva, total };
  }, [docState.computos]);

  const googleMapsUrl = useMemo(() => {
    return `https://maps.google.com/?q=${docState.proyecto.latitud},${docState.proyecto.longitud}`;
  }, [docState.proyecto.latitud, docState.proyecto.longitud]);

  // Handlers
  const updateState = (newState: MemoriaExplicativaState) => {
    setDocState(newState);
    saveToStorage(newState);
  };

  const updateMeta = (field: keyof MetadatosDocumento, val: string) => {
    const next = { ...docState, metadatos: { ...docState.metadatos, [field]: val } };
    updateState(next);
  };

  const updateProyecto = (field: keyof ProyectoGeo, val: string) => {
    const next = { ...docState, proyecto: { ...docState.proyecto, [field]: val } };
    updateState(next);
  };

  const updateCapitulo = (id: string, field: keyof Capitulo, val: string | number) => {
    const next = {
      ...docState,
      capitulos: docState.capitulos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c
      ),
    };
    updateState(next);
  };

  const addCapitulo = () => {
    const maxOrden = docState.capitulos.reduce((m, c) => Math.max(m, c.orden), 0);
    const next = {
      ...docState,
      capitulos: [
        ...docState.capitulos,
        {
          id: uid(),
          orden: maxOrden + 1,
          titulo: "NUEVO CAPÍTULO",
          contenido: "Ingrese el contenido de este capítulo.",
        },
      ],
    };
    updateState(next);
  };

  const deleteCapitulo = (id: string) => {
    const next = {
      ...docState,
      capitulos: docState.capitulos.filter((c) => c.id !== id),
    };
    updateState(next);
  };

  const updateComputo = (id: string, field: keyof ComputoMetrico, val: string | number) => {
    const next = {
      ...docState,
      computos: docState.computos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c
      ),
    };
    updateState(next);
  };

  const addComputo = () => {
    const next = {
      ...docState,
      computos: [
        ...docState.computos,
        { id: uid(), item: `${docState.computos.length + 1}.1`, descripcion: "Nueva partida", unidad: "Gl", cantidad: 1, precioUnitarioCLP: 0 },
      ],
    };
    updateState(next);
  };

  const deleteComputo = (id: string) => {
    const next = {
      ...docState,
      computos: docState.computos.filter((c) => c.id !== id),
    };
    updateState(next);
  };

  // PDF Generation
  const generatePDF = async () => {
    setIsExporting(true);
    try {
      const doc = new jsPDF({ format: "letter" });
      let pageNum = 1;
      let yPos = 40;

      const renderHeader = (pageInfo: number) => {
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, 216, 25, "F");
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`CÓDIGO: ${docState.metadatos.codigoDocumento}`, 14, 12);
        doc.text(`REV: ${docState.metadatos.revision}`, 14, 18);
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text("MEMORIA EXPLICATIVA ELÉCTRICA", 108, 15, { align: "center" });
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`FECHA: ${docState.metadatos.fechaEmision}`, 202, 12, { align: "right" });
        doc.text(`PÁGINA: ${pageInfo}`, 202, 18, { align: "right" });
        doc.setDrawColor(220, 38, 38);
        doc.setLineWidth(0.5);
        doc.line(14, 25, 202, 25);
      };

      const checkPageBreak = (neededSpace: number) => {
        if (yPos + neededSpace > 260) {
          doc.addPage();
          pageNum++;
          renderHeader(pageNum);
          yPos = 35;
        }
      };

      renderHeader(pageNum);

      // A. Antecedentes del Proyecto
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text("A. ANTECEDENTES DEL PROYECTO", 14, yPos);
      yPos += 8;

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Obra: ${docState.proyecto.nombre}`, 14, yPos); yPos += 6;
      doc.text(`Mandante: ${docState.proyecto.mandante}`, 14, yPos); yPos += 6;
      doc.text(`Dirección: ${docState.proyecto.direccionCalle}, ${docState.proyecto.comuna}, ${docState.proyecto.region}`, 14, yPos); yPos += 6;
      doc.setFont("Helvetica", "bold");
      doc.text(`Coordenadas GPS: Lat ${docState.proyecto.latitud}, Lng ${docState.proyecto.longitud}`, 14, yPos); yPos += 6;
      doc.setFont("Helvetica", "normal");
      doc.setTextColor(37, 99, 235);
      doc.text(googleMapsUrl, 14, yPos); yPos += 12;
      doc.setTextColor(15, 23, 42);

      // B. Índice
      checkPageBreak(30);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.text("B. ÍNDICE DE LA MEMORIA", 14, yPos); yPos += 8;
      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      indexadoDinamico.forEach((cap) => {
        checkPageBreak(8);
        doc.text(`${cap.orden}. ${cap.titulo}`, 14, yPos);
        yPos += 6;
      });
      yPos += 8;

      // C. Capítulos narrativos
      indexadoDinamico.forEach((cap) => {
        checkPageBreak(20);
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(12);
        doc.text(`${cap.orden}. ${cap.titulo}`, 14, yPos);
        yPos += 6;
        doc.setFont("Helvetica", "normal");
        doc.setFontSize(10);
        const lines = doc.splitTextToSize(cap.contenido, 188);
        lines.forEach((line: string) => {
          checkPageBreak(8);
          doc.text(line, 14, yPos);
          yPos += 5;
        });
        yPos += 8;
      });

      // D. Cómputos Métricos
      checkPageBreak(40);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.text("D. CUADRO DE CÓMPUTOS MÉTRICOS (REFERENCIAL)", 14, yPos); yPos += 6;

      const head = [["Ítem", "Descripción", "Unidad", "Cant.", "P. Unitario ($)", "Total ($)"]];
      const body = docState.computos.map((c) => [
        c.item,
        c.descripcion,
        c.unidad,
        c.cantidad.toString(),
        c.precioUnitarioCLP.toLocaleString("es-CL"),
        (c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL"),
      ]);

      autoTable(doc, {
        startY: yPos,
        head,
        body,
        theme: "grid",
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold", fontSize: 8 },
        bodyStyles: { fontSize: 8, font: "courier" },
        margin: { left: 14, right: 14 },
        didDrawPage: (data: HookData) => { if (data.cursor) yPos = data.cursor.y + 10; },
      });

      // Totales
      checkPageBreak(30);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(10);
      doc.text(`Subtotal Neto: $${calculosFinancieros.subtotal.toLocaleString("es-CL")}`, 14, yPos); yPos += 5;
      doc.text(`IVA (19%): $${calculosFinancieros.iva.toLocaleString("es-CL")}`, 14, yPos); yPos += 5;
      doc.setTextColor(220, 38, 38);
      doc.text(`TOTAL GENERAL: $${calculosFinancieros.total.toLocaleString("es-CL")}`, 14, yPos); yPos += 15;
      doc.setTextColor(15, 23, 42);

      // Firmas SEC
      checkPageBreak(50);
      doc.setDrawColor(15, 23, 42);
      doc.line(30, yPos + 20, 90, yPos + 20);
      doc.setFontSize(8);
      doc.text(docState.metadatos.instaladorSEC.toUpperCase(), 60, yPos + 25, { align: "center" });
      doc.setFont("Helvetica", "normal");
      doc.text(`RUT: ${docState.metadatos.rutInstaladorSEC}`, 60, yPos + 29, { align: "center" });
      doc.text(`Licencia SEC: ${docState.metadatos.claseLicenciaSEC}`, 60, yPos + 33, { align: "center" });
      doc.setFont("Helvetica", "bold");
      doc.text("INSTALADOR AUTORIZADO SEC", 60, yPos + 37, { align: "center" });

      doc.line(126, yPos + 20, 186, yPos + 20);
      doc.text(docState.metadatos.receptorITO.toUpperCase(), 156, yPos + 25, { align: "center" });
      doc.setFont("Helvetica", "normal");
      doc.text("V°B° INSPECCIÓN TÉCNICA DE OBRA", 156, yPos + 29, { align: "center" });

      doc.save(`Memoria_SEC_${docState.metadatos.codigoDocumento}.pdf`);
    } catch (err) {
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 font-mono text-xs">
        <Activity className="animate-spin mb-4" size={24} />
        INICIALIZANDO MOTOR DOCUMENTAL...
      </div>
    );
  }

  const inputClass =
    "w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500 transition-colors";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      {/* TOP HUD */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-6 md:px-10 py-4 flex items-center justify-between shadow-sm">
        <button
          onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
          className="flex items-center gap-3 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all font-black text-[10px] uppercase tracking-widest"
        >
          <ChevronLeft size={16} /> Volver al Proyecto
        </button>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg flex items-center gap-2 border border-blue-500/20">
            <CheckCircle2 size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">
              Auto-guardado Activo
            </span>
          </div>
          <button
            onClick={generatePDF}
            disabled={isExporting}
            className={cn(
              "flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-md",
              isExporting
                ? "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                : "bg-slate-900 dark:bg-blue-600 text-white hover:bg-blue-700 active:scale-95"
            )}
          >
            {isExporting ? <Activity className="animate-spin" size={16} /> : <FileDown size={16} />}
            {isExporting ? "Compilando..." : "Exportar PDF Oficial"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
        {/* PANEL IZQUIERDO: EDITOR */}
        <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-6 md:p-8 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
          <div className="mb-8">
            <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight flex items-center gap-3">
              <PenTool size={20} className="text-red-500" />
              Editor de Memoria Eléctrica
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">
              Parametrización del Documento Técnico SEC
            </p>
          </div>

          <div className="space-y-10">
            {/* Sección 1: Metadatos */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2">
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
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Licencia SEC</label>
                  <input type="text" value={docState.metadatos.claseLicenciaSEC} onChange={(e) => updateMeta("claseLicenciaSEC", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Instalador SEC (Firma)</label>
                  <input type="text" value={docState.metadatos.instaladorSEC} onChange={(e) => updateMeta("instaladorSEC", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">RUT Instalador</label>
                  <input type="text" value={docState.metadatos.rutInstaladorSEC} onChange={(e) => updateMeta("rutInstaladorSEC", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Inspector / ITO</label>
                  <input type="text" value={docState.metadatos.receptorITO} onChange={(e) => updateMeta("receptorITO", e.target.value)} className={inputClass} />
                </div>
              </div>
            </section>

            {/* Sección 2: Georeferenciación */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center gap-2">
                <MapPin size={14} /> 2. Identificación y Georeferenciación
              </h3>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Nombre del Proyecto / Obra</label>
                  <input type="text" value={docState.proyecto.nombre} onChange={(e) => updateProyecto("nombre", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Mandante / Propietario</label>
                  <input type="text" value={docState.proyecto.mandante} onChange={(e) => updateProyecto("mandante", e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Dirección de Empalme</label>
                  <input type="text" value={docState.proyecto.direccionCalle} onChange={(e) => updateProyecto("direccionCalle", e.target.value)} className={inputClass} />
                </div>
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
                <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/10 blur-2xl -mr-10 -mt-10" />
                  <div className="flex items-center gap-2 mb-2">
                    <Navigation size={12} className="animate-pulse text-green-400" />
                    <span className="text-[9px] font-black text-green-400 uppercase tracking-widest">GPS Vinculado</span>
                  </div>
                  <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="text-[10px] font-mono text-blue-400 hover:text-blue-300 underline break-all">
                    {googleMapsUrl}
                  </a>
                </div>
              </div>
            </section>

            {/* Sección 3: Capítulos Narrativos */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest flex items-center gap-2">
                  <BookOpen size={14} /> 3. Estructura Narrativa
                </h3>
                <button
                  onClick={addCapitulo}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all"
                >
                  <Plus size={11} /> Capítulo
                </button>
              </div>
              <div className="space-y-4">
                {indexadoDinamico.map((cap, idx) => (
                  <div key={cap.id} className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-500 uppercase">Capítulo {idx + 1}</span>
                      <button onClick={() => deleteCapitulo(cap.id)} className="p-1 text-slate-300 hover:text-red-500 transition-colors">
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={cap.titulo}
                      onChange={(e) => updateCapitulo(cap.id, "titulo", e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500"
                    />
                    <textarea
                      value={cap.contenido}
                      onChange={(e) => updateCapitulo(cap.id, "contenido", e.target.value)}
                      rows={4}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-600 dark:text-slate-300 outline-none focus:border-blue-500 leading-relaxed custom-scrollbar"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Sección 4: Cómputos Métricos */}
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest flex items-center gap-2">
                  <Calculator size={14} /> 4. Cómputos Métricos
                </h3>
                <button
                  onClick={addComputo}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all"
                >
                  <Plus size={11} /> Partida
                </button>
              </div>
              <div className="space-y-3">
                {docState.computos.map((c) => (
                  <div key={c.id} className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <input type="text" value={c.item} onChange={(e) => updateComputo(c.id, "item", e.target.value)} className="w-16 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-500" placeholder="Ítem" />
                      <input type="text" value={c.descripcion} onChange={(e) => updateComputo(c.id, "descripcion", e.target.value)} className="flex-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold outline-none focus:border-blue-500" placeholder="Descripción" />
                      <button onClick={() => deleteComputo(c.id)} className="p-1 text-slate-300 hover:text-red-500 transition-colors shrink-0">
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input type="text" value={c.unidad} onChange={(e) => updateComputo(c.id, "unidad", e.target.value)} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-500" placeholder="Unidad" />
                      <input type="number" value={c.cantidad} onChange={(e) => updateComputo(c.id, "cantidad", Number(e.target.value))} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-500" placeholder="Cant." />
                      <input type="number" value={c.precioUnitarioCLP} onChange={(e) => updateComputo(c.id, "precioUnitarioCLP", Number(e.target.value))} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none focus:border-blue-500" placeholder="P. Unit. $" />
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 font-mono text-right">
                      Total: ${(c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* PANEL DERECHO: PREVISUALIZACIÓN */}
        <div className="lg:col-span-7 bg-slate-100 dark:bg-slate-950 p-6 md:p-10 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
          <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 shadow-2xl rounded-sm border border-slate-200 dark:border-slate-800 min-h-[1056px] relative p-10 md:p-14">
            {/* PDF Header Preview */}
            <div className="flex items-start justify-between border-b-2 border-red-500 dark:border-red-600 pb-4 mb-10">
              <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <p>CÓDIGO: {docState.metadatos.codigoDocumento}</p>
                <p>REV: {docState.metadatos.revision}</p>
              </div>
              <div className="text-center">
                <h1 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-widest font-sans">
                  MEMORIA EXPLICATIVA ELÉCTRICA
                </h1>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  SEC — RIC N°01 al N°19
                </p>
              </div>
              <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400 text-right">
                <p>FECHA: {docState.metadatos.fechaEmision}</p>
                <p>PÁGINA: 1 / N</p>
              </div>
            </div>

            <div className="space-y-10">
              {/* A. Antecedentes */}
              <section className="space-y-4">
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest bg-slate-100 dark:bg-slate-800 p-2 font-sans">
                  A. ANTECEDENTES DEL PROYECTO
                </h2>
                <div className="font-mono text-xs text-slate-700 dark:text-slate-300 space-y-2 pl-2">
                  <p><span className="text-slate-400">Obra:</span> {docState.proyecto.nombre}</p>
                  <p><span className="text-slate-400">Mandante:</span> {docState.proyecto.mandante}</p>
                  <p><span className="text-slate-400">Dirección:</span> {docState.proyecto.direccionCalle}, {docState.proyecto.comuna}, {docState.proyecto.region}</p>
                  <div className="pt-2">
                    <p className="font-bold text-blue-700 dark:text-blue-400">Coordenadas GPS: Lat {docState.proyecto.latitud}, Lng {docState.proyecto.longitud}</p>
                    <p className="text-[10px] text-blue-500 underline mt-1">{googleMapsUrl}</p>
                  </div>
                </div>
              </section>

              {/* B. Índice */}
              <section className="space-y-4">
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest bg-slate-100 dark:bg-slate-800 p-2 font-sans">
                  B. ÍNDICE DE LA MEMORIA
                </h2>
                <div className="font-mono text-xs text-slate-700 dark:text-slate-300 space-y-2 pl-2">
                  {indexadoDinamico.map((cap) => (
                    <p key={`idx_${cap.id}`}>{cap.orden}. {cap.titulo}</p>
                  ))}
                </div>
              </section>

              {/* Capítulos */}
              <div className="space-y-8">
                {indexadoDinamico.map((cap) => (
                  <section key={`content_${cap.id}`} className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white font-sans">{cap.orden}. {cap.titulo}</h3>
                    <p className="font-sans text-xs text-slate-600 dark:text-slate-400 leading-relaxed text-justify">
                      {cap.contenido}
                    </p>
                  </section>
                ))}
              </div>

              {/* D. Cómputos */}
              <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-2">
                  <Calculator size={14} className="text-slate-900 dark:text-white" />
                  <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest font-sans">
                    D. CUADRO DE CÓMPUTOS MÉTRICOS
                  </h2>
                </div>
                <table className="w-full text-left border-collapse font-mono text-[10px] md:text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-800 dark:border-slate-600 text-slate-900 dark:text-slate-200">
                      <th className="py-2 pr-2">Ítem</th>
                      <th className="py-2 px-2">Descripción</th>
                      <th className="py-2 px-2 text-center">Unidad</th>
                      <th className="py-2 px-2 text-right">Cant.</th>
                      <th className="py-2 px-2 text-right">P. Unitario ($)</th>
                      <th className="py-2 pl-2 text-right font-black">Total ($)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-400">
                    {docState.computos.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 pr-2 font-bold">{c.item}</td>
                        <td className="py-3 px-2 font-sans">{c.descripcion}</td>
                        <td className="py-3 px-2 text-center">{c.unidad}</td>
                        <td className="py-3 px-2 text-right">{c.cantidad}</td>
                        <td className="py-3 px-2 text-right tabular-nums">{c.precioUnitarioCLP.toLocaleString("es-CL")}</td>
                        <td className="py-3 pl-2 text-right font-black text-slate-900 dark:text-slate-200 tabular-nums">
                          {(c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="flex justify-end pt-4">
                  <div className="w-64 space-y-2 font-mono text-xs">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Subtotal Neto:</span>
                      <span className="tabular-nums">${calculosFinancieros.subtotal.toLocaleString("es-CL")}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>IVA (19%):</span>
                      <span className="tabular-nums">${calculosFinancieros.iva.toLocaleString("es-CL")}</span>
                    </div>
                    <div className="flex justify-between text-red-500 dark:text-red-500 font-black border-t border-slate-300 dark:border-slate-700 pt-2">
                      <span>TOTAL GENERAL:</span>
                      <span className="tabular-nums">${calculosFinancieros.total.toLocaleString("es-CL")}</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Firmas */}
              <section className="pt-20 pb-10 grid grid-cols-2 gap-10">
                <div className="border-t border-slate-400 dark:border-slate-600 pt-4 text-center space-y-1 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                  <p className="font-bold text-slate-900 dark:text-slate-200">{docState.metadatos.instaladorSEC.toUpperCase()}</p>
                  <p>RUT: {docState.metadatos.rutInstaladorSEC}</p>
                  <p>Licencia SEC: {docState.metadatos.claseLicenciaSEC}</p>
                  <p className="font-black text-slate-900 dark:text-slate-200 pt-2 font-sans uppercase">Instalador Autorizado SEC</p>
                </div>
                <div className="border-t border-slate-400 dark:border-slate-600 pt-4 text-center space-y-1 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                  <p className="font-bold text-slate-900 dark:text-slate-200">{docState.metadatos.receptorITO.toUpperCase()}</p>
                  <p className="font-black text-slate-900 dark:text-slate-200 pt-2 font-sans uppercase mt-6">V°B° Inspección Técnica (ITO)</p>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
