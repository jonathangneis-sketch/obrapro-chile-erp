"use client";

import { useState, useMemo } from "react";
import { 
  Search, 
  Book, 
  Download, 
  Filter, 
  FileText, 
  Zap,
  Droplets,
  HardHat,
  Gavel,
  ShieldCheck,
  Plus,
  CheckCircle2,
  Lock,
  Cpu,
  FileSearch,
  Activity,
  Send,
  Terminal,
  ExternalLink,
  BookOpen,
  Scale,
  Library,
  Database,
  History,
  FileBadge,
  Binary,
  Globe,
  MonitorCheck,
  FileDown
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringCard, TechnicalGlass, StatusBadge, TelemetryCard, HUDFrame, DataMetric } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

const NORMAS_REALES = [
  { id: "ric-15", titulo: "RIC N°15: Infraestructura de Carga IRVE", desc: "Regulaciones para sistemas de recarga de vehículos eléctricos. Exigencias IP54/IK08 y dimensionamiento de protecciones.", cat: "Eléctrico", year: "2021", status: "Vigente", integrity: 99.8 },
  { id: "ric-02", titulo: "RIC N°02: Tableros Eléctricos", desc: "Especificaciones para el diseño, fabricación y montaje de tableros. Caída de tensión máxima 3%.", cat: "Eléctrico", year: "2021", status: "Vigente", integrity: 100 },
  { id: "oguc-4110", titulo: "OGUC Art. 4.1.10: Habitabilidad", desc: "Estándares de transmitancia térmica (U) y resistencia al fuego para edificaciones.", cat: "Urbanismo", year: "2024", status: "Actualizado", integrity: 98.5 },
  { id: "ridda-an3", titulo: "RIDDA Anexo N°3: QMP", desc: "Cálculo de Gasto Máximo Probable y pérdidas de carga en redes domiciliarias.", cat: "Sanitario", year: "2021", status: "Vigente", integrity: 99.2 },
  { id: "nch-433", titulo: "NCh 433: Diseño Sísmico", desc: "Norma chilena para el cálculo de estructuras sismorresistentes.", cat: "Estructuras", year: "2012", status: "Vigente", integrity: 99.9 },
];

