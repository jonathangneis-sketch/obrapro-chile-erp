"use client";

import React, { useMemo } from "react";
import { 
  Activity, 
  ShieldCheck, 
  Zap, 
  FileSearch, 
  TrendingUp, 
  AlertTriangle,
  Cpu,
  Globe,
  Lock,
  Layers,
  Terminal,
  Search,
  ChevronRight,
  Database,
  Radio,
  Microscope,
  Compass,
  MonitorCheck,
  Gavel,
  History,
  FileCheck,
  GraduationCap,
  BrainCircuit,
  Briefcase
} from "lucide-react";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard, HUDFrame, DataMetric } from "@/components/kernel/BaseElements";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const currentDate = new Date().toLocaleDateString('es-CL', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  const shortcuts = [
    { name: "Proyectos", href: "/dashboard/proyectos", icon: Briefcase, color: "text-engineering-red" },
    { name: "Estudio", href: "/dashboard/estudio", icon: GraduationCap, color: "text-engineering-navy" },
    { name: "Normativas", href: "/dashboard/normativas", icon: ShieldCheck, color: "text-engineering-navy" },
    { name: "Cálculos", href: "/dashboard/herramientas", icon: Cpu, color: "text-engineering-navy" },
  ];

  return (
    <div className="space-y-10 pb-20">
      
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <h1 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">Panel de Control</h1>
           <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em] mt-1">{currentDate}</p>
        </div>
        <div className="flex items-center gap-4">
           <div className="bg-white px-6 py-3 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-[10px] font-black text-engineering-navy uppercase tracking-widest">Sistemas Nominales</span>
           </div>
        </div>
      </div>

      {/* Institutional Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <TelemetryCard label="Carga Académica" value="85%" icon={GraduationCap} color="navy" />
        <TelemetryCard label="Uso de IA Tutor" value="12.4h" icon={BrainCircuit} color="navy" />
        <TelemetryCard label="Documentos" value="142" icon={FileSearch} color="navy" />
        <TelemetryCard label="Uptime Nodo" value="99.9%" icon={Globe} color="navy" />
      </div>

      {/* System Status & Guide - Quick Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <EngineeringCard title="Guía de Inicio" subtitle="Uso Rápido de la Terminal" variant="navy">
          <div className="space-y-4 mt-4">
            <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="p-2 bg-white rounded-lg text-engineering-red shadow-sm"><Zap size={16} /></div>
              <p className="text-[10px] font-bold text-slate-600 uppercase leading-tight">1. Crea un Proyecto → 2. Ejecuta Cálculos → 3. Genera PDF</p>
            </div>
            <div className="flex items-start gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="p-2 bg-white rounded-lg text-engineering-navy shadow-sm"><GraduationCap size={16} /></div>
              <p className="text-[10px] font-bold text-slate-600 uppercase leading-tight">Gestiona tu malla en el módulo 'Estudio' para ver tu GPA real.</p>
            </div>
          </div>
        </EngineeringCard>

        <EngineeringCard title="Estado del Desarrollo" subtitle="Auditoría de Módulos V6.5" variant="navy">
          <div className="space-y-3 mt-4">
            <div className="flex justify-between items-center px-4 py-2 bg-green-50 rounded-xl border border-green-100">
              <span className="text-[10px] font-black text-green-700 uppercase">Motores Ingeniería</span>
              <span className="text-[9px] font-black bg-green-700 text-white px-2 py-0.5 rounded-md">COMPLETO</span>
            </div>
            <div className="flex justify-between items-center px-4 py-2 bg-green-50 rounded-xl border border-green-100">
              <span className="text-[10px] font-black text-green-700 uppercase">Gestión Académica</span>
              <span className="text-[9px] font-black bg-green-700 text-white px-2 py-0.5 rounded-md">COMPLETO</span>
            </div>
            <div className="flex justify-between items-center px-4 py-2 bg-blue-50 rounded-xl border border-blue-100">
              <span className="text-[10px] font-black text-blue-700 uppercase">Tutor IA Contextual</span>
              <span className="text-[9px] font-black bg-blue-700 text-white px-2 py-0.5 rounded-md">BETA</span>
            </div>
          </div>
        </EngineeringCard>

        <EngineeringCard title="Pendientes Críticos" subtitle="Hoja de Ruta" variant="red">
          <div className="space-y-3 mt-4">
            <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 uppercase">
              <div className="w-1.5 h-1.5 rounded-full bg-engineering-red" /> 📦 Modo PWA (Instalable)
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 uppercase">
              <div className="w-1.5 h-1.5 rounded-full bg-engineering-red" /> ⚖️ IA Auditor Legal
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold text-slate-500 uppercase">
              <div className="w-1.5 h-1.5 rounded-full bg-engineering-red" /> 🔗 BIM Link 3D
            </div>
          </div>
        </EngineeringCard>
      </div>

      {/* Quick Access Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {shortcuts.map((s) => (
          <Link key={s.name} href={s.href}>
            <button className="w-full bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:border-engineering-red transition-all group text-left flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={cn("p-3 bg-slate-50 rounded-xl group-hover:bg-engineering-red group-hover:text-white transition-colors", s.color)}>
                  <s.icon size={20} />
                </div>
                <span className="text-[11px] font-black text-engineering-navy uppercase tracking-widest">{s.name}</span>
              </div>
              <ChevronRight size={16} className="text-slate-200 group-hover:text-engineering-red transition-colors" />
            </button>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* Main Content Area */}
        <div className="lg:col-span-8 space-y-10">
          <EngineeringCard 
            title="Actividad Reciente y Proyectos" 
            subtitle="Seguimiento de Ingeniería y Auditoría" 
            variant="navy"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
               <div className="space-y-6">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-3">
                     <History size={18} className="text-engineering-red" /> Historial de Cálculos
                  </h4>
                  <div className="space-y-4">
                     {[
                        { name: "Cálculo Térmico Envolvente", status: "Revisado", date: "Hace 2 horas" },
                        { name: "Memoria Eléctrica T-1", status: "Pendiente", date: "Hace 5 horas" },
                        { name: "Instalación Sanitaria QMP", status: "Revisado", date: "Ayer" }
                     ].map((item, i) => (
                        <div key={i} className="flex items-center justify-between p-6 bg-slate-50 rounded-3xl border border-slate-100 group hover:bg-white hover:border-engineering-red/20 transition-all cursor-pointer">
                           <div className="flex items-center gap-4">
                              <div className={cn(
                                "w-2.5 h-2.5 rounded-full", 
                                item.status === 'Revisado' ? 'bg-green-500' : 'bg-yellow-500'
                              )} />
                              <div>
                                 <h4 className="text-sm font-black text-engineering-navy uppercase tracking-tight">{item.name}</h4>
                                 <p className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">{item.date}</p>
                              </div>
                           </div>
                           <ChevronRight size={18} className="text-slate-300 group-hover:text-engineering-red transition-all" />
                        </div>
                     ))}
                  </div>
               </div>

               <div className="space-y-6">
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] flex items-center gap-3">
                     <FileCheck size={18} className="text-engineering-navy" /> Cumplimiento Normativo
                  </h4>
                  <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm space-y-6">
                     <div className="space-y-3">
                        <div className="flex justify-between text-[10px] font-black text-engineering-navy uppercase tracking-widest">
                           <span>RIC N°15 (IRVE)</span>
                           <span className="text-green-600">100%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                           <div className="h-full bg-green-500 w-[100%]" />
                        </div>
                     </div>
                     <div className="space-y-3">
                        <div className="flex justify-between text-[10px] font-black text-engineering-navy uppercase tracking-widest">
                           <span>RIDDA (ANEXO 3)</span>
                           <span className="text-engineering-navy">92%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                           <div className="h-full bg-engineering-navy w-[92%]" />
                        </div>
                     </div>
                     <div className="space-y-3">
                        <div className="flex justify-between text-[10px] font-black text-engineering-navy uppercase tracking-widest">
                           <span>OGUC (CAP. 4)</span>
                           <span className="text-engineering-red">85%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                           <div className="h-full bg-engineering-red w-[85%]" />
                        </div>
                     </div>
                  </div>
               </div>
            </div>
          </EngineeringCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <Link href="/dashboard/estudio" className="block">
                <EngineeringCard title="Tutor de Ingeniería" subtitle="Motor IA Deterministico" variant="navy">
                    <div className="mt-6 p-6 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-engineering-red transition-all">
                      <p className="text-[11px] font-bold text-slate-600 leading-relaxed uppercase">
                          "He analizado tus últimos cálculos técnicos. Hay una inconsistencia en el puente térmico según RT-2023. ¿Quieres revisarlo?"
                      </p>
                      <div className="mt-4 flex items-center gap-3 text-[10px] font-black text-engineering-red uppercase tracking-widest">
                          <span>Abrir Tutor</span>
                          <ChevronRight size={14} />
                      </div>
                    </div>
                </EngineeringCard>
             </Link>

             <Link href="/dashboard/estudio" className="block">
                <EngineeringCard title="Resumen de Progresión" subtitle="Malla Curricular" variant="navy">
                    <div className="mt-6 flex items-center justify-between">
                      <div className="space-y-2">
                          <span className="text-4xl font-black text-engineering-navy tracking-tighter">08</span>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Semestres Completos</p>
                      </div>
                      <div className="w-20 h-20 rounded-full border-4 border-slate-100 flex items-center justify-center relative">
                          <svg className="w-full h-full absolute -rotate-90">
                            <circle cx="40" cy="40" r="36" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-slate-100" />
                            <circle cx="40" cy="40" r="36" stroke="currentColor" strokeWidth="4" fill="transparent" strokeDasharray="226" strokeDashoffset="45" className="text-engineering-red" />
                          </svg>
                          <span className="text-xs font-black text-engineering-navy">80%</span>
                      </div>
                    </div>
                </EngineeringCard>
             </Link>
          </div>
        </div>

        {/* Sidebar Operations */}
        <div className="lg:col-span-4 space-y-10">
           <TechnicalGlass className="p-10 bg-white border-slate-100 shadow-premium">
              <div className="pb-8 border-b border-slate-100">
                 <h3 className="text-xl font-black text-engineering-navy uppercase tracking-tighter">Auditores en Línea</h3>
                 <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Sincronizados con el Diario Oficial</p>
              </div>

              <div className="space-y-6 pt-8">
                 {[
                   { name: "Motor de Cubicaciones", status: "Óptimo", load: "12%" },
                   { name: "Analizador de BRP", status: "Activo", load: "45%" },
                   { name: "Verificador Normativo", status: "Activo", load: "22%" }
                 ].map((mod, i) => (
                   <div key={i} className="space-y-3">
                      <div className="flex justify-between items-center">
                         <span className="text-[11px] font-black text-engineering-navy uppercase tracking-tight">{mod.name}</span>
                         <span className="text-[9px] font-black text-green-600 bg-green-50 px-2 py-0.5 rounded-full">{mod.status}</span>
                      </div>
                      <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                         <div className="h-full bg-engineering-navy w-1/3" />
                      </div>
                   </div>
                 ))}
              </div>

              <button className="w-full mt-10 py-5 bg-engineering-navy text-white rounded-[2rem] font-black text-[11px] uppercase tracking-[0.3em] hover:bg-engineering-red transition-all shadow-lg active:scale-95">
                 Lanzar Diagnóstico Global
              </button>
           </TechnicalGlass>

           <Link href="/dashboard/licitacion" className="block">
              <div className="p-10 bg-gradient-to-br from-engineering-red to-red-700 rounded-[3rem] text-white relative overflow-hidden shadow-2xl group cursor-pointer">
                  <div className="relative z-10">
                    <h4 className="text-lg font-black uppercase tracking-tight mb-2">Alerta de Licitación</h4>
                    <p className="text-xs font-bold text-white/70 uppercase mb-8 leading-relaxed">Se detectó una nueva licitación en Mercado Público compatible con su perfil técnico.</p>
                    <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest">
                        <span>Ver Detalles</span>
                        <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                  <Gavel size={140} className="absolute -right-8 -bottom-8 text-white/5 rotate-12" />
              </div>
           </Link>
        </div>

      </div>
    </div>
  );
}
