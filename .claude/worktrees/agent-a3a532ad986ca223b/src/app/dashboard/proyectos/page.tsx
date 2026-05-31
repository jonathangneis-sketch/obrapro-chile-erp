"use client";

import React, { useState, useEffect } from "react";
import { 
  Plus, 
  Search, 
  Grid, 
  List, 
  Filter, 
  Activity, 
  Building2, 
  TrendingUp, 
  ShieldCheck, 
  Cpu, 
  ArrowUpRight, 
  Globe, 
  FileDown,
  Trash2
} from "lucide-react";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard, HUDFrame, DataMetric } from "@/components/kernel/BaseElements";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, doc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface ProjectItem {
  id: string;
  nombre: string;
  region?: string;
  tipo?: string;
  fase?: string;
  status?: string;
  presupuesto?: string;
  progreso?: number;
  bimLevel?: string;
  audit?: string;
  auditStatus?: string;
  actualizacion?: string;
  [key: string]: unknown;
}

const BASE_PROJECTS: ProjectItem[] = [
  { 
    id: "1", 
    nombre: "Edificio Horizonte", 
    region: "Santiago", 
    tipo: "Residencial", 
    progreso: 86.4, 
    status: "Operativo", 
    presupuesto: "$1.200M",
    actualizacion: "Hace 2 horas",
    audit: "QA/QC Pass",
    auditStatus: "green" as const,
    bimLevel: "LOD 350",
    fase: "ejecucion"
  },
  { 
    id: "2", 
    nombre: "Parque Eólico Viento Norte", 
    region: "Antofagasta", 
    tipo: "Energía", 
    progreso: 42.8, 
    status: "Construcción", 
    presupuesto: "$4.500M",
    actualizacion: "Hace 5 horas",
    audit: "RIC N°15 Audit",
    auditStatus: "red" as const,
    bimLevel: "LOD 300",
    fase: "ejecucion"
  },
  { 
    id: "3", 
    nombre: "Hospital Provincial Rancagua", 
    region: "Rancagua", 
    tipo: "Salud", 
    progreso: 12.2, 
    status: "Licitación", 
    presupuesto: "$12.000M",
    actualizacion: "Ayer",
    audit: "Documental Pass",
    auditStatus: "navy" as const,
    bimLevel: "LOD 400",
    fase: "licitacion"
  },
];

