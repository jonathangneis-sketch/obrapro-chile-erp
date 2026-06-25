"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  BookOpen, 
  GraduationCap, 
  CheckCircle2, 
  ChevronRight, 
  Search,
  BrainCircuit,
  Binary,
  FileText,
  Trophy,
  ArrowLeft,
  PlayCircle,
  FileDown,
  ChevronDown,
  Zap,
  Activity,
  X,
  Target
} from "lucide-react";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard, HUDFrame } from "@/components/kernel/BaseElements";
import CourseTutor from "@/components/kernel/CourseTutor";
import { motion, AnimatePresence } from "framer-motion";
import { MALLA_OBRAPRO, Asignatura, Unidad } from "@/data/mallaObraPro";
import { AcademyEngine, AcademicStats } from "@/lib/engines/academy";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

type ViewState = 'landing' | 'malla' | 'course-detail' | 'quiz' | 'tutor-full';

export default function TerminalAcademica() {
  const router = useRouter();
  const [view, setView] = useState<ViewState>('landing');
  const [selectedAsignatura, setSelectedAsignatura] = useState<Asignatura | null>(null);
  const [selectedUnidad, setSelectedUnidad] = useState<Unidad | null>(null);
  const [progreso, setProgreso] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem("obrapro_academia_progress");
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });
  const [notas, setNotas] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem("obrapro_academia_grades");
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });
  const [expandedSemestre, setExpandedSemestre] = useState<number | null>(1);

  // Professional Stats Audit via AcademyEngine
  const stats = useMemo(() => {
    return AcademyEngine.calculateStats(progreso, notas);
  }, [progreso, notas]);

  const handleCourseClick = (asignatura: Asignatura) => {
    router.push(`/dashboard/estudio/${asignatura.codigo}`);
  };

  return (
    <div className="space-y-10 pb-20">
      
      {/* Header & Telemetry */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          {view !== 'landing' && (
            <button
              onClick={() => {
                if (view === 'quiz') setView('course-detail');
                else if (view === 'course-detail') setView('malla');
                else setView('landing');
              }}
              className="p-3 rounded-xl hover:shadow-md transition-all"
              style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
            >
              <ArrowLeft size={24} className="text-engineering-navy" />
            </button>
          )}
          <div>
            <h1 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">
              {view === 'landing' ? 'Terminal Académica' : view === 'malla' ? 'Control Curricular' : selectedAsignatura?.nombre}
            </h1>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mt-1">
              {view === 'landing' ? 'Sincronización Curricular V6.5' : 'Gestión de Competencias de Ingeniería'}
            </p>
          </div>
        </div>

        {view === 'landing' && (
           <div className="flex gap-4">
              <div className="p-4 rounded-2xl shadow-sm flex items-center gap-4" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
                 <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Target size={18} /></div>
                 <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Promedio PAA</p>
                    <span className="text-[16px] font-black text-engineering-navy">{stats.currentGPA || 'N/A'}</span>
                 </div>
              </div>
              <div className="p-4 rounded-2xl shadow-sm flex items-center gap-4" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}>
                 <div className="p-2 bg-green-50 text-green-600 rounded-lg"><Trophy size={18} /></div>
                 <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Estado</p>
                    <span className="text-[11px] font-black text-engineering-navy uppercase">{stats.academicStanding}</span>
                 </div>
              </div>
           </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {view === 'landing' && (
          <motion.div 
            key="landing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-10"
          >
             {/* Main Telemetry Stats */}
             <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <TelemetryCard label="Avance Carrera" value={`${stats.completionPercentage}%`} icon={Activity} color="navy" />
                <TelemetryCard label="Asignaturas OK" value={`${stats.approvedCourses}`} icon={CheckCircle2} color="navy" />
                <TelemetryCard label="Créditos SCT" value={`${stats.totalCredits}`} icon={Binary} color="navy" />
                <TelemetryCard label="Pendientes" value={`${stats.remainingCourses}`} icon={FileText} color="navy" />
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                   <button 
                     onClick={() => setView('malla')}
                     className="p-10 rounded-[3rem] border border-slate-100 shadow-premium hover:shadow-2xl transition-all group text-left relative overflow-hidden" style={{ background: "var(--bg-surface)" }}
                   >
                     <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mb-8 border border-slate-100 shadow-sm group-hover:scale-110 transition-transform">
                       <GraduationCap size={32} className="text-engineering-navy" />
                     </div>
                     <h3 className="text-xl font-black text-engineering-navy uppercase tracking-tight mb-2">Malla Curricular</h3>
                     <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Explora el itinerario técnico de Construcción Civil en Chile.</p>
                     <ChevronRight className="absolute bottom-10 right-10 text-slate-200 group-hover:text-engineering-red transition-all" />
                   </button>

                   <button 
                      onClick={() => router.push('/dashboard/normativas')}
                      className="p-10 rounded-[3rem] border border-slate-100 shadow-premium hover:shadow-2xl transition-all group text-left relative overflow-hidden" style={{ background: "var(--bg-surface)" }}
                    >
                      <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mb-8 border border-slate-100 shadow-sm group-hover:scale-110 transition-transform">
                        <BookOpen size={32} className="text-engineering-navy" />
                      </div>
                      <h3 className="text-xl font-black text-engineering-navy uppercase tracking-tight mb-2">Biblioteca Digital</h3>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Acceso a manuales, normas y guías de estudio por asignatura.</p>
                      <ChevronRight className="absolute bottom-10 right-10 text-slate-200 group-hover:text-engineering-red transition-all" />
                    </button>
                </div>

                <div className="lg:col-span-4">
                   <EngineeringCard title="IA Tutor Engine" subtitle="Auditoría Académica 24/7" variant="navy" status="ONLINE">
                      <div className="space-y-6 mt-6">
                         <HUDFrame title="Capa de Conocimiento" className="bg-slate-50 p-6 shadow-inner">
                            <div className="flex justify-between items-center mb-3">
                               <span className="text-[10px] font-black text-slate-400 uppercase">Contexto Curricular</span>
                               <span className="text-[12px] font-black text-engineering-navy">ACTIVO</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full overflow-hidden border border-slate-100" style={{ background: "var(--bg-surface)" }}>
                               <div className="h-full bg-engineering-red w-[92%]" />
                            </div>
                         </HUDFrame>
                         <button 
                           onClick={() => setView('tutor-full')}
                           className="w-full py-5 bg-engineering-navy text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.3em] shadow-lg hover:bg-engineering-red transition-all flex items-center justify-center gap-3"
                         >
                            <BrainCircuit size={18} /> Iniciar Tutoría Full
                         </button>
                      </div>
                   </EngineeringCard>
                </div>
             </div>
          </motion.div>
        )}

        {view === 'malla' && (
          <motion.div 
            key="malla"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((semestre) => {
              const asignaturas = MALLA_OBRAPRO.filter(a => a.semestre === semestre);
              const aprobadas = asignaturas.filter(a => progreso[a.codigo]).length;
              const isExpanded = expandedSemestre === semestre;

              return (
                <div key={semestre} className="rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden group" style={{ background: "var(--bg-surface)" }}>
                  <button 
                    onClick={() => setExpandedSemestre(isExpanded ? null : semestre)}
                    className={cn(
                      "w-full px-10 py-8 flex items-center justify-between transition-colors",
                      isExpanded ? "bg-slate-50" : "hover:bg-slate-50"
                    )}
                  >
                    <div className="flex items-center gap-8">
                      <div className="w-16 h-16 rounded-[1.5rem] border border-slate-100 shadow-sm flex items-center justify-center font-black text-2xl text-engineering-navy" style={{ background: "var(--bg-surface)" }}>
                        {semestre}°
                      </div>
                      <div className="text-left">
                        <h3 className="text-lg font-black text-engineering-navy uppercase tracking-tighter">
                          {semestre}do Semestre
                        </h3>
                        <div className="flex items-center gap-4 mt-2">
                          <div className="w-48 h-2 bg-slate-200 rounded-full overflow-hidden shadow-inner">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${(aprobadas / asignaturas.length) * 100}%` }}
                              className="h-full bg-engineering-navy"
                            />
                          </div>
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{aprobadas} / {asignaturas.length} Completado</span>
                        </div>
                      </div>
                    </div>
                    <ChevronDown className={cn("text-slate-300 transition-transform duration-500", isExpanded && "rotate-180")} size={28} />
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div 
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-10 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" style={{ background: "var(--bg-surface)" }}>
                          {asignaturas.map((asignatura) => (
                            <button 
                              key={asignatura.codigo}
                              onClick={() => handleCourseClick(asignatura)}
                              className="p-8 rounded-[2.5rem] bg-slate-50 border border-slate-100 hover:border-engineering-navy/20 transition-all group text-left shadow-sm hover:shadow-xl"
                            >
                              <div className="flex justify-between items-start mb-6">
                                <span className="text-[10px] font-black text-slate-400 px-3 py-1.5 rounded-xl border border-slate-100 uppercase tracking-widest shadow-inner" style={{ background: "var(--bg-surface)" }}>{asignatura.codigo}</span>
                                {progreso[asignatura.codigo] && (
                                   <div className="p-1.5 bg-green-50 text-green-500 rounded-lg border border-green-100">
                                      <CheckCircle2 size={16} />
                                   </div>
                                )}
                              </div>
                              <h4 className="text-[14px] font-black text-engineering-navy uppercase leading-tight mb-3 group-hover:text-engineering-red transition-colors">{asignatura.nombre}</h4>
                              <p className="text-[11px] font-bold text-slate-400 line-clamp-2 uppercase leading-relaxed tracking-tight">{asignatura.descripcion}</p>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </motion.div>
        )}

        {view === 'course-detail' && selectedAsignatura && (
          <motion.div 
            key="course-detail"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            <div className="lg:col-span-2 space-y-8">
              <EngineeringCard title="Unidades de Ingeniería" variant="navy" status="DETERMINÍSTICO">
                <div className="space-y-8">
                  {selectedAsignatura.unidades?.map((unidad) => (
                    <div key={unidad.id} className="p-10 bg-slate-50 rounded-[3rem] border border-slate-100 shadow-inner">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
                        <div>
                           <h4 className="text-lg font-black text-engineering-navy uppercase tracking-tight">Unidad {unidad.id}: {unidad.nombre}</h4>
                           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Syllabus Institucional Oficial</p>
                        </div>
                        <button 
                          onClick={() => router.push(`/dashboard/academia/${selectedAsignatura.codigo}/${unidad.id}`)}
                          className="flex items-center justify-center gap-3 px-8 py-4 border border-slate-100 text-engineering-navy rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest hover:border-engineering-red hover:text-engineering-red transition-all shadow-sm cursor-pointer" style={{ background: "var(--bg-surface)" }}
                        >
                          <PlayCircle size={18} /> {unidad.cuestionario ? "Iniciar Validación" : "Entrar a Cabina"}
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {unidad.documentos.map((doc, idx) => (
                          <div 
                            key={idx} 
                            onClick={() => router.push(`/dashboard/academia/${selectedAsignatura.codigo}/${unidad.id}`)}
                            className="flex items-center justify-between p-6 rounded-2xl border border-slate-100 group cursor-pointer hover:shadow-lg transition-all" style={{ background: "var(--bg-surface)" }}
                          >
                            <div className="flex items-center gap-4">
                              <div className="p-3 bg-slate-50 text-slate-400 rounded-xl group-hover:bg-engineering-navy group-hover:text-white transition-all">
                                <FileText size={20} />
                              </div>
                              <span className="text-[11px] font-black text-engineering-navy uppercase">{doc.nombre}</span>
                            </div>
                            <FileDown size={18} className="text-slate-200 group-hover:text-engineering-navy transition-colors" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </EngineeringCard>
            </div>

            <div className="space-y-8">
              <CourseTutor courseName={selectedAsignatura.nombre} />
              <div className="p-10 bg-gradient-to-br from-engineering-navy to-slate-900 rounded-[3rem] text-white shadow-2xl relative overflow-hidden">
                 <div className="relative z-10 space-y-6">
                    <h4 className="text-xl font-black uppercase tracking-tight leading-none">Status de<br/>Aprobación</h4>
                    <div className="space-y-4">
                       <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          <span>Requisitos</span>
                          <span>100%</span>
                       </div>
                       <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-engineering-red w-full" />
                       </div>
                    </div>
                    <button 
                      onClick={() => {
                        const newProgreso = { ...progreso, [selectedAsignatura.codigo]: !progreso[selectedAsignatura.codigo] };
                        setProgreso(newProgreso);
                        localStorage.setItem("obrapro_academia_progress", JSON.stringify(newProgreso));
                      }}
                      className={cn(
                        "w-full py-5 rounded-2xl font-black text-[11px] uppercase tracking-[0.3em] transition-all shadow-xl",
                        progreso[selectedAsignatura.codigo] 
                          ? "text-engineering-navy"
                          : "bg-engineering-red text-white hover:scale-105"
                      )}
                    >
                       {progreso[selectedAsignatura.codigo] ? 'Aignatura Aprobada' : 'Marcar Aprobada'}
                    </button>
                 </div>
                 <Zap size={140} className="absolute -right-10 -bottom-10 text-white/5 rotate-12" />
              </div>
            </div>
          </motion.div>
        )}

        {view === 'tutor-full' && (
          <motion.div 
            key="tutor-full"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-4xl mx-auto h-[750px]"
          >
            <CourseTutor courseName="Ingeniería General" className="h-full" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
