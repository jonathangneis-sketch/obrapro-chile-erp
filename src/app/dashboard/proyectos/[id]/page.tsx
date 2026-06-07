"use client";

import { useEffect, useState, startTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck, DollarSign, Activity, Zap, HardHat, MonitorCheck,
  Database, ChevronLeft, LayoutGrid, ChevronRight, Workflow,
  Trash2, Calendar, AlertTriangle, Flame, FileText, Droplets,
  Thermometer, Mountain, BarChart3, Waves, Ruler
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Project, ProjectPhase } from "@/types";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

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
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [projectData, setProjectData] = useState<DetailedProjectData | null>(null);

  useEffect(() => {
    if (!id) return;
    startTransition(() => { setLoading(true); });
    startTransition(() => {
      try {
        const dataKey = `project_data_${id}`;
        const savedDetail = localStorage.getItem(dataKey);

        if (savedDetail) {
          setProjectData(JSON.parse(savedDetail) as DetailedProjectData);
        } else {
          const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]") as Project[];
          const baseProject = savedProjects.find(p => p.id === id);

          const initialDetail: DetailedProjectData = {
            id: id, nombre: baseProject?.nombre || "Proyecto Horizonte", mandante: "Propietario General",
            region: baseProject?.region || "Metropolitana", direccion: "Dirección Referencial s/n",
            tipo: baseProject?.tipo || "Residencial", superficie: 180, presupuestoRaw: baseProject?.presupuesto || 24000000,
            especialidades: baseProject?.especialidades || ["Eléctrico", "Sanitario"], fase: (baseProject?.fase as ProjectPhase) || "estudio",
            hitos: [
              { id: "h1", nombre: "Inicio de Obra", fecha: new Date().toISOString().split('T')[0], completado: true },
              { id: "h2", nombre: "Hormigones", fecha: "", completado: false },
              { id: "h3", nombre: "Cubierta", fecha: "", completado: false },
              { id: "h4", nombre: "Entrega", fecha: "", completado: false }
            ],
            cuadroCargas: [], tableros: [], partidasAPU: [],
            gastosGeneralesPct: 10, utilidadPct: 8, rolAvaluo: "", arquitecto: "", comuna: "Santiago",
            propietario: "Propietario General", destinoEdificacion: baseProject?.tipo || "Residencial",
            superficieM2: 180, permisoEdificacion: "", profesionalResponsable: ""
          };
          localStorage.setItem(dataKey, JSON.stringify(initialDetail));
          setProjectData(initialDetail);
        }
      } catch (err) {
        console.error("Error loading project details:", err);
      } finally {
        setLoading(false);
      }
    });
  }, [id]);

  const saveProject = (updated: DetailedProjectData) => {
    setProjectData(updated);
    localStorage.setItem(`project_data_${id}`, JSON.stringify(updated));

    const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]") as Project[];
    const updatedProjects = savedProjects.map(p => {
      if (p.id === id) {
        return { ...p, nombre: updated.nombre, tipo: updated.tipo, region: updated.region, especialidades: updated.especialidades, fase: updated.fase, presupuesto: updated.presupuestoRaw };
      }
      return p;
    });
    localStorage.setItem("mock_projects", JSON.stringify(updatedProjects));
  };

  const inputStyle = { background: "var(--bg-elevated)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" };
  const inputClass = "w-full border rounded-2xl px-6 py-4 text-sm font-bold outline-none focus:border-indigo-500 transition-all shadow-sm";

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-48 gap-8">
        <div className="relative">
           <Activity className="text-indigo-500 animate-spin" size={64} />
           <div className="absolute inset-0 border-4 border-indigo-500/10 rounded-full animate-ping" />
        </div>
        <p className="text-[11px] font-black uppercase tracking-[0.5em] animate-pulse" style={{ color: "var(--text-muted)" }}>Sincronizando Nodo de Activo...</p>
      </div>
    );
  }

  if (!projectData) {
    return (
      <div className="text-center py-48 rounded-[3.5rem] shadow-sm border-2 border-dashed" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-strong)" }}>
        <AlertTriangle size={64} className="mx-auto text-red-500 mb-8 opacity-50" />
        <h2 className="text-3xl font-black tracking-tighter uppercase" style={{ color: "var(--text-primary)" }}>Nodo de Proyecto Offline</h2>
        <p className="text-[10px] font-bold uppercase tracking-widest mt-4" style={{ color: "var(--text-muted)" }}>No se pudo localizar la identidad del activo en el registro local</p>
        <Link href="/dashboard/proyectos" className="mt-12 inline-flex items-center gap-4 px-10 py-5 bg-indigo-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-xl shadow-indigo-500/20">
          <ChevronLeft size={18} /> Volver al Portafolio
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: Activity },
    { id: "general", label: "Datos Generales", icon: LayoutGrid },
    { id: "especialidades", label: "Especialidades", icon: Workflow },
    { id: "presupuesto", label: "Presupuesto 💰", icon: DollarSign }
  ];

  // ── Cálculo avance por especialidad ────────────────────────────────────────
  const ESPECIALIDADES_CONFIG = [
    { name: "Eléctrico",       icon: Zap,       color: "#2D6BE4", path: "/dashboard/herramientas/electrico" },
    { name: "Sanitario",       icon: Droplets,  color: "#0EA5E9", path: "/dashboard/herramientas/sanitario" },
    { name: "Gas",             icon: Flame,     color: "#D97706", path: "/dashboard/herramientas/gas" },
    { name: "Térmico",         icon: Thermometer, color: "#16A34A", path: "/dashboard/herramientas/termico" },
    { name: "Mecánica de Suelo", icon: Mountain, color: "#8B5CF6", path: "#" },
    { name: "Estructural",     icon: BarChart3, color: "#EC4899", path: "#" },
  ] as const;

  // Timeline ficticio de actividades recientes basado en hitos del proyecto
  const timeline = [
    ...projectData.hitos
      .filter(h => h.completado && h.fecha)
      .map(h => ({ tipo: "hito" as const, texto: h.nombre, fecha: h.fecha, color: "#16A34A" })),
    { tipo: "sistema" as const, texto: "Proyecto creado en ObraPro Chile", fecha: projectData.hitos[0]?.fecha || new Date().toISOString().split("T")[0], color: "var(--primary)" },
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);

  return (
    <div className="space-y-12 pb-20">
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <TelemetryCard label="Integridad" value="Nominal" icon={ShieldCheck} color="cyan" />
        <TelemetryCard label="Regulación" value="Norma Chilena" icon={MonitorCheck} color="navy" />
        <TelemetryCard label="Fase Operativa" value={projectData.fase.toUpperCase()} icon={Workflow} color="orange" />
        <TelemetryCard label="Sincronización" value="Activa" icon={Database} color="navy" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div className="flex items-center gap-8">
          <Link href="/dashboard/proyectos" className="p-5 border rounded-[1.5rem] transition-all group shadow-sm hover:border-indigo-500" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
            <ChevronLeft size={24} className="group-hover:-translate-x-1 transition-transform group-hover:text-indigo-500" />
          </Link>
          <div className="space-y-2">
            <h1 className="text-4xl font-black uppercase tracking-tighter" style={{ color: "var(--text-primary)" }}>{projectData.nombre}</h1>
            <div className="flex items-center gap-6">
               <StatusBadge status={projectData.fase.toUpperCase()} variant="navy" />
               <div className="w-1.5 h-1.5 rounded-full bg-indigo-500/50" />
               <span className="text-[11px] font-black uppercase tracking-widest leading-none" style={{ color: "var(--text-muted)" }}>
                 {projectData.tipo}{' // '}{projectData.region}{' // '}{projectData.superficie} m²
               </span>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
           <TechnicalGlass className="px-8 py-5 flex items-center gap-5">
              <div className="w-3 h-3 rounded-full bg-indigo-500 animate-pulse" />
              <div className="space-y-1">
                 <p className="text-[10px] font-black uppercase tracking-widest leading-none" style={{ color: "var(--text-primary)" }}>Monitoreo Local</p>
                 <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>ID: {projectData.id}</p>
              </div>
           </TechnicalGlass>
        </div>
      </div>

      <div className="flex p-2 rounded-[2rem] border shadow-sm overflow-x-auto scrollbar-hide" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-4 px-8 py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all relative whitespace-nowrap",
              activeTab === tab.id ? "bg-indigo-500 text-white shadow-xl shadow-indigo-500/20" : "hover:bg-indigo-500/5"
            )}
            style={activeTab !== tab.id ? { color: "var(--text-secondary)" } : {}}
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
                className="relative overflow-hidden rounded-[2rem] p-8"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", boxShadow: "var(--shadow-card)" }}
              >
                <div className="absolute inset-0 opacity-5 pointer-events-none"
                  style={{ background: "linear-gradient(135deg, var(--primary) 0%, transparent 60%)" }} />
                <div className="relative flex flex-col md:flex-row md:items-center gap-6">
                  {/* Avatar / Ícono proyecto */}
                  <div
                    className="w-20 h-20 rounded-2xl flex items-center justify-center flex-shrink-0 text-3xl font-black"
                    style={{ background: "var(--primary-muted)", color: "var(--primary)", border: "1px solid var(--border-default)" }}
                  >
                    {projectData.nombre.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-2xl font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
                      {projectData.nombre}
                    </h2>
                    <div className="flex flex-wrap gap-3 mt-2">
                      <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                        {projectData.tipo}
                      </span>
                      <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                        {projectData.region}
                      </span>
                      <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: "var(--bg-elevated)", color: "var(--text-secondary)" }}>
                        {projectData.superficie} m²
                      </span>
                      <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: "rgba(45,107,228,0.15)", color: "var(--primary)" }}>
                        {projectData.fase.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
                      {projectData.mandante} — {projectData.direccion}
                    </p>
                  </div>
                  {/* Presupuesto destacado */}
                  <div className="text-right flex-shrink-0">
                    <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>Presupuesto</p>
                    <p className="text-2xl font-black" style={{ color: "var(--primary)", fontFamily: "JetBrains Mono, monospace" }}>
                      {new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(projectData.presupuestoRaw)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Progreso por especialidad */}
                <div
                  className="lg:col-span-2 rounded-[2rem] p-6"
                  style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
                >
                  <h3 className="text-xs font-black uppercase tracking-widest mb-5" style={{ color: "var(--text-muted)" }}>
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
                              <esp.icon size={13} style={{ color: activa ? esp.color : "var(--text-muted)" }} />
                              <span className="text-xs font-bold" style={{ color: activa ? "var(--text-primary)" : "var(--text-muted)" }}>
                                {esp.name}
                              </span>
                              {!activa && (
                                <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded" style={{ background: "var(--bg-elevated)", color: "var(--text-muted)" }}>
                                  Inactivo
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-black" style={{ color: esp.color, fontFamily: "JetBrains Mono" }}>
                              {progreso}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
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
                    className="rounded-[2rem] p-5"
                    style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
                  >
                    <h3 className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "var(--text-muted)" }}>
                      Semáforo Normativo
                    </h3>
                    {[
                      { label: "Diseño Eléctrico", estado: "verde", norma: "RIC N°4" },
                      { label: "Instalación Gas",  estado: "amarillo", norma: "DS N°66" },
                      { label: "Agua Potable",     estado: "verde",   norma: "NCh 2485" },
                      { label: "Térmica",          estado: "gris",    norma: "OGUC 4.1.10" },
                    ].map((item) => {
                      const color = item.estado === "verde" ? "#16A34A" : item.estado === "amarillo" ? "#D97706" : item.estado === "rojo" ? "#DC2626" : "var(--text-muted)";
                      const bg = item.estado === "verde" ? "rgba(22,163,74,0.1)" : item.estado === "amarillo" ? "rgba(217,119,6,0.1)" : item.estado === "rojo" ? "rgba(220,38,38,0.1)" : "var(--bg-elevated)";
                      return (
                        <div key={item.label} className="flex items-center gap-3 py-2 border-b last:border-0" style={{ borderColor: "var(--border-subtle)" }}>
                          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: color }} />
                          <div className="flex-1">
                            <p className="text-[10px] font-bold" style={{ color: "var(--text-primary)" }}>{item.label}</p>
                            <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{item.norma}</p>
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
                    className="rounded-[2rem] p-5"
                    style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
                  >
                    <h3 className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "var(--text-muted)" }}>
                      Actividades Recientes
                    </h3>
                    {timeline.length === 0 ? (
                      <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>Sin actividades registradas.</p>
                    ) : (
                      <div className="space-y-3">
                        {timeline.map((ev, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div
                              className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                              style={{ background: ev.color }}
                            />
                            <div>
                              <p className="text-[10px] font-bold" style={{ color: "var(--text-primary)" }}>{ev.texto}</p>
                              <p className="text-[9px]" style={{ color: "var(--text-muted)" }}>{ev.fecha}</p>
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
                <h3 className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "var(--text-muted)" }}>
                  Acceso Rápido
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {ESPECIALIDADES_CONFIG.map((esp) => {
                    const activa = projectData.especialidades.includes(esp.name);
                    const isPlaceholder = esp.path === "#";
                    return (
                      <button
                        key={esp.name}
                        onClick={() => { if (activa && !isPlaceholder) router.push(esp.path); }}
                        className="p-4 rounded-xl border text-left transition-all hover:scale-[1.02] active:scale-[0.98]"
                        style={{
                          background: activa ? "var(--bg-surface)" : "var(--bg-elevated)",
                          borderColor: activa ? esp.color + "44" : "var(--border-subtle)",
                          opacity: activa ? 1 : 0.5,
                          cursor: activa && !isPlaceholder ? "pointer" : "default",
                        }}
                      >
                        <esp.icon size={18} className="mb-2" style={{ color: activa ? esp.color : "var(--text-muted)" }} />
                        <p className="text-[10px] font-black uppercase leading-tight" style={{ color: activa ? "var(--text-primary)" : "var(--text-muted)" }}>
                          {esp.name}
                        </p>
                        {isPlaceholder && (
                          <p className="text-[8px] mt-1" style={{ color: "var(--text-muted)" }}>Próximamente</p>
                        )}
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
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Nombre del Proyecto</label>
                      <input type="text" value={projectData.nombre} onChange={e => saveProject({ ...projectData, nombre: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Mandante / Propietario</label>
                      <input type="text" value={projectData.mandante} onChange={e => saveProject({ ...projectData, mandante: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Dirección / Ubicación</label>
                      <input type="text" value={projectData.direccion} onChange={e => saveProject({ ...projectData, direccion: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Región</label>
                      <select value={projectData.region} onChange={e => saveProject({ ...projectData, region: e.target.value })} className={cn(inputClass, "appearance-none")} style={inputStyle}>
                        {REGIONES_CHILE.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Tipo de Obra</label>
                      <select value={projectData.tipo} onChange={e => saveProject({ ...projectData, tipo: e.target.value })} className={cn(inputClass, "appearance-none")} style={inputStyle}>
                        {TIPOS_OBRA.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Superficie (m²)</label>
                      <input type="number" value={projectData.superficie} onChange={e => saveProject({ ...projectData, superficie: Number(e.target.value) })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Presupuesto (CLP)</label>
                      <input type="number" value={projectData.presupuestoRaw} onChange={e => saveProject({ ...projectData, presupuestoRaw: Number(e.target.value) })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>

                  <div className="mt-8 pt-8 border-t" style={{ borderColor: "var(--border-subtle)" }}>
                    <label className="text-[9px] font-black uppercase tracking-[0.2em] block mb-4" style={{ color: "var(--text-muted)" }}>Especialidades Habilitadas</label>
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
                            className={cn("py-2.5 px-6 rounded-xl border text-[9px] font-black uppercase tracking-[0.1em] transition-all", active ? "bg-indigo-500 text-white border-indigo-500 shadow-md shadow-indigo-500/20" : "")}
                            style={!active ? { background: "var(--bg-elevated)", borderColor: "var(--border-strong)", color: "var(--text-secondary)" } : {}}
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
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Rol de Avalúo</label>
                      <input type="text" value={projectData.rolAvaluo || ""} onChange={e => saveProject({ ...projectData, rolAvaluo: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Comuna</label>
                      <input type="text" value={projectData.comuna || ""} onChange={e => saveProject({ ...projectData, comuna: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Arquitecto</label>
                      <input type="text" value={projectData.arquitecto || ""} onChange={e => saveProject({ ...projectData, arquitecto: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Propietario / Mandante</label>
                      <input type="text" value={projectData.propietario || projectData.mandante || ""} onChange={e => saveProject({ ...projectData, propietario: e.target.value, mandante: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Profesional Responsable</label>
                      <input type="text" value={projectData.profesionalResponsable || ""} onChange={e => saveProject({ ...projectData, profesionalResponsable: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1" style={{ color: "var(--text-muted)" }}>Permiso Edificación</label>
                      <input type="text" value={projectData.permisoEdificacion || ""} onChange={e => saveProject({ ...projectData, permisoEdificacion: e.target.value })} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                </EngineeringCard>
              </div>

              <div className="lg:col-span-4 space-y-10">
                <EngineeringCard title="Hitos de Proyecto" variant="orange">
                  <div className="space-y-4 mt-6">
                    {projectData.hitos.map((hito, idx) => (
                      <div key={hito.id} className="p-5 border rounded-2xl space-y-3" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>{hito.nombre}</span>
                          <input type="checkbox" checked={hito.completado} onChange={e => {
                            const newHitos = [...projectData.hitos];
                            newHitos[idx].completado = e.target.checked;
                            saveProject({ ...projectData, hitos: newHitos });
                          }} className="w-4 h-4 rounded text-indigo-500 border-gray-300 focus:ring-0 cursor-pointer" />
                        </div>
                        <div className="flex items-center gap-3 p-2.5 rounded-xl border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-default)" }}>
                          <Calendar size={14} style={{ color: "var(--text-muted)" }} />
                          <input type="date" value={hito.fecha} onChange={e => {
                            const newHitos = [...projectData.hitos];
                            newHitos[idx].fecha = e.target.value;
                            saveProject({ ...projectData, hitos: newHitos });
                          }} className="bg-transparent text-[10px] font-black uppercase tracking-widest outline-none w-full border-none p-0" style={{ color: "var(--text-secondary)" }} />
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
                { name: "Eléctrico", desc: "Cuadro Cargas (RIC)", icon: Zap, path: `/dashboard/herramientas/electrico`, esp: "Eléctrico" },
                { name: "Sanitario", desc: "Agua Potable (RIDAA)", icon: Droplets, path: `/dashboard/herramientas/sanitario`, esp: "Sanitario" },
                { name: "Gas", desc: "Instalación (DS N°66)", icon: Flame, path: `/dashboard/herramientas/gas`, esp: "Gas" },
                { name: "Térmico", desc: "Envolvente (NCh 853)", icon: Thermometer, path: `/dashboard/herramientas/termico`, esp: "Térmico" },
                { name: "Mecánica Suelos", desc: "Capacidad Portante", icon: Mountain, path: `#`, esp: "Mecánica de Suelo", isPlaceholder: true },
                { name: "Estructural", desc: "Diseño NCh 433", icon: BarChart3, path: `#`, esp: "Estructural", isPlaceholder: true },
              ].map((espMod, idx) => {
                const isLinked = projectData.especialidades.includes(espMod.esp);
                return (
                  <TechnicalGlass key={idx} className="p-8 flex flex-col justify-between h-[220px]">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div className="p-3.5 border rounded-xl" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-primary)" }}>
                          <espMod.icon size={22} />
                        </div>
                        <StatusBadge status={isLinked ? "ACTIVO" : "INACTIVO"} variant={isLinked ? "navy" : "neutral"} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-black uppercase" style={{ color: "var(--text-primary)" }}>{espMod.name}</h4>
                        <p className="text-[9px] font-black uppercase leading-tight" style={{ color: "var(--text-muted)" }}>{espMod.desc}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => !espMod.isPlaceholder && router.push(espMod.path)}
                      className={cn("w-full py-3 border rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3", espMod.isPlaceholder ? "opacity-50 cursor-not-allowed" : "hover:border-indigo-500 hover:text-indigo-500")}
                      style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-secondary)" }}
                    >
                      {espMod.isPlaceholder ? "Próximamente" : "Abrir Herramienta"} <ChevronRight size={14} />
                    </button>
                  </TechnicalGlass>
                );
              })}
            </motion.div>
          )}

          {activeTab === "presupuesto" && (
            <motion.div key="presupuesto" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex justify-center py-20">
              <TechnicalGlass className="p-10 max-w-2xl w-full text-center space-y-8 flex flex-col items-center">
                <div className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: "rgba(16, 185, 129, 0.1)", color: "#10b981" }}>
                  <DollarSign size={40} />
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-black uppercase tracking-tighter" style={{ color: "var(--text-primary)" }}>Motor Financiero NCh 1156</h2>
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>El presupuesto se nutre automáticamente a partir de los datos consolidados (BOM) de las especialidades activas.</p>
                </div>
                <button onClick={() => alert("Módulo en desarrollo")} className="px-10 py-5 bg-emerald-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all flex items-center gap-4 shadow-xl shadow-emerald-500/20">
                  <DollarSign size={16} /> Abrir Presupuesto Maestro
                </button>
              </TechnicalGlass>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