export default function NormativasPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("Todas");

  const categories = ["Todas", "Eléctrico", "Sanitario", "Urbanismo", "Estructuras"];

  const filteredNorms = useMemo(() => {
    return NORMAS_REALES.filter(norm => 
      (activeCategory === "Todas" || norm.cat === activeCategory) &&
      (norm.titulo.toLowerCase().includes(searchQuery.toLowerCase()) || norm.desc.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [activeCategory, searchQuery]);

  return (
    <div className="space-y-10 pb-20">
      
      {/* HUD Superior - Technical Regulatory Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="Base Regulatoria" value="5.2k Folios" icon={Library} color="navy" />
        <TelemetryCard label="Sincronización" value="Local - Rev Q1 2025" icon={History} color="navy" />
        <TelemetryCard label="Latencia RAG" value="42.5 ms" icon={Zap} color="navy" />
        <TelemetryCard label="Integridad Legal" value="Verificada" icon={ShieldCheck} color="navy" />
      </div>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-10">
        <div>
           <h1 className="text-3xl font-black text-engineering-navy uppercase tracking-tighter">Centro Normativo</h1>
           <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em] mt-1">Biblioteca Técnica Institucional</p>
        </div>
        <div className="relative group w-full md:w-[500px]">
           <Search className="absolute left-8 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-engineering-red transition-colors z-10" size={20} />
           <input 
             type="text"
             placeholder="BUSCAR PARÁMETROS RIC, RIDDA, OGUC..."
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="bg-white border border-slate-100 rounded-[2.5rem] py-6 pl-20 pr-10 text-[11px] font-black text-engineering-navy focus:border-engineering-red/40 outline-none transition-all w-full uppercase tracking-[0.2em] placeholder:text-slate-200 relative z-10 shadow-sm"
           />
           <div className="absolute right-6 top-1/2 -translate-y-1/2 px-4 py-1 bg-slate-50 rounded-full border border-slate-100 text-[9px] font-black text-slate-300 uppercase tracking-widest z-10">
              Consulta Global
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* Technical Archive Grid */}
        <div className="lg:col-span-8 space-y-10">
          <TechnicalGlass className="p-4 bg-white border-slate-100 shadow-sm">
            <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "px-10 py-5 rounded-[2rem] text-[10px] font-black uppercase tracking-[0.3em] transition-all whitespace-nowrap border",
                    activeCategory === cat 
                      ? "bg-engineering-navy text-white border-engineering-navy shadow-lg" 
                      : "bg-transparent text-slate-400 border-transparent hover:bg-slate-50"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </TechnicalGlass>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredNorms.map((norm, idx) => (
                <motion.div
                  key={norm.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                >
                   <EngineeringCard 
                     title={norm.titulo} 
                     subtitle={`${norm.cat} // ED. ${norm.year}`} 
                     variant="navy"
                     status={norm.status.toUpperCase()}
                   >
                      <div className="space-y-8">
                         <div className="relative p-8 bg-slate-50 rounded-[2rem] border border-slate-100 group overflow-hidden shadow-inner">
                            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-20 transition-opacity">
                               <FileBadge size={40} className="text-engineering-navy" />
                            </div>
                            <p className="text-[12px] text-slate-500 font-bold leading-relaxed uppercase tracking-tight min-h-[50px] relative z-10">
                               {norm.desc}
                            </p>
                         </div>
                         
                         <div className="grid grid-cols-2 gap-6">
                            <HUDFrame title="Puntaje Integridad">
                               <div className="flex items-center gap-3 py-2">
                                  <Binary size={16} className="text-engineering-navy" />
                                  <span className="text-[16px] font-black text-engineering-navy tracking-tighter">{norm.integrity}%</span>
                                </div>
                            </HUDFrame>
                            <HUDFrame title="Nivel Auditoría">
                               <div className="flex items-center gap-3 py-2">
                                  <ShieldCheck size={16} className="text-green-600" />
                                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Certificado</span>
                               </div>
                            </HUDFrame>
                         </div>

                         <div className="flex items-center justify-between pt-8 border-t border-slate-50">
                            <button className="flex items-center gap-3 px-8 py-4 bg-white border border-slate-100 rounded-[1.8rem] text-[10px] font-black text-slate-400 hover:text-engineering-navy hover:border-engineering-navy/20 transition-all uppercase tracking-widest shadow-sm group">
                               <FileDown size={16} className="group-hover:translate-y-0.5 transition-transform" /> Descargar Spec
                            </button>
                            <div className="p-3 bg-slate-50 rounded-2xl text-slate-300 border border-slate-100 cursor-pointer hover:bg-engineering-navy hover:text-white transition-all">
                               <ExternalLink size={18} />
                            </div>
                         </div>
                      </div>
                   </EngineeringCard>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Forensic Audit IA Terminal */}
        <div className="lg:col-span-4 space-y-10">
          <EngineeringCard title="Auditor Forense" subtitle="Motor RAG Institucional" variant="navy" status="ACTIVO">
             <div className="mt-6 space-y-8">
                <HUDFrame title="Sistema Mapeo Vectorial" className="bg-slate-50 p-8 shadow-inner relative overflow-hidden rounded-[2rem]">
                   <div className="space-y-6 relative z-10">
                      <div className="flex justify-between items-center">
                         <div className="flex items-center gap-3">
                            <div className="w-2 h-2 rounded-full bg-engineering-red animate-pulse" />
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Memoria Contexto RAG</span>
                         </div>
                         <span className="text-[12px] font-black text-engineering-navy tracking-widest">88.4%</span>
                      </div>
                      <div className="w-full h-2 bg-white rounded-full overflow-hidden p-0.5 shadow-sm border border-slate-100">
                         <motion.div initial={{ width: 0 }} animate={{ width: "88.4%" }} transition={{ duration: 3 }} className="h-full bg-engineering-red rounded-full" />
                      </div>
                      <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest text-center">
                         Base normativa local — última revisión Q1 2025
                      </p>
                   </div>
                </HUDFrame>

                <div className="bg-white rounded-[3rem] border border-slate-100 h-[450px] flex flex-col p-8 overflow-hidden relative shadow-sm">
                   <div className="flex-1 space-y-8 overflow-y-auto no-scrollbar">
                      <div className="flex gap-5">
                         <div className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-300 border border-slate-100 shrink-0 shadow-sm">
                            <MonitorCheck size={20} />
                         </div>
                         <div className="space-y-2">
                            <div className="bg-slate-50 p-6 rounded-[2.5rem] rounded-tl-none border border-slate-100 shadow-sm">
                               <p className="text-[12px] font-black text-engineering-navy uppercase leading-relaxed tracking-tight">
                                  Terminal de Auditoría Forense Activa. El sistema está operando bajo protocolos de validación institucional.
                               </p>
                            </div>
                            <p className="text-[9px] font-black text-slate-300 ml-4 uppercase tracking-[0.2em]">Auth: Kernel_V6 // Status: Verificado</p>
                         </div>
                      </div>
                   </div>
                   
                   <div className="mt-8 pt-8 border-t border-slate-50 relative">
                      <input 
                        type="text"
                        placeholder="CONSULTAR PARÁMETRO TÉCNICO..."
                        className="w-full bg-slate-50 border border-slate-100 rounded-[2rem] py-5 pl-8 pr-16 text-[11px] font-black text-engineering-navy outline-none focus:border-engineering-red/40 placeholder:text-slate-200 uppercase tracking-[0.2em] shadow-inner"
                      />
                      <button className="absolute right-3 top-1/2 -translate-y-1/2 p-3.5 bg-engineering-navy text-white rounded-[1.5rem] hover:bg-engineering-red transition-all shadow-md">
                         <Send size={22} />
                      </button>
                   </div>
                </div>
             </div>
          </EngineeringCard>

          <TechnicalGlass className="p-10 bg-white border-slate-100 space-y-8 shadow-sm">
             <div className="flex items-center justify-between pb-6 border-b border-slate-50">
                <div className="flex items-center gap-4">
                   <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 shadow-sm">
                      <Database size={24} className="text-slate-300" />
                   </div>
                   <div>
                      <span className="text-[11px] font-black text-engineering-navy uppercase tracking-widest">Motor Lógico</span>
                      <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.3em] mt-0.5">Núcleo Computacional</p>
                   </div>
                </div>
                <StatusBadge status="OPERATIVO" variant="navy" />
             </div>
             <div className="grid grid-cols-2 gap-6">
                <button className="group p-6 bg-slate-50 border border-slate-100 rounded-[2rem] text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-engineering-navy hover:border-engineering-navy/20 transition-all flex flex-col items-center gap-4 shadow-sm">
                   <Terminal size={24} className="group-hover:text-engineering-navy transition-colors" /> Consola
                </button>
                <button className="group p-6 bg-slate-50 border border-slate-100 rounded-[2rem] text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-engineering-red hover:border-engineering-red/20 transition-all flex flex-col items-center gap-4 shadow-sm">
                   <Scale size={24} className="group-hover:text-engineering-red transition-colors" /> RAG Legal
                </button>
             </div>
          </TechnicalGlass>
        </div>

      </div>
    </div>
  );
}
