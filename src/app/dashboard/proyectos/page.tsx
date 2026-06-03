"use client";

import React, { useState, useEffect } from "react";
import { 
  Plus, Search, Grid, List, Filter, Activity, 
  Building2, TrendingUp, ShieldCheck, Cpu, 
  ArrowUpRight, Globe, FileDown, Trash2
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
  { id: "1", nombre: "Edificio Horizonte", region: "Santiago", tipo: "Residencial", progreso: 86.4, status: "Operativo", presupuesto: "$1.200M", actualizacion: "Hace 2 horas", audit: "QA/QC Pass", auditStatus: "green", bimLevel: "LOD 350", fase: "ejecucion" },
  { id: "2", nombre: "Parque Eólico Viento Norte", region: "Antofagasta", tipo: "Energía", progreso: 42.8, status: "Construcción", presupuesto: "$4.500M", actualizacion: "Hace 5 horas", audit: "RIC N°15 Audit", auditStatus: "red", bimLevel: "LOD 300", fase: "ejecucion" },
  { id: "3", nombre: "Hospital Provincial Rancagua", region: "Rancagua", tipo: "Salud", progreso: 12.2, status: "Licitación", presupuesto: "$12.000M", actualizacion: "Ayer", audit: "Documental Pass", auditStatus: "navy", bimLevel: "LOD 400", fase: "licitacion" },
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
        const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]");
        allProjects = [...allProjects, ...savedProjects];
        if (user && !user.uid.startsWith("local_") && user.uid !== "guest123") {
          const q = query(collection(db, "proyectos"), where("userId", "==", user.uid));
          const querySnapshot = await getDocs(q);
          const fbProjects = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as ProjectItem[];
          allProjects = [...allProjects, ...fbProjects];
        }
      } catch (error) {
        console.error("Error fetching projects:", error);
      } finally {
        const uniqueProjects = Array.from(new Map(allProjects.map(p => [p.id, p])).values());
        setProjects(uniqueProjects);
        setLoading(false);
      }
    };
    fetchProjects();
  }, [user]);

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string) => {
    e.preventDefault(); e.stopPropagation();
    if (!confirm("¿Está seguro de que desea eliminar este proyecto de forma permanente?")) return;
    try {
      if (user && !user.uid.startsWith("local_") && user.uid !== "guest123") {
        try { await deleteDoc(doc(db, "proyectos", projectId)); } catch (fbErr) { console.error(fbErr); }
      }
      const savedProjects = JSON.parse(localStorage.getItem("mock_projects") || "[]");
      localStorage.setItem("mock_projects", JSON.stringify((savedProjects as ProjectItem[]).filter(p => p.id !== projectId)));
      localStorage.removeItem(`project_data_${projectId}`);
      const deletedBase = JSON.parse(localStorage.getItem("deleted_base_projects") || "[]");
      if (BASE_PROJECTS.some(p => p.id === projectId) && !deletedBase.includes(projectId)) {
        deletedBase.push(projectId);
        localStorage.setItem("deleted_base_projects", JSON.stringify(deletedBase));
      }
      setProjects(prev => prev.filter(p => p.id !== projectId));
    } catch (err) {
      alert("Error al eliminar el proyecto.");
    }
  };

  const filteredProjects = projects.filter(p => 
    p.nombre.toLowerCase().includes(search.toLowerCase()) || p.region?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-10 pb-20">
      
      {/* ── HEADER CON GRADIENTE Y TELEMETRÍA ─────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/10 via-transparent to-blue-500/5 p-8">
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-40 bottom-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
        
        <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-10">
          <div className="space-y-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center shadow-lg shadow-indigo-500/10">
                <Globe size={24} className="text-indigo-400" />
              </div>
              <div>
                <span className="text-[10px] font-black text-indigo-500/70 uppercase tracking-[0.3em]">Gestión de Activos</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                  <span className="text-[10px] text-indigo-400/80 font-bold uppercase tracking-wider">Portafolio Activo</span>
                </div>
              </div>
            </div>
            <h1 className="text-4xl font-black tracking-tighter" style={{ color: "var(--text-primary)" }}>Portafolio de Infraestructura</h1>
            <p className="text-sm font-semibold max-w-xl leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Control operativo y sincronización en tiempo real de nodos de activos y proyectos integrados.
            </p>
          </div>
          
          <div className="flex items-center gap-4 shrink-0">
            <Link href="/dashboard/proyectos/nuevo">
              <button className="flex items-center gap-3 px-8 py-4 rounded-2xl text-sm font-black uppercase tracking-widest transition-all hover:scale-[1.02] shadow-xl shadow-indigo-500/20 bg-gradient-to-r from-indigo-500 to-blue-500 text-white">
                <Plus size={18} /> Desplegar Activo
              </button>
            </Link>
          </div>
        </div>

        <div className="relative mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
           <TelemetryCard label="Activos Totales" value={`${projects.length} Nodos`} icon={Building2} color="navy" />
           <TelemetryCard label="Portafolio" value="$17.7B" icon={TrendingUp} color="navy" />
           <TelemetryCard label="Progreso Global" value="47.2%" icon={Activity} color="navy" />
           <TelemetryCard label="Integridad" value="Nominal" icon={ShieldCheck} color="cyan" />
        </div>
      </div>

      {/* ── BARRA DE BÚSQUEDA FLOTANTE ──────────────────────────────── */}
      <TechnicalGlass className="p-4 flex flex-col md:flex-row gap-4 items-center">
         <div className="relative flex-1 w-full flex items-center">
            <Search className="absolute left-6 text-indigo-400" size={20} />
            <input 
              type="text"
              placeholder="Buscar por nodo, ubicación o estado..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent border-none py-3 pl-16 pr-6 text-sm font-bold outline-none transition-all placeholder:text-muted-foreground"
              style={{ color: "var(--text-primary)" }}
            />
         </div>
         <div className="flex gap-2 shrink-0 border-l pl-4" style={{ borderColor: "var(--border-subtle)" }}>
            <button onClick={() => setViewMode('grid')} className={cn("p-3 rounded-xl transition-all", viewMode === 'grid' ? "bg-indigo-500/10 text-indigo-500" : "text-muted-foreground hover:bg-black/5")} style={{ color: viewMode === 'grid' ? undefined : "var(--text-muted)" }}>
               <Grid size={18} />
            </button>
            <button onClick={() => setViewMode('list')} className={cn("p-3 rounded-xl transition-all", viewMode === 'list' ? "bg-indigo-500/10 text-indigo-500" : "text-muted-foreground hover:bg-black/5")} style={{ color: viewMode === 'list' ? undefined : "var(--text-muted)" }}>
               <List size={18} />
            </button>
         </div>
      </TechnicalGlass>

      {/* ── LISTADO DE PROYECTOS ─────────────────────────────────────── */}
      <div className={cn("grid gap-6", viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
        <AnimatePresence>
          {filteredProjects.map((project, idx) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05, duration: 0.3 }}
            >
              <Link href={`/dashboard/proyectos/${project.id}`}>
                <EngineeringCard 
                  title={project.nombre} 
                  subtitle={project.region || "Ubicación Pendiente"} 
                  variant={project.fase === 'ejecucion' ? 'red' : 'navy'}
                  status={(project.status || project.fase || "Estudio").toUpperCase()}
                >
                  <div className="space-y-6">
                     <div className="grid grid-cols-2 gap-4">
                        <HUDFrame title="Presupuesto">
                           <p className="text-xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>{project.presupuesto || "$0M"}</p>
                           <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Asignación CAPEX</span>
                        </HUDFrame>
                        <HUDFrame title="Madurez BIM">
                           <p className="text-lg font-black tracking-tight text-indigo-500">{project.bimLevel || "LOD 0"}</p>
                           <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Nivel Estándar</span>
                        </HUDFrame>
                     </div>

                     <div className="space-y-3 px-1">
                        <div className="flex justify-between items-end mb-1">
                           <div className="space-y-1">
                              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>Progreso Físico</span>
                              <span className="text-xs font-bold uppercase block" style={{ color: "var(--text-secondary)" }}>Tipo {project.tipo}</span>
                           </div>
                           <div className="text-right">
                              <span className="text-2xl font-black tracking-tighter" style={{ color: "var(--text-primary)" }}>{project.progreso || 0}%</span>
                           </div>
                        </div>
                        <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-elevated)" }}>
                           <motion.div 
                             initial={{ width: 0 }} animate={{ width: `${project.progreso || 0}%` }} transition={{ duration: 1.5, ease: "circOut" }}
                             className="h-full rounded-full"
                             style={{ background: project.fase === "ejecucion" ? "linear-gradient(to right, #ef4444, #dc2626)" : "linear-gradient(to right, #3b82f6, #2563eb)" }}
                           />
                        </div>
                     </div>

                     <div className="pt-6 mt-4 border-t flex items-center justify-between" style={{ borderColor: "var(--border-subtle)" }}>
                        <div className="flex items-center gap-3">
                           <div className={cn("w-2 h-2 rounded-full", project.auditStatus === 'green' ? 'bg-emerald-500' : 'bg-blue-500')} />
                           <div className="flex flex-col">
                              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-primary)" }}>{project.audit || "Pendiente"}</span>
                           </div>
                        </div>
                        <div className="flex items-center gap-2">
                           <button onClick={(e) => handleDeleteProject(e, project.id)}
                             className="p-2.5 rounded-xl border transition-all hover:bg-red-500/10 hover:border-red-500/30 hover:text-red-500"
                             style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)", color: "var(--text-muted)" }}
                             title="Eliminar Activo"
                           >
                              <Trash2 size={14} />
                           </button>
                           <div className="p-2.5 rounded-xl border group hover:border-indigo-500 transition-all" style={{ background: "var(--bg-elevated)", borderColor: "var(--border-default)" }}>
                              <ArrowUpRight size={16} className="transition-all transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-500" style={{ color: "var(--text-muted)" }} />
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
    </div>
  );
}
