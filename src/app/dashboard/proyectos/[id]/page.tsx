"use client";

import { useEffect, useState, startTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  DollarSign,
  Activity,
  Zap,
  HardHat,
  MonitorCheck,
  Database,
  ChevronLeft,
  LayoutGrid,
  ChevronRight,
  Workflow,
  Trash2,
  Calendar,
  AlertTriangle,
  Flame,
  FileText,
  Droplets,
  Thermometer,
  Mountain,
  BarChart3,
  Waves,
  Ruler,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Project, ProjectPhase } from "@/types";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

// Strict Types
interface Hito {
  id: string;
  nombre: string;
  fecha: string;
  completado: boolean;
}

interface FilaCargas {
  id: string;
  circuito: string;
  nombre: string;
  uso: string;
  potenciaW: number;
  cantidad: number;
  fp: number;
  fdPercent: number;
  fasesCount: 1 | 3;
  tableroId: string;
  /** Longitud del tramo de canalización en metros (RIC 10) */
  longitudM: number;
  /** Sección del conductor de cobre en mm² (RIC 04) */
  seccionMm2: number;
}

/** Sección mínima comercial de cobre según corriente de diseño (RIC 04) */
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

interface Tablero {
  id: string;
  nombre: string;
  padreId: string | null;
  alimentadorMm2: number;
  proteccionA: number;
  fases: 1 | 3;
}

interface PartidaAPU {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
}

interface DetailedProjectData {
  id: string;
  nombre: string;
  mandante: string;
  region: string;
  direccion: string;
  tipo: string;
  superficie: number;
  presupuestoRaw: number;
  especialidades: string[];
  fase: ProjectPhase;
  hitos: Hito[];
  cuadroCargas: FilaCargas[];
  tableros: Tablero[];
  partidasAPU: PartidaAPU[];
  gastosGeneralesPct?: number;
  utilidadPct?: number;
  rolAvaluo?: string;
  arquitecto?: string;
  comuna?: string;
  propietario?: string;
  destinoEdificacion?: string;
  superficieM2?: number;
  permisoEdificacion?: string;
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
  useAuth(); // keep auth context active
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("general");
  const [projectData, setProjectData] = useState<DetailedProjectData | null>(null);

