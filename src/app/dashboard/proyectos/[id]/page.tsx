"use client";

import { useEffect, useState, startTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck, DollarSign, Activity, Zap, HardHat, MonitorCheck,
  Database, ChevronLeft, LayoutGrid, ChevronRight, Workflow,
  Trash2, Calendar, AlertTriangle, Flame, FileText, Droplets,
  Thermometer, Mountain, BarChart3, Waves, Ruler, Box
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useProject } from "@/contexts/ProjectContext";
import { Project, ProjectPhase } from "@/types";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard } from "@/components/kernel/BaseElements";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { PanelCoherencia } from "@/components/dashboard/PanelCoherencia";
import { PanelConfiguracionEconomica } from "@/components/financial/PanelConfiguracionEconomica";
import { PanelLicitacionCDE } from "@/components/dashboard/PanelLicitacionCDE";
import { PanelBIM } from "@/components/dashboard/PanelBIM";
import { PanelPresupuestoMaestro } from "@/components/dashboard/PanelPresupuestoMaestro";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Strict Types
interface Hito { id: string; nombre: string; fecha: string; completado: boolean; }
interface FilaCargas {
  id: string; circuito: string; nombre: string; uso: string; potenciaW: number;
  cantidad: number; fp: number; fdPercent: number; fasesCount: 1 | 3; tableroId: string;
  longitudM: number; seccionMm2: number;
}
function getCalibreSEC(corriente: number): { label: string; mm2: number } {
  if (corriente <= 10)  return { label: "1.5 mm²",  mm2: 1.5  };
  if (corriente <= 16)  return { label: "2.5 mm²",  mm2: 2.5  };
  if (corriente <= 20)  return { label: "4.0 mm²",  mm2: 4.0  };
  if (corriente <= 25)  return { label: "6.0 mm²",  mm2: 6.0  };
  if (corriente <= 32)  return { label: "10.0 mm²", mm2: 10.0 };
  if (corriente <= 40)  return { label: "16.0 mm²", mm2: 16.0 };
  if (corriente <= 63)  return { label: "25.0 mm²", mm2: 25.0 };
  return { label: "Según Proyecto", mm2: 35.0 };
}
interface Tablero { id: string; nombre: string; padreId: string | null; alimentadorMm2: number; proteccionA: number; fases: 1 | 3; }
interface PartidaAPU { id: string; codigo: string; descripcion: string; unidad: string; cantidad: number; precioUnitario: number; }
interface DetailedProjectData {
  id: string; nombre: string; mandante: string; region: string; direccion: string;
  tipo: string; superficie: number; presupuestoRaw: number; especialidades: string[];
  fase: ProjectPhase; hitos: Hito[]; cuadroCargas: FilaCargas[]; tableros: Tablero[];
  partidasAPU: PartidaAPU[]; gastosGeneralesPct?: number; utilidadPct?: number;
  rolAvaluo?: string; arquitecto?: string; comuna?: string; propietario?: string;
  destinoEdificacion?: string; superficieM2?: number; permisoEdificacion?: string;
  profesionalResponsable?: string;
}

const REGIONES_CHILE = [
  "Arica y Parinacota", "Tarapacá", "Antofagasta", "Atacama", "Coquimbo",
  "Valparaíso", "Metropolitana", "O'Higgins", "Maule", "Ñuble", "Biobío",
  "Araucanía", "Los Ríos", "Los Lagos", "Aysén", "Magallanes"
];
const TIPOS_OBRA = ["Residencial", "Comercial", "Industrial", "Salud", "Educación", "Vial"] as const;
const ESPECIALIDADES = ["Eléctrico", "Sanitario", "Gas", "Estructural", "Mecánica de Suelo", "Térmico"] as const;

