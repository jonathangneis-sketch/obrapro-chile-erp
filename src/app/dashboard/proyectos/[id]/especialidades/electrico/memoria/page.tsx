"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import { 
  FileDown, 
  MapPin, 
  Navigation, 
  ChevronLeft, 
  Activity, 
  Globe, 
  BookOpen,
  Calculator,
  PenTool,
  CheckCircle2,
  Plus,
  Trash2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

// ── DOMAIN INTERFACES (STRICT TYPES) ───────────────────────────────────────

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
  contenido: string; // Puede soportar mÃºltiples pÃ¡rrafos separados por \n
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

// ── INITIAL STATE TEMPLATE ───────────────────────────────────────────────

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
    receptorITO: "Nombre Inspector (ITO)"
  },
  proyecto: {
    nombre: "PROYECTO HABITACIONAL LOS CÃ“NDORES",
    mandante: "INMOBILIARIA SUR S.A.",
    direccionCalle: "Av. Las Condes 12345",
    comuna: "Las Condes",
    region: "Metropolitana",
    latitud: "-33.3837",
    longitud: "-70.5365"
  },
  capitulos: [
    {
      id: "cap_1",
      orden: 1,
      titulo: "OBJETIVOS Y ALCANCES",
      contenido: "La presente Memoria Explicativa tiene por objetivo definir y justificar los criterios tÃ©cnicos y normativos utilizados en el diseÃ±o de las instalaciones elÃ©ctricas interiores del proyecto. El alcance comprende desde el empalme de baja tensiÃ³n hasta la Ãºltima derivaciÃ³n de los circuitos finales."
    },
    {
      id: "cap_2",
      orden: 2,
      titulo: "NORMATIVA APLICABLE",
      contenido: "El diseÃ±o, ejecuciÃ³n y recepciÃ³n de las instalaciones se rige Ã­ntegramente por el Reglamento de Seguridad de las Instalaciones de Consumo de EnergÃ­a ElÃ©ctrica (Decreto Supremo NÂ°8) y sus respectivos Pliegos TÃ©cnicos Normativos (RIC NÂ°01 al RIC NÂ°19) vigentes de la Superintendencia de Electricidad y Combustibles (SEC) de Chile."
    },
    {
      id: "cap_3",
      orden: 3,
      titulo: "CRITERIOS DE DISEÃ‘O",
      contenido: "Se adopta un sistema de distribuciÃ³n monofÃ¡sico a 220V, 50 Hz. Para la protecciÃ³n contra contactos indirectos se utiliza el esquema TT. Los conductores elÃ©ctricos serÃ¡n de cobre, tipo EVA (libre de halÃ³genos), dimensionados asegurando que la caÃ­da de tensiÃ³n mÃ¡xima no supere el 3% en el alimentador y el 5% en el tramo mÃ¡s desfavorable de los circuitos finales, en estricto cumplimiento del RIC NÂ°10."
    }
  ],
  computos: [
    { id: "cm_1", item: "1.1", descripcion: "Tablero General Alumbrado y Fuerza (TGAF)", unidad: "Gl", cantidad: 1, precioUnitarioCLP: 450000 },
    { id: "cm_2", item: "1.2", descripcion: "Alimentador EVA 3x4 mm2", unidad: "m", cantidad: 25, precioUnitarioCLP: 4500 },
    { id: "cm_3", item: "2.1", descripcion: "Centro de Alumbrado LED 18W", unidad: "NÂ°", cantidad: 45, precioUnitarioCLP: 22000 },
    { id: "cm_4", item: "2.2", descripcion: "Enchufe Alumbrado Normal 10/16A", unidad: "NÂ°", cantidad: 32, precioUnitarioCLP: 18500 }
  ]
};

// ── MAIN COMPONENT ────────────────────────────────────────────────────────

export default function MemoriaExplicativaEditorPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [loading, setLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  
  // JSON State
  const [docState, setDocState] = useState<MemoriaExplicativaState>(defaultMemoria);

  // Load from local storage dynamically
  useEffect(() => {
    if (!projectId) return;
    try {
      const raw = localStorage.getItem(`project_data_${projectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        setDocState(prev => ({
          ...prev,
          proyecto: {
            ...prev.proyecto,
            nombre: parsed.nombre || prev.proyecto.nombre,
            mandante: parsed.mandante || prev.proyecto.mandante,
            region: parsed.region || prev.proyecto.region,
            direccionCalle: parsed.ubicacionDetallada?.direccionCalle || parsed.direccion || prev.proyecto.direccionCalle,
            latitud: parsed.ubicacionDetallada?.latitud || prev.proyecto.latitud,
            longitud: parsed.ubicacionDetallada?.longitud || prev.proyecto.longitud,
          }
        }));
      }
    } catch (err) {
      console.error("Error loading project context:", err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Derived calculations (useMemo)
  const indexadoDinamico = useMemo(() => {
    return [...docState.capitulos].sort((a, b) => a.orden - b.orden);
  }, [docState.capitulos]);

  const calculosFinancieros = useMemo(() => {
    const subtotal = docState.computos.reduce((acc, curr) => acc + (curr.cantidad * curr.precioUnitarioCLP), 0);
    const iva = subtotal * 0.19;
    const total = subtotal + iva;
    return { subtotal, iva, total };
  }, [docState.computos]);

  const googleMapsUrl = useMemo(() => {
    return `https://maps.google.com/?q=${docState.proyecto.latitud},${docState.proyecto.longitud}`;
  }, [docState.proyecto.latitud, docState.proyecto.longitud]);

  // Handlers for mutations
  const updateMeta = (field: keyof MetadatosDocumento, val: string) => {
    setDocState(prev => ({ ...prev, metadatos: { ...prev.metadatos, [field]: val } }));
  };

  const updateProyecto = (field: keyof ProyectoGeo, val: string) => {
    setDocState(prev => ({ ...prev, proyecto: { ...prev.proyecto, [field]: val } }));
  };

  const updateCapitulo = (id: string, field: keyof Capitulo, val: string | number) => {
    setDocState(prev => ({
      ...prev,
      capitulos: prev.capitulos.map(c => c.id === id ? { ...c, [field]: val } : c)
    }));
  };

  const updateComputo = (id: string, field: keyof ComputoMetrico, val: string | number) => {
    setDocState(prev => ({
      ...prev,
      computos: prev.computos.map(c => c.id === id ? { ...c, [field]: val } : c)
    }));
  };

  // PDF Generation Engine
  const generatePDF = async () => {
    setIsExporting(true);
    try {
      const doc = new jsPDF({ format: "letter" });
      let pageNum = 1;
      let yPos = 40;

      // Header renderer
      const renderHeader = (pageInfo: number) => {
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, 216, 25, "F");
        
        doc.setFont("Helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`CÃ“DIGO: ${docState.metadatos.codigoDocumento}`, 14, 12);
        doc.text(`REV: ${docState.metadatos.revision}`, 14, 18);
        
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text("MEMORIA EXPLICATIVA ELÃ‰CTRICA", 108, 15, { align: "center" });
        
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(`FECHA: ${docState.metadatos.fechaEmision}`, 202, 12, { align: "right" });
        doc.text(`PÃ GINA: ${pageInfo}`, 202, 18, { align: "right" });
        
        doc.setDrawColor(226, 6, 19);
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

      // Portada y Antecedentes
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text("A. ANTECEDENTES DEL PROYECTO", 14, yPos);
      yPos += 8;

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Obra: ${docState.proyecto.nombre}`, 14, yPos); yPos += 6;
      doc.text(`Mandante: ${docState.proyecto.mandante}`, 14, yPos); yPos += 6;
      doc.text(`DirecciÃ³n: ${docState.proyecto.direccionCalle}, ${docState.proyecto.comuna}, ${docState.proyecto.region}`, 14, yPos); yPos += 6;
      
      // GPS Georeference
      doc.setFont("Helvetica", "bold");
      doc.text(`Coordenadas GPS: Lat ${docState.proyecto.latitud}, Lng ${docState.proyecto.longitud}`, 14, yPos); yPos += 6;
      doc.setFont("Helvetica", "normal");
      doc.setTextColor(37, 99, 235);
      doc.text(googleMapsUrl, 14, yPos); yPos += 12;
      doc.setTextColor(15, 23, 42);

      // Ã ndice DinÃ¡mico
      checkPageBreak(30);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.text("B. Ã NDICE DE LA MEMORIA", 14, yPos); yPos += 8;
      
      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      indexadoDinamico.forEach(cap => {
        checkPageBreak(8);
        doc.text(`${cap.orden}. ${cap.titulo}`, 14, yPos);
        yPos += 6;
      });
      yPos += 8;

      // CapÃ­tulos Narrativos
      indexadoDinamico.forEach(cap => {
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

      // CÃ³mputos MÃ©tricos (Tabla)
      checkPageBreak(40);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.text("C. CUADRO DE CÃ“MPUTOS MÃ‰TRICOS (REFERENCIAL)", 14, yPos); yPos += 6;

      const head = [["Ã tem", "DescripciÃ³n", "Unidad", "Cant", "P. Unitario ($)", "Total ($)"]];
      const body = docState.computos.map(c => [
        c.item,
        c.descripcion,
        c.unidad,
        c.cantidad.toString(),
        c.precioUnitarioCLP.toLocaleString("es-CL"),
        (c.cantidad * c.precioUnitarioCLP).toLocaleString("es-CL")
      ]);

      (doc as any).autoTable({
        startY: yPos,
        head: head,
        body: body,
        theme: "grid",
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold", fontSize: 8 },
        bodyStyles: { fontSize: 8, font: "courier" },
        margin: { left: 14, right: 14 },
        didDrawPage: (data: any) => {
          yPos = data.cursor.y + 10;
        }
      });

      // Financiero Total
      checkPageBreak(30);
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(10);
      doc.text(`Subtotal Neto: $${calculosFinancieros.subtotal.toLocaleString("es-CL")}`, 14, yPos); yPos += 5;
      doc.text(`IVA (19%): $${calculosFinancieros.iva.toLocaleString("es-CL")}`, 14, yPos); yPos += 5;
      doc.setTextColor(226, 6, 19);
      doc.text(`TOTAL GENERAL: $${calculosFinancieros.total.toLocaleString("es-CL")}`, 14, yPos); yPos += 15;
      doc.setTextColor(15, 23, 42);

      // Firmas SEC
      checkPageBreak(50);
      doc.setDrawColor(15, 23, 42);
      
      // Box 1 (Instalador)
      doc.line(30, yPos + 20, 90, yPos + 20);
      doc.setFontSize(8);
      doc.text(docState.metadatos.instaladorSEC.toUpperCase(), 60, yPos + 25, { align: "center" });
      doc.setFont("Helvetica", "normal");
      doc.text(`RUT: ${docState.metadatos.rutInstaladorSEC}`, 60, yPos + 29, { align: "center" });
      doc.text(`Licencia SEC: ${docState.metadatos.claseLicenciaSEC}`, 60, yPos + 33, { align: "center" });
      doc.setFont("Helvetica", "bold");
      doc.text("INSTALADOR AUTORIZADO SEC", 60, yPos + 37, { align: "center" });

      // Box 2 (Receptor / ITO)
      doc.line(126, yPos + 20, 186, yPos + 20);
      doc.text(docState.metadatos.receptorITO.toUpperCase(), 156, yPos + 25, { align: "center" });
      doc.setFont("Helvetica", "normal");
      doc.text("VÂ°BÂ° INSPECCIÃ“N TÃ‰CNICA DE OBRA", 156, yPos + 29, { align: "center" });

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
        INICIALIZANDO MOTOR DOCUMENTAL SCADA...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      {/* ── TOP HUD NAVIGATION ── */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 px-6 md:px-10 py-4 flex items-center justify-between shadow-sm">
        <button 
          onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
          className="flex items-center gap-3 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 hover:text-engineering-navy dark:hover:text-blue-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all font-black text-[10px] uppercase tracking-widest"
        >
          <ChevronLeft size={16} /> Volver al Proyecto
        </button>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 bg-engineering-navy/10 dark:bg-blue-500/10 text-engineering-navy dark:text-blue-400 rounded-lg flex items-center gap-2 border border-engineering-navy/20 dark:border-blue-500/20">
            <CheckCircle2 size={14} className="animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline-block">Document Engine Activo</span>
          </div>
          <button 
            onClick={generatePDF}
            disabled={isExporting}
            className={cn(
              "flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all shadow-md",
              isExporting 
                ? "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed" 
                : "bg-engineering-navy dark:bg-blue-600 text-white hover:bg-blue-700 active:scale-95"
            )}
          >
            {isExporting ? <Activity className="animate-spin" size={16} /> : <FileDown size={16} />}
            {isExporting ? "Compilando..." : "Exportar Oficial"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
        
        {/* ── PANEL IZQUIERDO: EDICIÃ“N (DARK THEME COMPATIBLE) ── */}
        <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-6 md:p-8 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
          
          <div className="mb-8">
            <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 uppercase tracking-tight flex items-center gap-3">
              <PenTool size={20} className="text-engineering-red" />
              Editor de Memoria
            </h2>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">ParametrizaciÃ³n del Documento TÃ©cnico</p>
          </div>

          <div className="space-y-10">
            {/* SecciÃ³n 1: Metadatos */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-engineering-navy dark:text-blue-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2">1. Metadatos del Documento</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">CÃ³digo Interno</label>
                  <input type="text" value={docState.metadatos.codigoDocumento} onChange={e => updateMeta("codigoDocumento", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">RevisiÃ³n</label>
                  <input type="text" value={docState.metadatos.revision} onChange={e => updateMeta("revision", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Instalador SEC (Firma)</label>
                  <input type="text" value={docState.metadatos.instaladorSEC} onChange={e => updateMeta("instaladorSEC", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">RUT SEC</label>
                  <input type="text" value={docState.metadatos.rutInstaladorSEC} onChange={e => updateMeta("rutInstaladorSEC", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Licencia SEC</label>
                  <input type="text" value={docState.metadatos.claseLicenciaSEC} onChange={e => updateMeta("claseLicenciaSEC", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" />
                </div>
              </div>
            </section>

            {/* SecciÃ³n 2: GeorreferenciaciÃ³n */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-engineering-navy dark:text-blue-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center gap-2">
                <MapPin size={14} /> 2. GeorreferenciaciÃ³n (RIC)
              </h3>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">DirecciÃ³n de Empalme</label>
                  <input type="text" value={docState.proyecto.direccionCalle} onChange={e => updateProyecto("direccionCalle", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Latitud</label>
                    <input type="text" value={docState.proyecto.latitud} onChange={e => updateProyecto("latitud", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-engineering-red" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Longitud</label>
                    <input type="text" value={docState.proyecto.longitud} onChange={e => updateProyecto("longitud", e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-engineering-red" />
                  </div>
                </div>
                
                {/* Georef Badge SCADA */}
                <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 relative overflow-hidden mt-2">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/10 blur-2xl -mr-10 -mt-10" />
                  <div className="flex items-center justify-between mb-2 relative z-10">
                    <span className="flex items-center gap-2 text-[9px] font-black text-green-400 uppercase tracking-widest">
                      <Navigation size={12} className="animate-pulse" />
                      GPS LINK ACTIVO
                    </span>
                  </div>
                  <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="text-[10px] font-mono text-blue-400 hover:text-blue-300 underline relative z-10 break-all">
                    {googleMapsUrl}
                  </a>
                </div>
              </div>
            </section>

            {/* SecciÃ³n 3: CapÃ­tulos Narrativos */}
            <section className="space-y-4">
              <h3 className="text-xs font-black text-engineering-navy dark:text-blue-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center gap-2">
                <BookOpen size={14} /> 3. Estructura Narrativa
              </h3>
              <div className="space-y-6">
                {indexadoDinamico.map((cap, idx) => (
                  <div key={cap.id} className="space-y-2 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-slate-500 uppercase">CapÃ­tulo {idx + 1}</span>
                    </div>
                    <input 
                      type="text" 
                      value={cap.titulo} 
                      onChange={e => updateCapitulo(cap.id, "titulo", e.target.value)}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:border-blue-500" 
                    />
                    <textarea 
                      value={cap.contenido}
                      onChange={e => updateCapitulo(cap.id, "contenido", e.target.value)}
                      rows={4}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-600 dark:text-slate-300 outline-none focus:border-blue-500 leading-relaxed custom-scrollbar"
                    />
                  </div>
                ))}
              </div>
            </section>

          </div>
        </div>

        {/* ── PANEL DERECHO: PREVISUALIZACIÃ“N TÃ‰CNICA (FONT MONO SCADA) ── */}
        <div className="lg:col-span-7 bg-slate-100 dark:bg-slate-950 p-6 md:p-10 overflow-y-auto max-h-[calc(100vh-80px)] custom-scrollbar">
          
          <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 shadow-2xl rounded-sm border border-slate-200 dark:border-slate-800 min-h-[1056px] relative p-10 md:p-14">
            
            {/* PDF Header Preview */}
            <div className="flex items-start justify-between border-b-2 border-engineering-red dark:border-red-600 pb-4 mb-10">
              <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <p>CÃ“DIGO: {docState.metadatos.codigoDocumento}</p>
                <p>REV: {docState.metadatos.revision}</p>
              </div>
              <div className="text-center">
                <h1 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-widest font-sans">
                  MEMORIA EXPLICATIVA ELÃ‰CTRICA
                </h1>
              </div>
              <div className="space-y-1 font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400 text-right">
                <p>FECHA: {docState.metadatos.fechaEmision}</p>
                <p>PÃ GINA: 1 / N</p>
              </div>
            </div>

            {/* Document Content SCADA Preview */}
            <div className="space-y-10">
              
              {/* Antecedentes */}
              <section className="space-y-4">
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest bg-slate-100 dark:bg-slate-800 p-2 font-sans">A. ANTECEDENTES DEL PROYECTO</h2>
                <div className="font-mono text-xs text-slate-700 dark:text-slate-300 space-y-2 pl-2">
                  <p><span className="text-slate-400">Obra:</span> {docState.proyecto.nombre}</p>
                  <p><span className="text-slate-400">Mandante:</span> {docState.proyecto.mandante}</p>
                  <p><span className="text-slate-400">DirecciÃ³n:</span> {docState.proyecto.direccionCalle}, {docState.proyecto.comuna}, {docState.proyecto.region}</p>
                  <div className="pt-2">
                    <p className="font-bold text-engineering-navy dark:text-blue-400">Coordenadas GPS: Lat {docState.proyecto.latitud}, Lng {docState.proyecto.longitud}</p>
                    <p className="text-[10px] text-blue-500 underline mt-1">{googleMapsUrl}</p>
                  </div>
                </div>
              </section>

              {/* Ã ndice */}
              <section className="space-y-4">
                <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest bg-slate-100 dark:bg-slate-800 p-2 font-sans">B. Ã NDICE DE LA MEMORIA</h2>
                <div className="font-mono text-xs text-slate-700 dark:text-slate-300 space-y-2 pl-2">
                  {indexadoDinamico.map(cap => (
                    <p key={`idx_${cap.id}`}>{cap.orden}. {cap.titulo}</p>
                  ))}
                </div>
              </section>

              {/* CapÃ­tulos */}
              <div className="space-y-8">
                {indexadoDinamico.map(cap => (
                  <section key={`content_${cap.id}`} className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white font-sans">{cap.orden}. {cap.titulo}</h3>
                    <p className="font-sans text-xs text-slate-600 dark:text-slate-400 leading-relaxed text-justify">
                      {cap.contenido}
                    </p>
                  </section>
                ))}
              </div>

              {/* Matriz de CÃ³mputos MÃ©tricos */}
              <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-2">
                  <Calculator size={14} className="text-slate-900 dark:text-white" />
                  <h2 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest font-sans">C. CUADRO DE CÃ“MPUTOS MÃ‰TRICOS</h2>
                </div>
                
                <table className="w-full text-left border-collapse font-mono text-[10px] md:text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-800 dark:border-slate-600 text-slate-900 dark:text-slate-200">
                      <th className="py-2 pr-2">Ã tem</th>
                      <th className="py-2 px-2">DescripciÃ³n</th>
                      <th className="py-2 px-2 text-center">Unidad</th>
                      <th className="py-2 px-2 text-right">Cant</th>
                      <th className="py-2 px-2 text-right">P. Unitario ($)</th>
                      <th className="py-2 pl-2 text-right font-black">Total ($)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-400">
                    {docState.computos.map(c => (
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
                    <div className="flex justify-between text-engineering-red dark:text-red-500 font-black border-t border-slate-300 dark:border-slate-700 pt-2">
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
                  <p className="font-black text-slate-900 dark:text-slate-200 pt-2 font-sans uppercase mt-6">VÂ°BÂ° InspecciÃ³n TÃ©cnica (ITO)</p>
                </div>
              </section>

            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
