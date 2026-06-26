"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Inter } from "next/font/google";
import {
  Activity, ArrowUpRight, Calculator, CalendarRange, Check,
  FolderKanban, Menu, X, Bot, ShieldCheck, FileText, TrendingUp, AlertTriangle, Building
} from "lucide-react";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"] });

// ── CUSTOM ANIMATION SETTINGS ──
const SPRING = { duration: 0.8, ease: [0.32, 0.72, 0, 1] as [number, number, number, number] };
const FADE_UP = {
  initial: { opacity: 0, y: 30, filter: "blur(8px)" },
  whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
  viewport: { once: true, margin: "-100px" },
  transition: SPRING,
};

// ── DOUBLE BEZEL COMPONENT ──
function BezelCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("p-1.5 rounded-[2rem] bg-slate-50/50 border border-slate-200/60 shadow-[0_4px_24px_-12px_rgba(0,0,0,0.05)]", className)}>
      <div className="h-full w-full bg-white rounded-[calc(2rem-6px)] shadow-[inset_0_1px_1px_rgba(0,0,0,0.03)] overflow-hidden">
        {children}
      </div>
    </div>
  );
}

function FloatingNav() {
  const [open, setOpen] = useState(false);
  const links = ["Problema", "Ecosistema", "Ingeniería", "Planes"];

  return (
    <>
      <nav className="fixed top-6 left-0 right-0 z-50 flex justify-center px-4">
        <div className="flex items-center justify-between px-2 py-2 w-full max-w-[800px] rounded-full bg-white/70 backdrop-blur-2xl border border-slate-200/50 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.1)]">
          <div className="flex items-center gap-2 pl-4">
            <div className="w-6 h-6 rounded-[6px] bg-slate-900 flex items-center justify-center">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22V2M4 12h16M20 22V2"/></svg>
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-slate-900">ObraPro</span>
          </div>

          <div className="hidden md:flex items-center gap-6">
            {links.map((l) => (
              <a key={l} href={`#${l.toLowerCase()}`} className="text-[13px] font-medium text-slate-500 hover:text-slate-900 transition-colors">
                {l}
              </a>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2">
            <Link href="/login" className="px-4 py-2 text-[13px] font-medium text-slate-600 hover:text-slate-900 transition-colors">Entrar</Link>
            <Link href="/login" className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 bg-slate-900 text-white rounded-full text-[13px] font-medium hover:scale-[0.98] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group">
              Empezar
              <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center group-hover:bg-white/30 transition-colors">
                <ArrowUpRight size={14} className="group-hover:translate-x-[1px] group-hover:-translate-y-[1px] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]" />
              </div>
            </Link>
          </div>

          <button onClick={() => setOpen(!open)} className="md:hidden pr-4 pl-2 text-slate-900 focus:outline-none">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {open && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-white/95 backdrop-blur-3xl flex flex-col items-center justify-center"
          >
            <div className="flex flex-col items-center gap-8 text-2xl font-medium tracking-tight text-slate-900">
              {links.map((l, i) => (
                <motion.a 
                  key={l} href={`#${l.toLowerCase()}`} 
                  onClick={() => setOpen(false)}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1, ...SPRING }}
                >
                  {l}
                </motion.a>
              ))}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, ...SPRING }}
                className="mt-8 flex flex-col items-center gap-4 w-full px-12"
              >
                <Link href="/login" className="text-lg text-slate-500">Iniciar Sesión</Link>
                <Link href="/login" className="w-full max-w-[200px] py-4 rounded-full bg-slate-900 text-white text-center text-lg">Empezar ahora</Link>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function HighEndLanding() {
  return (
    <div className={cn("bg-[#FAFAFA] min-h-screen text-slate-900 selection:bg-slate-200 scroll-smooth", inter.className)}>
      <FloatingNav />

      {/* ── HERO ── */}
      <section className="relative pt-48 pb-20 px-6 flex flex-col items-center overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-slate-200/40 rounded-full blur-[120px] pointer-events-none" />

        <motion.div {...FADE_UP} className="relative z-10 flex flex-col items-center text-center max-w-[900px]">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] uppercase tracking-[0.2em] font-medium text-slate-500 mb-8">
            <ShieldCheck size={14} /> Desarrollado para Constructoras en Chile
          </div>

          <h1 className="text-[3.5rem] md:text-[5.5rem] leading-[1.05] tracking-tighter font-semibold text-slate-900 mb-6">
            El ERP técnico de la<br className="hidden md:block" /> construcción chilena.
          </h1>

          <p className="text-lg md:text-xl text-slate-500 max-w-[600px] font-medium leading-relaxed tracking-tight mb-12">
            De la licitación en Mercado Público hasta el último Estado de Pago. Motores normativos, APU y Gantt en un solo lugar.
          </p>

          <div className="flex items-center gap-4">
            <Link href="/login" className="flex items-center gap-3 pl-8 pr-2.5 py-2.5 bg-slate-900 text-white rounded-full text-[15px] font-medium hover:scale-[0.98] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group shadow-[0_20px_40px_-12px_rgba(0,0,0,0.2)]">
              Comenzar gratis
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center group-hover:bg-white/30 transition-colors">
                <ArrowUpRight size={18} className="group-hover:translate-x-[1px] group-hover:-translate-y-[1px] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]" />
              </div>
            </Link>
          </div>
        </motion.div>

        {/* Hero Cascade Mockup */}
        <motion.div 
          initial={{ opacity: 0, y: 100, rotateX: 10 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1.2, delay: 0.2, ease: [0.32, 0.72, 0, 1] }}
          className="relative mt-20 w-full max-w-[1000px] perspective-[2000px]"
        >
          <BezelCard className="p-2 md:p-3 relative z-20">
            <div className="h-[400px] md:h-[500px] bg-[#FDFDFD] relative overflow-hidden flex flex-col">
              <div className="h-14 border-b border-slate-100 flex items-center justify-between px-6 bg-white/50 backdrop-blur-md">
                <div className="flex gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                </div>
                <div className="text-[12px] font-medium text-slate-400">Jardín Infantil Los Naranjitos — Estado de Pago #3</div>
                <div className="w-10" />
              </div>
              <div className="p-8 md:p-12 flex-1 flex flex-col gap-8 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-repeat bg-[length:24px] opacity-90">
                 <div className="grid grid-cols-3 gap-6 mt-auto">
                    <div className="h-32 rounded-2xl border border-slate-100 bg-white/80 p-6 flex flex-col justify-between shadow-sm">
                      <TrendingUp size={20} className="text-slate-400" />
                      <div>
                        <div className="text-2xl font-medium tracking-tight text-slate-900">$45.6M</div>
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-1">EDP Aprobado</div>
                      </div>
                    </div>
                    <div className="h-32 rounded-2xl border border-slate-100 bg-white/80 p-6 flex flex-col justify-between shadow-sm">
                      <CalendarRange size={20} className="text-slate-400" />
                      <div>
                        <div className="text-2xl font-medium tracking-tight text-slate-900">42%</div>
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-1">Avance Físico</div>
                      </div>
                    </div>
                    <div className="h-32 rounded-2xl border border-slate-100 bg-white/80 p-6 flex flex-col justify-between shadow-sm">
                      <FolderKanban size={20} className="text-slate-400" />
                      <div>
                        <div className="text-2xl font-medium tracking-tight text-slate-900">100%</div>
                        <div className="text-xs font-semibold text-emerald-500 uppercase tracking-widest mt-1">Auditoría IA Lista</div>
                      </div>
                    </div>
                 </div>
              </div>
            </div>
          </BezelCard>
          <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-[80%] h-20 bg-slate-900/10 blur-[60px] pointer-events-none z-0" />
        </motion.div>
      </section>

      {/* ── EL DOLOR Y SOCIAL PROOF ── */}
      <section id="problema" className="py-20 px-6 max-w-[900px] mx-auto text-center border-t border-slate-200/50">
        <motion.div {...FADE_UP}>
           <AlertTriangle size={32} className="mx-auto text-slate-300 mb-6" strokeWidth={1.5} />
           <h2 className="text-2xl md:text-3xl font-medium tracking-tight text-slate-900 mb-6">
             Las constructoras pierden un 15% de su margen operativo usando planillas desconectadas.
           </h2>
           <p className="text-lg text-slate-500 font-medium leading-relaxed max-w-[700px] mx-auto mb-12">
             Ofertas rechazadas en Mercado Público por faltar un anexo. Presupuestos que no cuadran con el Estado de Pago. Memorias de cálculo hechas a mano que la DOM rebota. Es hora de digitalizar la oficina técnica.
           </p>
           
           <div className="flex flex-wrap justify-center gap-8 opacity-40 grayscale">
             <span className="font-bold text-xl tracking-tighter">Mercado Público</span>
             <span className="font-bold text-xl tracking-tighter">Ley 19.886</span>
             <span className="font-bold text-xl tracking-tighter">Minvu</span>
             <span className="font-bold text-xl tracking-tighter">SEC</span>
           </div>
        </motion.div>
      </section>

      {/* ── BENTO GRID: ECOSISTEMA ── */}
      <section id="ecosistema" className="py-32 px-6 max-w-[1200px] mx-auto border-t border-slate-200/50">
        <motion.div {...FADE_UP} className="mb-20">
          <div className="text-[11px] uppercase tracking-[0.2em] font-medium text-slate-400 mb-6">Ecosistema Completo</div>
          <h2 className="text-[2.5rem] md:text-[4rem] leading-[1.05] tracking-tighter font-semibold text-slate-900 max-w-[700px]">
            Todo el control de la obra en tiempo real.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-auto md:auto-rows-[340px]">
          
          {/* Licitaciones IA */}
          <motion.div {...FADE_UP} className="md:col-span-8 group relative">
            <BezelCard className="h-full !p-2 !bg-slate-900 !border-slate-800">
              <div className="h-full bg-slate-900 rounded-[calc(2rem-8px)] p-10 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -right-10 -top-10 w-64 h-64 bg-blue-500/20 blur-[60px] rounded-full pointer-events-none" />
                <div className="w-12 h-12 rounded-full border border-slate-700 flex items-center justify-center bg-slate-800 shadow-sm relative z-10 mb-6">
                  <Bot size={20} className="text-blue-400" strokeWidth={1.5} />
                </div>
                <div className="relative z-10 max-w-[450px]">
                  <h3 className="text-2xl font-medium tracking-tight text-white mb-3">Licitaciones invictas con IA.</h3>
                  <p className="text-slate-400 font-medium leading-relaxed">
                    Sube las bases de Mercado Público. Nuestro Auditor IA revisa automáticamente que tu empresa cumpla los requisitos de capital, anexos (F30, Garantías) y equipo técnico, evitando que tu oferta quede inadmisible.
                  </p>
                </div>
              </div>
            </BezelCard>
          </motion.div>

          {/* CDE */}
          <motion.div {...FADE_UP} transition={{ ...SPRING, delay: 0.1 }} className="md:col-span-4">
            <BezelCard className="h-full bg-white">
              <div className="p-10 h-full flex flex-col justify-between">
                <div className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center bg-white shadow-sm mb-6">
                  <FolderKanban size={20} className="text-slate-900" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-2xl font-medium tracking-tight text-slate-900 mb-3">Gestor CDE</h3>
                  <p className="text-slate-500 font-medium leading-relaxed">
                    Un entorno de datos común. Todos tus planos, resoluciones y permisos en un solo lugar.
                  </p>
                </div>
              </div>
            </BezelCard>
          </motion.div>

          {/* APU */}
          <motion.div {...FADE_UP} className="md:col-span-5">
            <BezelCard className="h-full">
              <div className="p-10 h-full flex flex-col justify-between">
                <div className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center bg-white shadow-sm mb-6">
                  <Calculator size={20} className="text-slate-900" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-2xl font-medium tracking-tight text-slate-900 mb-3">APU y Presupuesto</h3>
                  <p className="text-slate-500 font-medium leading-relaxed">
                    Costos directos e indirectos encadenados matemáticamente a la Gantt. Analiza precios unitarios con precisión.
                  </p>
                </div>
              </div>
            </BezelCard>
          </motion.div>

          {/* GANTT & EDP */}
          <motion.div {...FADE_UP} transition={{ ...SPRING, delay: 0.1 }} className="md:col-span-7">
             <BezelCard className="h-full bg-white">
              <div className="p-10 h-full flex flex-col justify-between">
                <div className="w-12 h-12 rounded-full border border-slate-200 flex items-center justify-center bg-white shadow-sm mb-6">
                  <CalendarRange size={20} className="text-slate-900" strokeWidth={1.5} />
                </div>
                <div className="max-w-[400px]">
                  <h3 className="text-2xl font-medium tracking-tight text-slate-900 mb-3">Gantt y Estados de Pago</h3>
                  <p className="text-slate-500 font-medium leading-relaxed">
                    Reporta el avance físico desde terreno y genera automáticamente el Estado de Pago (EDP) para cobrar a tiempo sin descuadres financieros.
                  </p>
                </div>
              </div>
            </BezelCard>
          </motion.div>
        </div>
      </section>

      {/* ── ESPECIALIDADES (MOTORES DE CÁLCULO) ── */}
      <section id="ingenieria" className="py-32 px-6 max-w-[1200px] mx-auto border-t border-slate-200/50">
        <motion.div {...FADE_UP} className="mb-16">
          <div className="text-[11px] uppercase tracking-[0.2em] font-medium text-slate-400 mb-6">Cálculo Automático</div>
          <h2 className="text-[2.5rem] md:text-[3.5rem] leading-[1.05] tracking-tighter font-semibold text-slate-900 max-w-[800px]">
            Genera memorias técnicas listas para la DOM y SEC.
          </h2>
          <p className="mt-6 text-lg text-slate-500 max-w-[600px] font-medium tracking-tight leading-relaxed">
            ObraPro no es solo un gestor de tareas. Posee motores matemáticos que aplican la normativa chilena para que imprimas tu PDF y lo presentes sin errores.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: "Eléctrico", n: "RIC N°01-19", d: "Cuadros de carga, caída de tensión y alimentadores automáticos.", c: "text-amber-500", b: "bg-amber-500/10" },
            { label: "Sanitario", n: "RIDAA", d: "Método de Hunter, UE, y cálculo de diámetros de agua y alcantarillado.", c: "text-blue-500", b: "bg-blue-500/10" },
            { label: "Gas", n: "DS 66", d: "Cálculo de redes interiores y pérdida de carga paramétrica.", c: "text-orange-500", b: "bg-orange-500/10" },
            { label: "Térmico", n: "NCh 853", d: "Transmitancia térmica y riesgo de condensación intersticial.", c: "text-emerald-500", b: "bg-emerald-500/10" }
          ].map((esp, i) => (
            <motion.div key={esp.label} {...FADE_UP} transition={{ ...SPRING, delay: i * 0.1 }}>
              <BezelCard className="h-full">
                <div className="p-8 flex flex-col h-full bg-slate-50/50">
                   <div className="flex items-center gap-4 mb-4">
                     <div className={cn("w-12 h-12 rounded-full flex items-center justify-center", esp.b, esp.c)}>
                       <FileText size={18} strokeWidth={2} />
                     </div>
                     <div>
                       <h4 className="text-[16px] font-semibold tracking-tight text-slate-900">{esp.label}</h4>
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{esp.n}</p>
                     </div>
                   </div>
                   <p className="text-sm font-medium text-slate-500 leading-relaxed mt-2">{esp.d}</p>
                </div>
              </BezelCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── PLANES (PRICING) 4 TIERS ── */}
      <section id="planes" className="py-32 px-6 max-w-[1200px] mx-auto border-t border-slate-200/50">
        <motion.div {...FADE_UP} className="mb-20 text-center flex flex-col items-center">
          <div className="text-[11px] uppercase tracking-[0.2em] font-medium text-slate-400 mb-6">Planes</div>
          <h2 className="text-[2.5rem] md:text-[4rem] leading-[1.05] tracking-tighter font-semibold text-slate-900 max-w-[800px]">
            Un plan para cada etapa de tu obra.
          </h2>
          <p className="mt-4 text-lg text-slate-500 font-medium max-w-[600px]">Desde el profesional independiente hasta la constructora multi-obra. Elige el tuyo.</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* FREELANCER */}
          <motion.div {...FADE_UP}>
            <BezelCard className="h-full">
              <div className="p-8 flex flex-col h-full">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 rounded-full text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-6 w-fit">
                  Persona Natural
                </div>
                <h3 className="text-xl font-semibold text-slate-900 tracking-tight">Freelancer</h3>
                <p className="text-slate-500 mt-1 text-sm font-medium">Para arquitectos e ingenieros independientes.</p>
                <div className="mt-6 mb-8 text-[2.8rem] font-medium tracking-tighter text-slate-900">$0</div>
                <ul className="space-y-3 mb-10 flex-1">
                  {["1 proyecto activo", "Calculadoras normativas", "1 exportación PDF/mes", "Sin RUT de empresa"].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[13px] font-medium text-slate-600">
                      <Check size={15} className="text-slate-300 shrink-0" /> {item}
                    </li>
                  ))}
                </ul>
                <Link href="/onboarding" className="w-full py-3.5 rounded-full border border-slate-200 text-center text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                  Empezar gratis
                </Link>
              </div>
            </BezelCard>
          </motion.div>

          {/* ESTUDIO */}
          <motion.div {...FADE_UP} transition={{ ...SPRING, delay: 0.08 }}>
            <BezelCard className="h-full">
              <div className="p-8 flex flex-col h-full">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 rounded-full text-[10px] font-bold uppercase tracking-widest text-blue-500 mb-6 w-fit">
                  Empresa
                </div>
                <h3 className="text-xl font-semibold text-slate-900 tracking-tight">Estudio</h3>
                <p className="text-slate-500 mt-1 text-sm font-medium">Para estudios técnicos SpA o EIRL pequeñas.</p>
                <div className="mt-6 mb-2 flex items-baseline gap-1.5">
                  <span className="text-[2.8rem] font-medium tracking-tighter text-slate-900">$19.990</span>
                </div>
                <div className="text-xs font-medium text-slate-400 mb-8">/mes + IVA</div>
                <ul className="space-y-3 mb-10 flex-1">
                  {["Hasta 5 proyectos activos", "APU encadenado", "Exportación PDF ilimitada", "Gestión documental CDE"].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[13px] font-medium text-slate-600">
                      <Check size={15} className="text-blue-400 shrink-0" /> {item}
                    </li>
                  ))}
                </ul>
                <Link href="/onboarding" className="w-full py-3.5 rounded-full border border-slate-200 text-center text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                  Elegir Estudio
                </Link>
              </div>
            </BezelCard>
          </motion.div>

          {/* CONSTRUCTORA PRO */}
          <motion.div {...FADE_UP} transition={{ ...SPRING, delay: 0.12 }}>
            <BezelCard className="h-full !p-2 !bg-slate-900 !border-slate-800">
              <div className="p-8 flex flex-col h-full bg-slate-900 rounded-[calc(2rem-8px)] relative overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/20 blur-[50px] rounded-full pointer-events-none" />
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-500/10 rounded-full text-[10px] font-bold uppercase tracking-widest text-blue-400 mb-6 w-fit">
                  ⭐ Más popular
                </div>
                <h3 className="text-xl font-semibold text-white tracking-tight">Constructora Pro</h3>
                <p className="text-slate-400 mt-1 text-sm font-medium">Para constructoras con licitaciones activas.</p>
                <div className="mt-6 mb-2 flex items-baseline gap-1.5">
                  <span className="text-[2.8rem] font-medium tracking-tighter text-white">$49.990</span>
                </div>
                <div className="text-xs font-medium text-slate-500 mb-8">/mes + IVA</div>
                <ul className="space-y-3 mb-10 flex-1 relative z-10">
                  {["Proyectos ilimitados", "Auditor IA Licitaciones", "Estados de Pago (EDP)", "Control de subcontratos", "App terreno (asistencia)"].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[13px] font-medium text-slate-300">
                      <Check size={15} className="text-blue-400 shrink-0" /> {item}
                    </li>
                  ))}
                </ul>
                <Link href="/onboarding" className="relative z-10 w-full py-3.5 rounded-full bg-white text-center text-sm font-medium text-slate-900 hover:bg-slate-100 transition-colors">
                  Elegir Pro
                </Link>
              </div>
            </BezelCard>
          </motion.div>

          {/* INMOBILIARIA / ENTERPRISE */}
          <motion.div {...FADE_UP} transition={{ ...SPRING, delay: 0.16 }}>
            <BezelCard className="h-full">
              <div className="p-8 flex flex-col h-full">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 rounded-full text-[10px] font-bold uppercase tracking-widest text-white mb-6 w-fit">
                  Enterprise
                </div>
                <h3 className="text-xl font-semibold text-slate-900 tracking-tight">Inmobiliaria</h3>
                <p className="text-slate-500 mt-1 text-sm font-medium">Multi-obra, multi-sucursal, RBAC completo.</p>
                <div className="mt-6 mb-2">
                  <span className="text-2xl font-semibold tracking-tight text-slate-900">A cotizar</span>
                </div>
                <div className="text-xs font-medium text-slate-400 mb-8">Desde $149.990/mes</div>
                <ul className="space-y-3 mb-10 flex-1">
                  {["Todo lo del Plan Pro", "Usuarios y roles (RBAC)", "Dashboard multi-obra", "Integración SII/Factura-e", "Onboarding + SLA garantizado"].map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-[13px] font-medium text-slate-600">
                      <Check size={15} className="text-slate-300 shrink-0" /> {item}
                    </li>
                  ))}
                </ul>
                <a href="mailto:hola@obrapro.cl" className="w-full py-3.5 rounded-full bg-slate-900 text-center text-sm font-medium text-white hover:bg-slate-800 transition-colors">
                  Contactar ventas
                </a>
              </div>
            </BezelCard>
          </motion.div>
        </div>

        <motion.p {...FADE_UP} className="text-center text-xs font-medium text-slate-400 mt-8">
          Pagos procesados por Flow S.A. · Sin tarjeta de crédito para el plan Freelancer · Todos los precios en CLP + IVA
        </motion.p>
      </section>

      {/* ── FOOTER ── */}
      <footer className="py-12 px-6 border-t border-slate-200/60 mt-10">
        <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2 opacity-50">
             <div className="w-5 h-5 rounded-[4px] bg-slate-900 flex items-center justify-center">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22V2M4 12h16M20 22V2"/></svg>
             </div>
             <span className="font-semibold text-[13px] tracking-tight text-slate-900">ObraPro</span>
          </div>
          <div className="text-[12px] font-medium text-slate-400">© 2026 ObraPro Chile. Ingeniería sin fricción.</div>
        </div>
      </footer>
    </div>
  );
}