  // Load detailed project data on init
  useEffect(() => {
    if (!id) return;
    startTransition(() => {
      setLoading(true);
    });

    startTransition(() => {
      try {
        const dataKey = `project_data_${id}`;
        const savedDetail = localStorage.getItem(dataKey);

      if (savedDetail) {
        setProjectData(JSON.parse(savedDetail) as DetailedProjectData);
      } else {
        // Fallback or read from mock_projects to initialize detail
        const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]") as Project[];
        const baseProject = savedProjects.find(p => p.id === id);

        const initialDetail: DetailedProjectData = {
          id: id,
          nombre: baseProject?.nombre || "Proyecto Horizonte",
          mandante: "Propietario General",
          region: baseProject?.region || "Metropolitana",
          direccion: "Dirección Referencial s/n",
          tipo: baseProject?.tipo || "Residencial",
          superficie: 180,
          presupuestoRaw: baseProject?.presupuesto || 24000000,
          especialidades: baseProject?.especialidades || ["Eléctrico", "Sanitario"],
          fase: (baseProject?.fase as ProjectPhase) || "estudio",
          hitos: [
            { id: "h1", nombre: "Inicio de Obra", fecha: new Date().toISOString().split('T')[0], completado: true },
            { id: "h2", nombre: "Hormigones", fecha: "", completado: false },
            { id: "h3", nombre: "Cubierta", fecha: "", completado: false },
            { id: "h4", nombre: "Entrega", fecha: "", completado: false }
          ],
          cuadroCargas: [
            { id: "c1", circuito: "C1", nombre: "Alumbrado General", uso: "Alumbrado", potenciaW: 1500, cantidad: 1, fp: 1.0, fdPercent: 100, fasesCount: 1, tableroId: "t1", longitudM: 12, seccionMm2: 1.5 },
            { id: "c2", circuito: "C2", nombre: "Enchufes Cocina",   uso: "Fuerza",   potenciaW: 2800, cantidad: 1, fp: 0.93, fdPercent: 80, fasesCount: 1, tableroId: "t2", longitudM: 18, seccionMm2: 2.5 }
          ],
          tableros: [
            { id: "t1", nombre: "TG (Tablero General)", padreId: null, alimentadorMm2: 6.0, proteccionA: 25, fases: 1 },
            { id: "t2", nombre: "TDA-1", padreId: "t1", alimentadorMm2: 4.0, proteccionA: 16, fases: 1 }
          ],
          partidasAPU: [
            { id: "p1", codigo: "1.1", descripcion: "Instalación de faenas", unidad: "Gl", cantidad: 1, precioUnitario: 800000 },
            { id: "p2", codigo: "1.2", descripcion: "Excavación y replanteo", unidad: "m3", cantidad: 15, precioUnitario: 12000 },
            { id: "p3", codigo: "2.1", descripcion: "Hormigón cimientos", unidad: "m3", cantidad: 10, precioUnitario: 98000 }
          ],
          gastosGeneralesPct: 10,
          utilidadPct: 8,
          rolAvaluo: "",
          arquitecto: "",
          comuna: "Santiago",
          propietario: "Propietario General",
          destinoEdificacion: baseProject?.tipo || "Residencial",
          superficieM2: 180,
          permisoEdificacion: "",
          profesionalResponsable: ""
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

  // Save changes to localStorage and update base project state in mock_projects
  const saveProject = (updated: DetailedProjectData) => {
    setProjectData(updated);
    localStorage.setItem(`project_data_${id}`, JSON.stringify(updated));

    // Keep base project in mock_projects updated
    const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]") as Project[];
    const updatedProjects = savedProjects.map(p => {
      if (p.id === id) {
        return {
          ...p,
          nombre: updated.nombre,
          tipo: updated.tipo,
          region: updated.region,
          especialidades: updated.especialidades,
          fase: updated.fase,
          presupuesto: updated.presupuestoRaw
        };
      }
      return p;
    });
    localStorage.setItem("mock_projects", JSON.stringify(updatedProjects));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-48 gap-8">
        <div className="relative">
           <Activity className="text-engineering-navy animate-spin" size={64} />
           <div className="absolute inset-0 border-4 border-engineering-navy/10 rounded-full animate-ping" />
        </div>
        <p className="text-[11px] font-black text-slate-300 uppercase tracking-[0.5em] animate-pulse">Sincronizando Nodo de Activo...</p>
      </div>
    );
  }

  if (!projectData) {
    return (
      <div className="text-center py-48 bg-slate-50 border-2 border-dashed border-slate-100 rounded-[3.5rem] shadow-sm">
        <AlertTriangle size={64} className="mx-auto text-engineering-red mb-8 opacity-50" />
        <h2 className="text-3xl font-black text-engineering-navy tracking-tighter uppercase">Nodo de Proyecto Offline</h2>
        <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-4">No se pudo localizar la identidad del activo en el registro local</p>
        <Link href="/dashboard/proyectos" className="mt-12 inline-flex items-center gap-4 px-10 py-5 bg-engineering-navy text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-engineering-red transition-all shadow-xl">
          <ChevronLeft size={18} /> Volver al Portafolio
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: "general", label: "Datos Generales", icon: LayoutGrid },
    { id: "especialidades", label: "Especialidades", icon: Workflow },
    { id: "presupuesto", label: "Presupuesto Maestro NCh1156 💰", icon: DollarSign }
  ];

  return (
    <div className="space-y-12 pb-20">
      
      {/* Telemetry Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <TelemetryCard label="Integridad Proyecto" value="Nominal" icon={ShieldCheck} color="navy" />
        <TelemetryCard label="Nivel Cumplimiento" value="RIC V2021" icon={MonitorCheck} color="navy" />
        <TelemetryCard label="Fase Operativa" value={projectData.fase.toUpperCase()} icon={Workflow} color="red" />
        <TelemetryCard label="Sincronización" value="Local Activa" icon={Database} color="navy" />
      </div>

      {/* Header HUD */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div className="flex items-center gap-8">
          <Link href="/dashboard/proyectos" className="p-5 bg-white border border-slate-100 rounded-[1.5rem] text-slate-300 hover:text-engineering-navy hover:border-engineering-navy/20 transition-all group shadow-sm">
            <ChevronLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
          </Link>
          <div className="space-y-2">
            <h1 className="text-4xl font-black text-engineering-navy uppercase tracking-tighter">{projectData.nombre}</h1>
            <div className="flex items-center gap-6">
               <StatusBadge status={projectData.fase.toUpperCase()} variant="navy" />
               <div className="w-1.5 h-1.5 rounded-full bg-slate-200" />
               <span className="text-[11px] font-black text-slate-300 uppercase tracking-widest leading-none">
                 {projectData.tipo}{' // '}{projectData.region}{' // '}{projectData.superficie} m²
               </span>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
           <TechnicalGlass className="px-8 py-5 border-slate-100 bg-white flex items-center gap-5 shadow-sm">
              <div className="w-3 h-3 rounded-full bg-engineering-red animate-pulse" />
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-engineering-navy uppercase tracking-widest leading-none">Monitoreo Local</p>
                 <p className="text-[9px] font-bold text-slate-300 uppercase tracking-widest">ID: {projectData.id}</p>
              </div>
           </TechnicalGlass>
        </div>
      </div>

      {/* Tabs Menu */}
      <div className="flex p-2 bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-x-auto scrollbar-hide">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-4 px-8 py-5 rounded-[1.5rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all relative whitespace-nowrap",
              activeTab === tab.id ? "bg-engineering-navy text-white shadow-xl" : "text-slate-300 hover:text-engineering-navy"
            )}
          >
            <tab.icon size={18} className={cn(activeTab === tab.id ? "text-white" : "text-slate-200")} />
            {tab.label}
            {activeTab === tab.id && (
              <motion.div layoutId="tabMarker" className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-1 bg-engineering-red rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Tabs Container */}
      <div className="min-h-[500px]">
        <AnimatePresence mode="wait">
          {activeTab === "general" && (
            <motion.div 
              key="general"
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -15 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-10"
            >
              <div className="lg:col-span-8 space-y-10">
                <EngineeringCard title="Datos Técnicos del Activo" subtitle="Modificación de Parámetros Clave" variant="navy">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Nombre del Proyecto</label>
                      <input 
                        type="text"
                        value={projectData.nombre}
                        onChange={e => saveProject({ ...projectData, nombre: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Mandante / Propietario</label>
                      <input 
                        type="text"
                        value={projectData.mandante}
                        onChange={e => saveProject({ ...projectData, mandante: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Dirección / Ubicación</label>
                      <input 
                        type="text"
                        value={projectData.direccion}
                        onChange={e => saveProject({ ...projectData, direccion: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Región</label>
                      <select 
                        value={projectData.region}
                        onChange={e => saveProject({ ...projectData, region: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all appearance-none"
                      >
                        {REGIONES_CHILE.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Tipo de Obra</label>
                      <select 
                        value={projectData.tipo}
                        onChange={e => saveProject({ ...projectData, tipo: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all appearance-none"
                      >
                        {TIPOS_OBRA.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Superficie (mÂ²)</label>
                      <input 
                        type="number"
                        value={projectData.superficie}
                        onChange={e => saveProject({ ...projectData, superficie: Number(e.target.value) })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Presupuesto (CLP)</label>
                      <input 
                        type="number"
                        value={projectData.presupuestoRaw}
                        onChange={e => saveProject({ ...projectData, presupuestoRaw: Number(e.target.value) })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                  </div>

                  <div className="mt-8 pt-8 border-t border-slate-100">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] block mb-4">Especialidades Habilitadas</label>
                    <div className="flex flex-wrap gap-3">
                      {ESPECIALIDADES.map(esp => {
                        const active = projectData.especialidades.includes(esp);
                        return (
                          <button
                            key={esp}
                            type="button"
                            onClick={() => {
                              const nextEsp = active 
                                ? projectData.especialidades.filter(e => e !== esp) 
                                : [...projectData.especialidades, esp];
                              saveProject({ ...projectData, especialidades: nextEsp });
                            }}
                            className={cn(
                              "py-2.5 px-6 rounded-xl border text-[9px] font-black uppercase tracking-[0.1em] transition-all",
                              active 
                                ? "bg-engineering-red text-white border-engineering-red shadow-md"
                                : "bg-white border-slate-100 text-slate-300 hover:text-engineering-navy"
                            )}
                          >
                            {esp}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </EngineeringCard>

                <EngineeringCard title="Información DOM / Legal" subtitle="Expediente Municipal y Firma" variant="navy">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Rol de Avalúo</label>
                      <input 
                        type="text"
                        value={projectData.rolAvaluo || ""}
                        onChange={e => saveProject({ ...projectData, rolAvaluo: e.target.value })}
                        placeholder="Ej: 1234-5"
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Comuna</label>
                      <input 
                        type="text"
                        value={projectData.comuna || ""}
                        onChange={e => saveProject({ ...projectData, comuna: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Arquitecto</label>
                      <input 
                        type="text"
                        value={projectData.arquitecto || ""}
                        onChange={e => saveProject({ ...projectData, arquitecto: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Propietario / Mandante</label>
                      <input 
                        type="text"
                        value={projectData.propietario || projectData.mandante || ""}
                        onChange={e => saveProject({ ...projectData, propietario: e.target.value, mandante: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Profesional Responsable (SEC/RIDAA)</label>
                      <input 
                        type="text"
                        value={projectData.profesionalResponsable || ""}
                        onChange={e => saveProject({ ...projectData, profesionalResponsable: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Permiso Edificación</label>
                      <input 
                        type="text"
                        value={projectData.permisoEdificacion || ""}
                        onChange={e => saveProject({ ...projectData, permisoEdificacion: e.target.value })}
                        placeholder="Ej: N° 123 / 2024"
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Destino Edificación</label>
                      <input 
                        type="text"
                        value={projectData.destinoEdificacion || ""}
                        onChange={e => saveProject({ ...projectData, destinoEdificacion: e.target.value })}
                        placeholder="Destino"
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Superficie (m²)</label>
                      <input 
                        type="number"
                        value={projectData.superficieM2 || 0}
                        onChange={e => saveProject({ ...projectData, superficieM2: Number(e.target.value) })}
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold text-engineering-navy outline-none focus:border-engineering-red transition-all"
                      />
                    </div>
                  </div>
                </EngineeringCard>
              </div>

              {/* Milestones Panel */}
              <div className="lg:col-span-4 space-y-10">
                <EngineeringCard title="Cronograma de Hitos" variant="red">
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight mb-6">
                    Seguimiento técnico de hitos de obra.
                  </p>
                  <div className="space-y-6">
                    {projectData.hitos.map((hito, idx) => (
                      <div key={hito.id} className="p-5 bg-slate-50 border border-slate-100 rounded-2xl space-y-3 relative group">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-engineering-navy uppercase tracking-wide">{hito.nombre}</span>
                          <input 
                            type="checkbox"
                            checked={hito.completado}
                            onChange={e => {
                              const newHitos = [...projectData.hitos];
                              newHitos[idx].completado = e.target.checked;
                              saveProject({ ...projectData, hitos: newHitos });
                            }}
                            className="w-4 h-4 rounded text-engineering-navy border-slate-200 focus:ring-0 cursor-pointer"
                          />
                        </div>
                        <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-100">
                          <Calendar size={14} className="text-slate-300" />
                          <input 
                            type="date"
                            value={hito.fecha}
                            onChange={e => {
                              const newHitos = [...projectData.hitos];
                              newHitos[idx].fecha = e.target.value;
                              saveProject({ ...projectData, hitos: newHitos });
                            }}
                            className="bg-transparent text-[10px] font-black text-slate-500 uppercase tracking-widest outline-none w-full border-none p-0 focus:ring-0"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </EngineeringCard>
              </div>
            </motion.div>
          )}




          {/* Especialidades Tab */}
          {activeTab === "especialidades" && (
            <motion.div 
              key="especialidades"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
            >
              {[
                { name: "Eléctrico — RIC N°4", desc: "Cuadro de Cargas y verificación de conductores", icon: Zap, path: `/dashboard/proyectos/${id}/especialidades/electrico`, esp: "Eléctrico" },
                { name: "Sanitario — NCh 2485", desc: "Agua potable interior, Hunter, diámetros", icon: Droplets, path: `/dashboard/proyectos/${id}/especialidades/sanitario`, esp: "Sanitario" },
                { name: "Gas — DS N°66", desc: "Caudales, aparatos y dimensionamiento red", icon: Flame, path: `/dashboard/proyectos/${id}/especialidades/gas`, esp: "Gas" },
                { name: "Térmico — OGUC", desc: "Transmitancia U, zonas climáticas, NCh 853", icon: Thermometer, path: `/dashboard/proyectos/${id}/especialidades/termico`, esp: "Térmico" },
                { name: "Mecánica de Suelos", desc: "Capacidad de carga, Atterberg, Proctor", icon: Mountain, path: `/dashboard/proyectos/${id}/especialidades/mecanica-suelos`, esp: "Mecánica de Suelos" },
                { name: "Estructural", desc: "Análisis sísmico NCh 433 · Diseño HA NCh 430", icon: BarChart3, path: `/dashboard/proyectos/${id}/especialidades/estructural`, esp: "Estructural" },
                { name: "Agua y Alcantarillado", desc: "Colectores, Manning, caudal de diseño", icon: Waves, path: `/dashboard/proyectos/${id}/especialidades/agua-alcantarillado`, esp: "Agua/Alc." },
                { name: "Cubicación y APU", desc: "Itemizado de obras y análisis de precios", icon: Ruler, path: `/dashboard/proyectos/${id}/especialidades/cubicacion`, esp: "Cubicación" },
                { name: "Módulo Sanitario", desc: "Cálculo hidráulico QMP / UEH (RIDAA / NCh 1200)", icon: Droplets, path: `/dashboard/proyectos/${id}/especialidades/sanitario`, esp: "Sanitario" },
                { name: "Memoria Sanitaria", desc: "Especificaciones Técnicas RIDAA con vista previa PDF", icon: FileText, path: `/dashboard/proyectos/${id}/especialidades/sanitario/memoria`, esp: "Sanitario" },
                { name: "Módulo Gas", desc: "Pérdida de carga GLP/GN — Fórmula Renouard (DS 66)", icon: Flame, path: `/dashboard/proyectos/${id}/especialidades/gas`, esp: "Gas" },
                { name: "Memoria de Gas", desc: "Especificaciones Técnicas DS 66 con vista previa PDF", icon: FileText, path: `/dashboard/proyectos/${id}/especialidades/gas/memoria`, esp: "Gas" },
                { name: "Módulo Térmico", desc: "Transmitancia U / Envolvente (NCh 853 / OGUC 4.1.10)", icon: HardHat, path: `/dashboard/proyectos/${id}/especialidades/termico`, esp: "Térmico" },
                { name: "Memoria Térmica", desc: "Especificaciones Térmicas NCh 853 / MINVU con vista previa", icon: FileText, path: `/dashboard/proyectos/${id}/especialidades/termico/memoria`, esp: "Térmico" },
                { name: "Módulo Estructural", desc: "Análisis sísmico y dimensionamiento (NCh 433)", icon: Workflow, path: `/dashboard/proyectos/${id}/especialidades/estructural`, esp: "Estructural", isPlaceholder: true },
                { name: "Mecánica de Suelos", desc: "Estudio geotécnico y estratigrafía (NCh 1508)", icon: Database, path: `/dashboard/proyectos/${id}/especialidades/mecanica-suelos`, esp: "Mecánica de Suelo", isPlaceholder: true }
              ].map((espMod, idx) => {
                const isLinked = "esp" in espMod && espMod.esp
                  ? projectData.especialidades.includes(espMod.esp)
                  : false;
                return (
                  <TechnicalGlass key={idx} className="p-8 bg-white border-slate-100 flex flex-col justify-between h-[220px]">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl text-engineering-navy">
                          <espMod.icon size={22} />
                        </div>
                        <StatusBadge status={isLinked ? "ACTIVO" : "NO VINCULADO"} variant={isLinked ? "navy" : "neutral"} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-black text-engineering-navy uppercase">{espMod.name}</h4>
                        <p className="text-[9px] font-black text-slate-300 uppercase leading-tight">{espMod.desc}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => !espMod.isPlaceholder && router.push(espMod.path)}
                      className={cn(
                        "w-full py-3 border rounded-xl text-[9px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3",
                        espMod.isPlaceholder 
                          ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-50"
                          : "bg-slate-50 border-slate-100 text-slate-400 hover:bg-engineering-navy hover:text-white"
                      )}
                    >
                      {espMod.isPlaceholder ? "Próximamente" : "Ir a Herramienta"} <ChevronRight size={14} />
                    </button>
                  </TechnicalGlass>
                );
              })}
            </motion.div>
          )}

          {/* Presupuesto APU Redirect */}
          {activeTab === "presupuesto" && (
            <motion.div 
              key="presupuesto"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="flex justify-center py-20"
            >
              <TechnicalGlass className="p-10 max-w-2xl w-full text-center space-y-8 bg-white border-slate-100 flex flex-col items-center">
                <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center">
                  <DollarSign size={40} />
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-engineering-navy uppercase tracking-tighter">Motor Financiero NCh 1156</h2>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">El presupuesto se nutre automáticamente a partir de los datos consolidados (BOM) de las especialidades activas.</p>
                </div>
                <button
                  onClick={() => router.push(`/dashboard/proyectos/${id}/presupuesto`)}
                  className="px-10 py-5 bg-emerald-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all flex items-center gap-4 shadow-xl shadow-emerald-500/20"
                >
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

// Sub-component for individual board nodes in Tab 3 (Centros Eléctricos)
interface TableroNodeProps {
  tablero: Tablero;
  allTableros: Tablero[];
  circuits: FilaCargas[];
  depth: number;
  onDelete: (id: string) => void;
}

function TableroNode({ tablero, allTableros, circuits, depth, onDelete }: TableroNodeProps) {
  const childTableros = allTableros.filter(t => t.padreId === tablero.id);
  const associatedCircuits = circuits.filter(c => c.tableroId === tablero.id);

  // Computations for this board (inherited loads from circuits and children)
  const calculateBoardLoads = (currTab: Tablero): { inst: number; dem: number } => {
    let inst = 0;
    let dem = 0;

    // Circuits directly on this board
    circuits.filter(c => c.tableroId === currTab.id).forEach(c => {
      const pInst = (c.potenciaW * c.cantidad) / (c.fp || 1);
      inst += pInst;
      dem += pInst * (c.fdPercent / 100);
    });

    // Sub-boards loads
    allTableros.filter(t => t.padreId === currTab.id).forEach(subTab => {
      const subLoads = calculateBoardLoads(subTab);
      inst += subLoads.inst;
      dem += subLoads.dem;
    });

    return { inst, dem };
  };

  const loads = calculateBoardLoads(tablero);
  const volt = tablero.fases === 3 ? 380 * Math.sqrt(3) : 220;
  const corriente = loads.dem / volt;
  const calibreSugerido = getCalibreSEC(corriente);

  return (
    <div className="space-y-4" style={{ paddingLeft: `${depth * 24}px` }}>
      
      <div className="p-6 bg-white border border-slate-100 rounded-3xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-sm hover:border-engineering-red/30 transition-all relative">
        <div className="flex items-center gap-4">
          <div className="w-1 h-12 bg-engineering-red rounded-full" />
          <div className="space-y-1">
            <h4 className="text-sm font-black text-engineering-navy uppercase tracking-tight flex items-center gap-3">
              {tablero.nombre} 
              <span className="text-[8px] font-black text-slate-300 px-2 py-0.5 border border-slate-100 rounded-full">
                {tablero.fases === 1 ? "MONOFÁSICO 220V" : "TRIFÁSICO 380V"}
              </span>
            </h4>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">
              Alimentador: {tablero.alimentadorMm2} mm² // ITM: {tablero.proteccionA} A
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 md:gap-10">
          <div className="text-right">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block leading-none">Demanda Calculada</span>
            <span className="text-xs font-black text-engineering-navy font-mono">{Math.round(loads.dem)} VA</span>
          </div>
          <div className="text-right border-l border-slate-100 pl-6 md:pl-10">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block leading-none">Carga Corriente</span>
            <span className="text-xs font-black text-engineering-red font-mono">{corriente.toFixed(2)} A</span>
          </div>
          <div className="text-right border-l border-slate-100 pl-6 md:pl-10">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block leading-none">Calibre Normativo</span>
            <span className="text-xs font-black text-slate-500 uppercase">{calibreSugerido.label}</span>
          </div>
          <button
            type="button"
            onClick={() => onDelete(tablero.id)}
            className="text-slate-300 hover:text-engineering-red transition-colors p-2"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Render circuits inside this board */}
      {associatedCircuits.length > 0 && (
        <div className="pl-6 space-y-2 border-l border-dashed border-slate-200">
          <div className="text-[8px] font-black text-slate-300 uppercase tracking-widest mb-1 pl-4">Circuitos Conectados:</div>
          {associatedCircuits.map(c => {
            const rowVolt = c.fasesCount === 3 ? 380 * Math.sqrt(3) : 220;
            const cCur = ((c.potenciaW * c.cantidad) / (c.fp || 1) * (c.fdPercent / 100)) / rowVolt;
            return (
              <div key={c.id} className="p-3 px-5 bg-slate-50/60 border border-slate-100 rounded-xl flex justify-between items-center text-[9px] font-black text-slate-500 uppercase tracking-wide max-w-lg">
                <span>{c.circuito} - {c.nombre} ({c.uso})</span>
                <span className="text-engineering-red font-mono">{cCur.toFixed(2)} A</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Render child boards recursively */}
      {childTableros.length > 0 && (
        <div className="space-y-4 border-l border-dashed border-slate-200 pt-2">
          {childTableros.map(subTablero => (
            <TableroNode 
              key={subTablero.id}
              tablero={subTablero} 
              allTableros={allTableros} 
              circuits={circuits} 
              depth={depth + 1}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