export default function ProyectoDetalle() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  useAuth();
  const { syncProjectCache } = useProject();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [projectData, setProjectData] = useState<DetailedProjectData | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);

    const loadProject = async () => {
      try {
        const decodedId = decodeURIComponent(id);
        const docSnap = await getDoc(doc(db, "proyectos", decodedId));
        if (!docSnap.exists()) {
          router.replace("/dashboard/proyectos");
          return;
        }

        const baseProject = docSnap.data();
        const dataKey = `project_data_${decodedId}`;
        const savedDetail = localStorage.getItem(dataKey);

        if (savedDetail) {
          const parsed = JSON.parse(savedDetail) as DetailedProjectData;
          // Actualizar con data fresca de Firestore por si cambió
          parsed.nombre = baseProject.nombre || parsed.nombre;
          parsed.fase = baseProject.fase || parsed.fase;
          parsed.presupuestoRaw = baseProject.presupuesto ?? parsed.presupuestoRaw;
          setProjectData(parsed);
          syncProjectCache({ id: parsed.id, nombre: parsed.nombre, direccion: parsed.direccion });
        } else {
          const initialDetail: DetailedProjectData = {
            id: decodedId,
            nombre: baseProject.nombre || "Sin nombre",
            mandante: "",
            region: baseProject.region || "",
            direccion: baseProject.direccion || "",
            tipo: baseProject.tipo || "Residencial",
            superficie: 0,
            presupuestoRaw: typeof baseProject.presupuesto === "number" ? baseProject.presupuesto : 0,
            especialidades: baseProject.especialidades || ["Eléctrico", "Sanitario"],
            fase: (baseProject.fase as ProjectPhase) || "estudio",
            hitos: [
              { id: "h1", nombre: "Inicio de Obra", fecha: new Date().toISOString().split("T")[0], completado: false },
              { id: "h2", nombre: "Hormigones", fecha: "", completado: false },
              { id: "h3", nombre: "Cubierta", fecha: "", completado: false },
              { id: "h4", nombre: "Entrega Final", fecha: "", completado: false }
            ],
            cuadroCargas: [], tableros: [], partidasAPU: [],
            gastosGeneralesPct: 10, utilidadPct: 8,
            rolAvaluo: "", arquitecto: "", comuna: "",
            propietario: "", destinoEdificacion: baseProject.tipo || "Residencial",
            superficieM2: 0, permisoEdificacion: "", profesionalResponsable: ""
          };
          localStorage.setItem(dataKey, JSON.stringify(initialDetail));
          setProjectData(initialDetail);
          syncProjectCache({ id: initialDetail.id, nombre: initialDetail.nombre, direccion: initialDetail.direccion });
        }
      } catch (err) {
        console.error("[ProyectoDetalle] Error al cargar proyecto:", err);
        router.replace("/dashboard/proyectos");
      } finally {
        setLoading(false);
      }
    };

    loadProject();
  }, [id, router, syncProjectCache]);

  const saveProject = async (updated: DetailedProjectData) => {
    setProjectData(updated);
    localStorage.setItem(`project_data_${id}`, JSON.stringify(updated));

    try {
      await updateDoc(doc(db, "proyectos", id), {
        nombre: updated.nombre,
        tipo: updated.tipo,
        region: updated.region,
        especialidades: updated.especialidades,
        fase: updated.fase,
        presupuesto: updated.presupuestoRaw
      });
    } catch (err) {
      console.error("Error actualizando proyecto en firestore:", err);
    }
    syncProjectCache({ id: updated.id, nombre: updated.nombre, direccion: updated.direccion });
  };

  const inputStyle = {};
  const inputClass = "w-full border rounded-2xl px-6 py-4 text-sm font-bold outline-none focus:border-blue-500 transition-all shadow-sm";

  if (loading) {
    return <PageSkeleton />;
  }

  if (!projectData) {
    return (
      <div className={cn("text-center py-48 rounded-[3.5rem] shadow-sm border-2 border-dashed", "bg-zinc-900 border-zinc-800")}>
        <AlertTriangle size={64} className="mx-auto text-red-500 mb-8 opacity-50" />
        <h2 className={cn("text-3xl font-black tracking-tighter uppercase", "text-zinc-100")}>Nodo de Proyecto Offline</h2>
        <p className={cn("text-[10px] font-bold uppercase tracking-widest mt-4", "text-zinc-400")}>No se pudo localizar la identidad del activo en el registro local</p>
        <Link href="/dashboard/proyectos" className="mt-12 inline-flex items-center gap-4 px-10 py-5 bg-blue-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-xl shadow-blue-900/20">
          <ChevronLeft size={18} /> Volver al Portafolio
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: Activity },
    { id: "general", label: "Datos Generales", icon: LayoutGrid },
    { id: "especialidades", label: "Especialidades", icon: Workflow },
    { id: "presupuesto", label: "Presupuesto 💰", icon: DollarSign },
    { id: "licitacion", label: "Gestor CDE 📁", icon: FileText },
    { id: "bim", label: "BIM — PEB 🏗️", icon: Box },
  ];

  // ── Cálculo avance por especialidad ────────────────────────────────────────
  const ESPECIALIDADES_CONFIG = [
    { name: "Eléctrico",         icon: Zap,         color: "#F59E0B", path: `/dashboard/proyectos/${id}/ingenieria/electrico`   },
    { name: "Sanitario",         icon: Droplets,    color: "#0EA5E9", path: `/dashboard/proyectos/${id}/ingenieria/sanitario`   },
    { name: "Gas",               icon: Flame,       color: "#F97316", path: `/dashboard/proyectos/${id}/ingenieria/gas`         },
    { name: "Térmico",           icon: Thermometer, color: "#8B5CF6", path: `/dashboard/proyectos/${id}/ingenieria/termico`     },
    { name: "Estructural",       icon: BarChart3,   color: "#64748B", path: `/dashboard/proyectos/${id}/ingenieria/estructural` },
    { name: "Mecánica de Suelo", icon: Mountain,    color: "#8B5CF6", path: ""                                                   },
  ];

  // Timeline ficticio de actividades recientes basado en hitos del proyecto
  const timeline = [
    ...projectData.hitos
      .filter(h => h.completado && h.fecha)
      .map(h => ({ tipo: "hito" as const, texto: h.nombre, fecha: h.fecha, color: "#16A34A" })),
    { tipo: "sistema" as const, texto: "Proyecto creado en ObraPro Chile", fecha: projectData.hitos[0]?.fecha || new Date().toISOString().split("T")[0], color: "#2D6BE4" },
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);

  return (
    <div className="space-y-12 pb-20">
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <TelemetryCard label="Integridad" value="Nominal" icon={ShieldCheck} color="cyan" />
        <TelemetryCard label="Regulación" value="Norma Chilena" icon={MonitorCheck} color="navy" />
        <TelemetryCard label="Fase Operativa" value={projectData.fase.toUpperCase()} icon={Workflow} color="orange" />
        <TelemetryCard label="Sincronización" value="Activa" icon={Database} color="navy" />
      </div>

      {/* ── Coherencia constructiva: cubicación → APU → presupuesto ── */}
      <PanelCoherencia proyectoId={projectData.id ?? null} />

      {/* ── Fuente única de la regla económica (NCh 1156) ── */}
      <PanelConfiguracionEconomica proyectoId={projectData.id ?? null} />


      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div className="flex items-center gap-8">
          <Link href="/dashboard/proyectos" className={cn("p-5 border rounded-[1.5rem] transition-all group shadow-sm hover:border-blue-500", "bg-zinc-900 border-zinc-800 text-zinc-400")}>
            <ChevronLeft size={24} className="group-hover:-translate-x-1 transition-transform group-hover:text-blue-500" />
          </Link>
          <div className="space-y-2">
            <h1 className={cn("text-4xl font-black uppercase tracking-tighter", "text-zinc-100")}>{projectData.nombre}</h1>
            <div className="flex items-center gap-6">
               <StatusBadge status={projectData.fase.toUpperCase()} variant="navy" />
               <div className="w-1.5 h-1.5 rounded-full bg-blue-600/50" />
               <span className={cn("text-[11px] font-black uppercase tracking-widest leading-none", "text-zinc-400")}>
                 {projectData.tipo}{' // '}{projectData.region}{' // '}{projectData.superficie} m²
               </span>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
           <TechnicalGlass className="px-8 py-5 flex items-center gap-5">
              <div className="w-3 h-3 rounded-full bg-blue-600 animate-pulse" />
              <div className="space-y-1">
                 <p className={cn("text-[10px] font-black uppercase tracking-widest leading-none", "text-zinc-100")}>Monitoreo Local</p>
                 <p className={cn("text-[9px] font-bold uppercase tracking-widest", "text-zinc-400")}>ID: {projectData.id}</p>
              </div>
           </TechnicalGlass>
        </div>
      </div>

      <div className={cn("flex p-2 rounded-[2rem] border shadow-sm overflow-x-auto scrollbar-hide", "bg-zinc-900 border-zinc-800")}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-4 px-8 py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all relative whitespace-nowrap",
              activeTab === tab.id ? "bg-blue-600 text-white shadow-xl shadow-blue-900/20" : "hover:bg-blue-600/5"
            )}
            style={activeTab !== tab.id ? { color: "#64748B" } : {}}
          >
            <tab.icon size={18} className={cn(activeTab === tab.id ? "text-white" : "opacity-70")} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="min-h-[500px]">
        <AnimatePresence mode="wait">

          {/* ── TAB DASHBOARD ─────────────────────────────────────────────────── */}
          {activeTab === "dashboard" && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-8">

              {/* Hero Card */}
              <div
                className={cn("relative overflow-hidden rounded-[2rem] p-8", "bg-zinc-900 border-zinc-800 shadow-sm")}
              >
                <div className="absolute inset-0 opacity-5 pointer-events-none"
                  style={{ background: "linear-gradient(135deg, #2D6BE4 0%, transparent 60%)" }} />
                <div className="relative flex flex-col md:flex-row md:items-center gap-6">
                  {/* Avatar / Ícono proyecto */}
                  <div
                    className={cn("w-20 h-20 rounded-2xl flex items-center justify-center flex-shrink-0 text-3xl font-black", "bg-blue-900/30 text-blue-500 border-blue-800")}
                  >
                    {projectData.nombre.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <h2 className={cn("text-2xl font-black uppercase tracking-tight", "text-zinc-100")}>
                      {projectData.nombre}
                    </h2>
                    <div className="flex flex-wrap gap-3 mt-2">
                      <span className={cn("text-xs font-bold px-3 py-1 rounded-full", "bg-zinc-800 text-zinc-400")}>
                        {projectData.tipo}
                      </span>
                      <span className={cn("text-xs font-bold px-3 py-1 rounded-full", "bg-zinc-800 text-zinc-400")}>
                        {projectData.region}
                      </span>
                      <span className={cn("text-xs font-bold px-3 py-1 rounded-full", "bg-zinc-800 text-zinc-400")}>
                        {projectData.superficie} m²
                      </span>
                      <span className={cn("text-xs font-bold px-3 py-1 rounded-full", "bg-blue-900/30 text-blue-500")}>
                        {projectData.fase.toUpperCase()}
                      </span>
                    </div>
                    <p className={cn("text-sm mt-2", "text-zinc-400")}>
                      {projectData.mandante} — {projectData.direccion}
                    </p>
                  </div>
                  {/* Presupuesto destacado */}
                  <div className="text-right flex-shrink-0">
                    <p className={cn("text-[9px] font-black uppercase tracking-widest mb-1", "text-zinc-400")}>Presupuesto</p>
                    <p className={cn("text-2xl font-black", "text-blue-500 font-mono")}>
                      {new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(projectData.presupuestoRaw)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Progreso por especialidad */}
                <div
                  className={cn("lg:col-span-2 rounded-[2rem] p-6", "bg-zinc-900 border-zinc-800")}
                >
                  <h3 className={cn("text-xs font-black uppercase tracking-widest mb-5", "text-zinc-400")}>
                    Progreso por Especialidad
                  </h3>
                  <div className="space-y-4">
                    {ESPECIALIDADES_CONFIG.map((esp) => {
                      const activa = projectData.especialidades.includes(esp.name);
                      // Progreso simulado basado en estado del proyecto
                      const fases = ["estudio", "diseño", "tramitacion", "construccion", "recepcion"];
                      const faseIdx = fases.indexOf(projectData.fase);
                      const progreso = activa ? Math.min(100, Math.round((faseIdx + 1) * 20 + (esp.name === "Eléctrico" ? 10 : 0))) : 0;
                      return (
                        <div key={esp.name}>
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-2">
                              <esp.icon size={13} style={{ color: activa ? esp.color : "#94A3B8" }} />
                              <span className="text-xs font-bold" style={{ color: activa ? "#1E3A5F" : "#94A3B8" }}>
                                {esp.name}
                              </span>
                              {!activa && (
                                <span className={cn("text-[8px] font-black uppercase px-1.5 py-0.5 rounded", "bg-zinc-800 text-zinc-500")}>
                                  Inactivo
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-black" style={{ color: esp.color, fontFamily: "JetBrains Mono" }}>
                              {progreso}%
                            </span>
                          </div>
                          <div className={cn("h-2 rounded-full overflow-hidden", "bg-zinc-900")}>
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${progreso}%` }}
                              transition={{ duration: 0.7, ease: "easeOut" }}
                              className="h-full rounded-full"
                              style={{ background: activa ? esp.color : "transparent" }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Semáforo normativo + timeline */}
                <div className="space-y-4">
                  {/* Semáforo */}
                  <div
                    className={cn("rounded-[2rem] p-5", "bg-zinc-900 border-zinc-800")}
                  >
                    <h3 className={cn("text-[10px] font-black uppercase tracking-widest mb-4", "text-zinc-400")}>
                      Semáforo Normativo
                    </h3>
                    {[
                      { label: "Diseño Eléctrico", estado: "verde", norma: "RIC N°4" },
                      { label: "Instalación Gas",  estado: "amarillo", norma: "DS N°66" },
                      { label: "Agua Potable",     estado: "verde",   norma: "NCh 2485" },
                      { label: "Térmica",          estado: "gris",    norma: "OGUC 4.1.10" },
                    ].map((item) => {
                      const color = item.estado === "verde" ? "#16A34A" : item.estado === "amarillo" ? "#D97706" : item.estado === "rojo" ? "#DC2626" : "#94A3B8";
                      const bg = item.estado === "verde" ? "rgba(22,163,74,0.1)" : item.estado === "amarillo" ? "rgba(217,119,6,0.1)" : item.estado === "rojo" ? "rgba(220,38,38,0.1)" : "#F8FAFC";
                      return (
                        <div key={item.label} className={cn("flex items-center gap-3 py-2 border-b last:border-0", "border-zinc-800")}>
                          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
                          <div className="flex-1">
                            <p className={cn("text-[10px] font-bold", "text-zinc-100")}>{item.label}</p>
                            <p className={cn("text-[9px]", "text-zinc-400")}>{item.norma}</p>
                          </div>
                          <span className="text-[8px] font-black px-1.5 py-0.5 rounded" style={{ background: bg, color }}>
                            {item.estado.toUpperCase()}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Timeline actividades */}
                  <div
                    className={cn("rounded-[2rem] p-5", "bg-zinc-900 border-zinc-800")}
                  >
                    <h3 className={cn("text-[10px] font-black uppercase tracking-widest mb-4", "text-zinc-400")}>
                      Actividades Recientes
                    </h3>
                    {timeline.length === 0 ? (
                      <p className={cn("text-[10px]", "text-zinc-400")}>Sin actividades registradas.</p>
                    ) : (
                      <div className="space-y-3">
                        {timeline.map((ev, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div
                              className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                              style={{ background: ev.color }}
                            />
                            <div>
                              <p className={cn("text-[10px] font-bold", "text-zinc-100")}>{ev.texto}</p>
                              <p className={cn("text-[9px]", "text-zinc-400")}>{ev.fecha}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Cards acceso rápido especialidades */}
              <div>
                <h3 className={cn("text-[10px] font-black uppercase tracking-widest mb-4", "text-zinc-400")}>
                  Acceso Rápido
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {ESPECIALIDADES_CONFIG.map((esp) => {
                    const activa = projectData.especialidades.includes(esp.name);
                    return (
                      <button
                        key={esp.name}
                        onClick={() => { if (activa && esp.path) router.push(esp.path); }}
                        className="p-4 rounded-xl border text-left transition-all hover:scale-[1.02] active:scale-[0.98]"
                        style={{
                          background: activa ? "rgba(255,255,255,0.92)" : "#F8FAFC",
                          borderColor: activa ? esp.color + "44" : "rgba(226,232,240,0.6)",
                          opacity: activa ? 1 : 0.5,
                          cursor: activa ? "pointer" : "default",
                        }}
                      >
                        <esp.icon size={18} className="mb-2" style={{ color: activa ? esp.color : "#94A3B8" }} />
                        <p className="text-[10px] font-black uppercase leading-tight" style={{ color: activa ? "#1E3A5F" : "#94A3B8" }}>
                          {esp.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "general" && (
            <motion.div key="general" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-8 space-y-10">
                <EngineeringCard title="Datos Técnicos del Activo" subtitle="Modificación de Parámetros Clave" variant="navy">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Nombre del Proyecto</label>
                      <InputGroup className="border-zinc-800 bg-zinc-900 shadow-sm focus-within:border-blue-500 transition-all rounded-xl h-11">
                        <InputGroupInput type="text" value={projectData.nombre} onChange={e => saveProject({ ...projectData, nombre: e.target.value })} className="font-bold px-4 h-full" />
                      </InputGroup>
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Mandante / Propietario</label>
                      <InputGroup className="border-zinc-800 bg-zinc-900 shadow-sm focus-within:border-blue-500 transition-all rounded-xl h-11">
                        <InputGroupInput type="text" value={projectData.mandante} onChange={e => saveProject({ ...projectData, mandante: e.target.value })} className="font-bold px-4 h-full" />
                      </InputGroup>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Dirección / Ubicación</label>
                      <InputGroup className="border-zinc-800 bg-zinc-900 shadow-sm focus-within:border-blue-500 transition-all rounded-xl h-11">
                        <InputGroupInput type="text" value={projectData.direccion} onChange={e => saveProject({ ...projectData, direccion: e.target.value })} className="font-bold px-4 h-full" />
                      </InputGroup>
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Región</label>
                      <div className="relative">
                        <select value={projectData.region} onChange={e => saveProject({ ...projectData, region: e.target.value })} className={cn(inputClass, "appearance-none bg-zinc-900 border-zinc-800 text-zinc-100 rounded-xl h-11 py-0 flex items-center")}>
                          {REGIONES_CHILE.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Tipo de Obra</label>
                      <div className="relative">
                        <select value={projectData.tipo} onChange={e => saveProject({ ...projectData, tipo: e.target.value })} className={cn(inputClass, "appearance-none bg-zinc-900 border-zinc-800 text-zinc-100 rounded-xl h-11 py-0 flex items-center")}>
                          {TIPOS_OBRA.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Superficie</label>
                      <InputGroup className="border-zinc-800 bg-zinc-900 shadow-sm focus-within:border-blue-500 transition-all rounded-xl h-11 font-mono">
                        <InputGroupInput type="number" value={projectData.superficie} onChange={e => saveProject({ ...projectData, superficie: Number(e.target.value) })} className="font-bold px-4 h-full text-right" />
                        <InputGroupAddon align="inline-end">
                          <InputGroupText className="font-bold text-[10px] uppercase text-zinc-500">m²</InputGroupText>
                        </InputGroupAddon>
                      </InputGroup>
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Presupuesto</label>
                      <InputGroup className="border-zinc-800 bg-zinc-900 shadow-sm focus-within:border-blue-500 transition-all rounded-xl h-11 font-mono">
                        <InputGroupAddon align="inline-start">
                          <InputGroupText className="font-bold text-[10px] uppercase text-zinc-500 px-3">$</InputGroupText>
                        </InputGroupAddon>
                        <InputGroupInput type="number" value={projectData.presupuestoRaw} onChange={e => saveProject({ ...projectData, presupuestoRaw: Number(e.target.value) })} className="font-bold px-4 h-full" />
                        <InputGroupAddon align="inline-end">
                          <InputGroupText className="font-bold text-[10px] uppercase text-zinc-500 pr-3">CLP</InputGroupText>
                        </InputGroupAddon>
                      </InputGroup>
                    </div>
                  </div>

                  <div className={cn("mt-8 pt-8 border-t", "border-zinc-800")}>
                    <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] block mb-4", "text-zinc-400")}>Especialidades Habilitadas</label>
                    <div className="flex flex-wrap gap-3">
                      {ESPECIALIDADES.map(esp => {
                        const active = projectData.especialidades.includes(esp);
                        return (
                          <button
                            key={esp} type="button"
                            onClick={() => {
                              const nextEsp = active ? projectData.especialidades.filter(e => e !== esp) : [...projectData.especialidades, esp];
                              saveProject({ ...projectData, especialidades: nextEsp });
                            }}
                            className={cn("py-2.5 px-6 rounded-xl border text-[9px] font-black uppercase tracking-[0.1em] transition-all", active ? "bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-900/20" : "")}
                            style={!active ? { background: "#F8FAFC", borderColor: "#CBD5E1", color: "#64748B" } : {}}
                          >
                            {esp}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </EngineeringCard>

                <EngineeringCard title="Información Legal y DOM" subtitle="Parámetros Institucionales" variant="cyan">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Rol de Avalúo</label>
                      <input type="text" value={projectData.rolAvaluo || ""} onChange={e => saveProject({ ...projectData, rolAvaluo: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Comuna</label>
                      <input type="text" value={projectData.comuna || ""} onChange={e => saveProject({ ...projectData, comuna: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Arquitecto</label>
                      <input type="text" value={projectData.arquitecto || ""} onChange={e => saveProject({ ...projectData, arquitecto: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Propietario / Mandante</label>
                      <input type="text" value={projectData.propietario || projectData.mandante || ""} onChange={e => saveProject({ ...projectData, propietario: e.target.value, mandante: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Profesional Responsable</label>
                      <input type="text" value={projectData.profesionalResponsable || ""} onChange={e => saveProject({ ...projectData, profesionalResponsable: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[9px] font-black uppercase tracking-[0.2em] ml-1", "text-zinc-400")}>Permiso Edificación</label>
                      <input type="text" value={projectData.permisoEdificacion || ""} onChange={e => saveProject({ ...projectData, permisoEdificacion: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                </EngineeringCard>
              </div>

              <div className="lg:col-span-4 space-y-10">
                <EngineeringCard title="Hitos de Proyecto" variant="orange">
                  <div className="space-y-4 mt-6">
                    {projectData.hitos.map((hito, idx) => (
                      <div key={hito.id} className={cn("p-5 border rounded-2xl space-y-3", "bg-zinc-900 border-zinc-800")}>
                        <div className="flex items-center justify-between">
                          <span className={cn("text-[10px] font-black uppercase tracking-wide", "text-zinc-100")}>{hito.nombre}</span>
                          <input type="checkbox" checked={hito.completado} onChange={e => {
                            const newHitos = [...projectData.hitos];
                            newHitos[idx].completado = e.target.checked;
                            saveProject({ ...projectData, hitos: newHitos });
                          }} className="w-4 h-4 rounded text-blue-500 border-gray-300 focus:ring-0 cursor-pointer" />
                        </div>
                        <div className={cn("flex items-center gap-3 p-2.5 rounded-xl border", "bg-zinc-900 border-zinc-800")}>
                          <Calendar size={14} style={{ color: "#94A3B8" }} />
                          <input type="date" value={hito.fecha} onChange={e => {
                            const newHitos = [...projectData.hitos];
                            newHitos[idx].fecha = e.target.value;
                            saveProject({ ...projectData, hitos: newHitos });
                          }} className={cn("bg-transparent text-[10px] font-black uppercase tracking-widest outline-none w-full border-none p-0", "text-zinc-400")} />
                        </div>
                      </div>
                    ))}
                  </div>
                </EngineeringCard>
              </div>
            </motion.div>
          )}

          {activeTab === "especialidades" && (
            <motion.div key="especialidades" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                { name: "Eléctrico",   desc: "Cuadro Cargas (RIC)",   icon: Zap,         path: `/dashboard/proyectos/${id}/ingenieria/electrico`,   esp: "Eléctrico",         isPlaceholder: false },
                { name: "Sanitario",   desc: "Agua Potable (RIDAA)",  icon: Droplets,    path: `/dashboard/proyectos/${id}/ingenieria/sanitario`,   esp: "Sanitario",         isPlaceholder: false },
                { name: "Gas",         desc: "Instalación (DS N°66)", icon: Flame,       path: `/dashboard/proyectos/${id}/ingenieria/gas`,         esp: "Gas",               isPlaceholder: false },
                { name: "Térmico",     desc: "Envolvente (NCh 853)",  icon: Thermometer, path: `/dashboard/proyectos/${id}/ingenieria/termico`,     esp: "Térmico",           isPlaceholder: false },
                { name: "Estructural", desc: "Diseño NCh 433",        icon: BarChart3,   path: `/dashboard/proyectos/${id}/ingenieria/estructural`, esp: "Estructural",       isPlaceholder: false },
                { name: "Mec. Suelos", desc: "Capacidad Portante",    icon: Mountain,    path: `#`,                                                 esp: "Mecánica de Suelo", isPlaceholder: true  },
              ].map((espMod, idx) => {
                const isLinked = projectData.especialidades.includes(espMod.esp);
                return (
                  <TechnicalGlass key={idx} className="p-8 flex flex-col justify-between h-[220px]">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div className={cn("p-3.5 border rounded-xl", "bg-zinc-900 border-zinc-800 text-zinc-100")}>
                          <espMod.icon size={22} />
                        </div>
                        <StatusBadge status={isLinked ? "ACTIVO" : "INACTIVO"} variant={isLinked ? "navy" : "neutral"} />
                      </div>
                      <div className="space-y-1">
                        <h4 className={cn("text-sm font-black uppercase", "text-zinc-100")}>{espMod.name}</h4>
                        <p className={cn("text-[9px] font-black uppercase leading-tight", "text-zinc-400")}>{espMod.desc}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => !espMod.isPlaceholder && router.push(espMod.path)}
                      className={cn("w-full py-3 border rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3", espMod.isPlaceholder ? "opacity-50 cursor-not-allowed" : "hover:border-blue-500 hover:text-blue-500", "bg-zinc-900 border-zinc-800 text-zinc-400")}
                    >
                      {espMod.isPlaceholder ? "Próximamente" : "Abrir Herramienta"} <ChevronRight size={14} />
                    </button>
                  </TechnicalGlass>
                );
              })}
            </motion.div>
          )}

          {activeTab === "presupuesto" && (
            <motion.div key="presupuesto" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <PanelPresupuestoMaestro
                proyectoId={projectData.id ?? null}
                proyectoNombre={projectData.nombre}
                presupuestoBase={projectData.presupuestoRaw}
              />
            </motion.div>
          )}

          {activeTab === "licitacion" && (
            <motion.div key="licitacion" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <PanelLicitacionCDE proyectoId={projectData.id ?? null} />
            </motion.div>
          )}

          {activeTab === "bim" && (
            <motion.div key="bim" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }}>
              <PanelBIM
                proyectoId={projectData.id ?? null}
                proyectoNombre={projectData.nombre}
                mandante={projectData.mandante}
                region={projectData.region}
                superficie={projectData.superficie}
                tipo={projectData.tipo}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