export default function ProyectosPage() {
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [projects, setProjects] = useState<ProjectItem[]>(BASE_PROJECTS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProjects = async () => {
      setLoading(true);
      const deletedBase = JSON.parse(localStorage.getItem("deleted_base_projects") || "[]");
      const activeBase = BASE_PROJECTS.filter(p => !deletedBase.includes(p.id));
      let allProjects = [...activeBase];

      try {
        // 1. Fetch from LocalStorage (Mock/Fallback)
        const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]");
        allProjects = [...allProjects, ...savedProjects];

        // 2. Fetch from Firebase (if configured and logged in)
        if (user && !user.uid.startsWith("local_") && user.uid !== "guest123") {
          const q = query(collection(db, "proyectos"), where("userId", "==", user.uid));
          const querySnapshot = await getDocs(q);
          const fbProjects = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as ProjectItem[];
          allProjects = [...allProjects, ...fbProjects];
        }
      } catch (error) {
        console.error("Error fetching projects:", error);
      } finally {
        // Deduplicate and filter
        const uniqueProjects = Array.from(new Map(allProjects.map(p => [p.id, p])).values());
        setProjects(uniqueProjects);
        setLoading(false);
      }
    };

    fetchProjects();
  }, [user]);

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!confirm("¿Está seguro de que desea eliminar este proyecto y todos sus datos asociados de forma permanente?")) {
      return;
    }

    try {
      // 1. Delete from Firebase if logged in
      if (user && !user.uid.startsWith("local_") && user.uid !== "guest123") {
        try {
          await deleteDoc(doc(db, "proyectos", projectId));
        } catch (fbErr) {
          console.error("Error deleting project from Firebase:", fbErr);
        }
      }

      // 2. Delete from LocalStorage (mock_projects)
      const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]");
      const updatedProjects = (savedProjects as ProjectItem[]).filter((p) => p.id !== projectId);
      localStorage.setItem("mock_projects", JSON.stringify(updatedProjects));

      // 3. Remove detailed project data
      localStorage.removeItem(`project_data_${projectId}`);

      // 4. Mark base project as deleted if it's one of the default ones
      const deletedBase = JSON.parse(localStorage.getItem("deleted_base_projects") || "[]");
      if (BASE_PROJECTS.some(p => p.id === projectId) && !deletedBase.includes(projectId)) {
        deletedBase.push(projectId);
        localStorage.setItem("deleted_base_projects", JSON.stringify(deletedBase));
      }

      // 5. Update state
      setProjects(prev => prev.filter(p => p.id !== projectId));
    } catch (err) {
      console.error("Error deleting project:", err);
      alert("Ocurrió un error al intentar eliminar el proyecto.");
    }
  };

  const filteredProjects = projects.filter(p => 
    p.nombre.toLowerCase().includes(search.toLowerCase()) ||
    p.region?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-12 pb-20">
      
      {/* Portfolio Global Technical Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <TelemetryCard label="Activos Totales" value={`${projects.length} Nodos`} icon={Building2} color="navy" />
        <TelemetryCard label="Portafolio de Activos" value="$17.7B" icon={TrendingUp} color="navy" />
        <TelemetryCard label="Progreso Promedio" value="47.2%" icon={Activity} color="navy" />
        <TelemetryCard label="Integridad del Sistema" value="Nominal" icon={ShieldCheck} color="navy" />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-10">
        <div className="space-y-1">
           <h1 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">Portafolio de Infraestructura</h1>
           <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mt-1">Gestión de Activos y Control Operativo</p>
        </div>
        <div className="flex items-center gap-6">
           <div className="flex bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm">
              <button onClick={() => setViewMode('grid')} className={cn("p-3 rounded-xl transition-all", viewMode === 'grid' ? "bg-slate-100 text-engineering-navy shadow-sm" : "text-slate-400 hover:text-slate-600")}>
                 <Grid size={20} />
              </button>
              <button onClick={() => setViewMode('list')} className={cn("p-3 rounded-xl transition-all", viewMode === 'list' ? "bg-slate-100 text-engineering-navy shadow-sm" : "text-slate-400 hover:text-slate-600")}>
                 <List size={20} />
              </button>
           </div>
           <Link href="/dashboard/proyectos/nuevo">
              <button className="flex items-center gap-5 px-10 py-5 bg-engineering-red text-white rounded-[2rem] text-[11px] font-black uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-lg group">
                 Desplegar Activo <Plus size={20} className="group-hover:rotate-90 transition-transform duration-700" />
              </button>
           </Link>
        </div>
      </div>

      {/* Advanced Search & Filtering HUD Terminal */}
      <TechnicalGlass className="p-6 bg-white border-slate-100 shadow-sm relative overflow-hidden">
         <div className="flex flex-col md:flex-row gap-8 items-center">
            <div className="relative flex-1 group w-full">
               <Search className="absolute left-8 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-engineering-red transition-colors z-10" size={24} />
               <input 
                 type="text"
                 placeholder="BUSCAR POR NODO, UBICACIÓN O ESTADO OPERATIVO..."
                 value={search}
                 onChange={(e) => setSearch(e.target.value)}
                 className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-6 pl-20 pr-10 text-[11px] font-black text-engineering-navy focus:border-engineering-red/40 outline-none transition-all uppercase tracking-[0.2em] placeholder:text-slate-300 shadow-inner"
               />
               <div className="absolute right-6 top-1/2 -translate-y-1/2 px-4 py-1.5 bg-white rounded-full border border-slate-100 text-[9px] font-black text-slate-300 uppercase tracking-widest z-10">
                  Consulta Global Habilitada
               </div>
            </div>
            <button className="flex items-center gap-4 px-10 py-6 bg-white border border-slate-100 rounded-2xl text-[11px] font-black text-slate-400 uppercase tracking-widest hover:text-engineering-navy transition-all shadow-sm group">
               <Filter size={20} className="group-hover:rotate-12 transition-transform" /> Matriz Avanzada
            </button>
         </div>
      </TechnicalGlass>

      {/* Infrastructure Asset Nodes */}
      <div className={cn("grid gap-10", viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1')}>
        <AnimatePresence>
          {filteredProjects.map((project, idx) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.1 }}
            >
              <Link href={`/dashboard/proyectos/${project.id}`}>
                <EngineeringCard 
                  title={project.nombre} 
                  subtitle={project.region || "Ubicación Pendiente"} 
                  variant={project.fase === 'ejecucion' ? 'red' : 'navy'}
                  status={(project.status || project.fase || "").toUpperCase()}
                >
                  <div className="space-y-8">
                     <div className="grid grid-cols-2 gap-6">
                        <HUDFrame title="Asignación CapEx">
                           <div className="flex flex-col gap-1 py-1">
                              <p className="text-[18px] font-black text-engineering-navy tracking-tighter">{project.presupuesto || "$0M"}</p>
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Valoración Total</span>
                           </div>
                        </HUDFrame>
                        <HUDFrame title="Madurez BIM">
                           <div className="flex flex-col gap-1 py-1">
                              <p className="text-[16px] font-black text-engineering-red uppercase tracking-tighter">{project.bimLevel || "LOD 0"}</p>
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">LOD Estándar</span>
                           </div>
                        </HUDFrame>
                     </div>

                     <div className="space-y-5 px-2 relative">
                        <div className="flex justify-between items-end mb-2">
                           <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                 <Cpu size={14} className="text-slate-300" />
                                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block">Avance Técnico</span>
                              </div>
                              <span className="text-[11px] font-black text-engineering-navy uppercase tracking-tight">Infra {project.tipo}</span>
                           </div>
                           <div className="text-right">
                              <span className="text-3xl font-black text-engineering-navy tracking-tighter">{project.progreso || 0}%</span>
                              <p className="text-[8px] font-black text-slate-400 uppercase tracking-[0.3em]">Operativo</p>
                           </div>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden shadow-inner p-0.5">
                           <motion.div 
                             initial={{ width: 0 }}
                             animate={{ width: `${project.progreso || 0}%` }}
                             transition={{ duration: 2, ease: "circOut" }}
                             className="h-full bg-engineering-red rounded-full"
                           />
                        </div>
                     </div>

                     <div className="pt-8 border-t border-slate-50 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                           <div className={cn(
                             "w-2.5 h-2.5 rounded-full", 
                             project.auditStatus === 'green' ? 'bg-green-500' : 'bg-engineering-navy'
                           )} />
                           <div className="flex flex-col">
                              <span className="text-[11px] font-black text-engineering-navy uppercase tracking-tight leading-none">{project.audit || "Pendiente"}</span>
                              <span className="text-[8px] font-black text-slate-300 uppercase tracking-[0.2em] mt-1">Protocolo V6.0</span>
                           </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                           <button
                             onClick={(e) => handleDeleteProject(e, project.id)}
                             className="p-3 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-2xl border border-slate-100 hover:border-red-200 transition-all duration-300 shadow-sm cursor-pointer"
                             title="Eliminar Activo"
                           >
                              <Trash2 size={16} />
                           </button>
                           <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-engineering-red transition-all duration-500 shadow-sm">
                              <ArrowUpRight size={20} className="text-slate-300 group-hover:text-engineering-red transition-all transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                           </div>
                        </div>
                     </div>
                  </div>
                </EngineeringCard>
              </Link>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Executive Portfolio Control Center */}
      <TechnicalGlass className="p-16 bg-white border-slate-100 shadow-premium relative overflow-hidden">
         <div className="relative z-20 flex flex-col xl:flex-row gap-16 items-center">
            <div className="space-y-8 flex-1">
               <div className="flex items-center gap-6">
                  <div className="p-5 bg-slate-50 rounded-[2.5rem] border border-slate-100 shadow-sm">
                     <Globe className="text-engineering-navy animate-spin-slow" size={32} />
                  </div>
                  <div>
                     <h3 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">Consolidación de Portafolio</h3>
                     <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.5em] mt-1">Sincronización Operativa Regional Activa</p>
                  </div>
               </div>
               <p className="text-sm text-slate-500 font-bold leading-relaxed uppercase tracking-tight max-w-2xl">
                  Sincronización de activos establecida. El sistema está operando con protocolos de reporte determinísticos. Proyección de cumplimiento Q3: <span className="text-engineering-navy font-black">96.4%</span> sobre hitos críticos.
               </p>
               <div className="flex gap-3">
                  {[1,2,3,4,5,6].map(i => <div key={i} className={cn("h-1.5 rounded-full transition-all duration-1000", i <= 4 ? "w-10 bg-engineering-red" : "w-6 bg-slate-100")} />)}
               </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-16 shrink-0 border-l border-slate-50 pl-16">
               <DataMetric label="Matriz de Riesgo" value="0.04" trend={-18} unit="ALFA" />
               <DataMetric label="Carga del Sistema" value="98.2" trend={1.4} unit="%" />
               <div className="hidden sm:block">
                  <DataMetric label="Cumplimiento" value="100" trend={0} unit="SCORE" />
               </div>
            </div>

            <div className="shrink-0">
               <button className="px-16 py-8 bg-engineering-navy text-white rounded-[3rem] text-[12px] font-black uppercase tracking-[0.4em] hover:bg-engineering-red transition-all flex items-center gap-6 shadow-lg group">
                  Exportar Portafolio <FileDown size={24} className="group-hover:scale-110 transition-transform" />
               </button>
            </div>
         </div>
      </TechnicalGlass>

    </div>
  );
}
