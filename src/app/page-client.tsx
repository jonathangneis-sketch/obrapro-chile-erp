"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useScroll, useTransform, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import {
  ArrowRight,
  Activity,
  Calculator,
  CalendarRange,
  Check,
  FolderKanban,
  Menu,
  X,
  Bot,
  ShieldCheck,
  Building,
  Zap,
  Globe2,
  HardHat,
  FileText,
  ChevronDown,
  Quote,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── CUSTOM ANIMATION SETTINGS ──
const SPRING = {
  type: "spring" as const,
  stiffness: 100,
  damping: 20,
  mass: 1,
};
const FADE_UP = {
  initial: { opacity: 0, y: 40, filter: "blur(10px)" },
  whileInView: { opacity: 1, y: 0, filter: "blur(0px)" },
  viewport: { once: true, margin: "-100px" },
  transition: { duration: 0.9, ease: [0.32, 0.72, 0, 1] as [number, number, number, number] },
};
const STAGGER = {
  whileInView: {
    transition: { staggerChildren: 0.1 },
  },
};

// ── DOUBLE BEZEL COMPONENT (Doppelrand) ──
function BezelCard({
  children,
  className,
  innerClassName,
}: {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
}) {
  return (
    <div
      className={cn(
        "p-1.5 rounded-[2rem] bg-[var(--bg-surface)]/5 border border-white/10 shadow-[0_8px_32px_-12px_rgba(0,0,0,0.5)] backdrop-blur-2xl transition-transform duration-500",
        className
      )}
    >
      <div
        className={cn(
          "h-full w-full bg-[#09090b]/80 rounded-[calc(2rem-6px)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] overflow-hidden flex flex-col relative",
          innerClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}

// ── 3D TILT EFFECT COMPONENT ──
function TiltCard({ children, className, tiltAmount = 15 }: { children: React.ReactNode, className?: string, tiltAmount?: number }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  
  const mouseXSpring = useSpring(x, { stiffness: 100, damping: 20 });
  const mouseYSpring = useSpring(y, { stiffness: 100, damping: 20 });
  
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], [`${tiltAmount}deg`, `-${tiltAmount}deg`]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], [`-${tiltAmount}deg`, `${tiltAmount}deg`]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const xPct = mouseX / width - 0.5;
    const yPct = mouseY / height - 0.5;
    
    x.set(xPct);
    y.set(yPct);
  };
  
  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ── MAGNETIC BUTTON ──
function MagneticButton({
  children,
  href,
  className,
  primary = false,
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
  primary?: boolean;
}) {
  return (
    <Link href={href} className="group relative block w-fit outline-none">
      <motion.div
        whileHover={{ scale: 0.98 }}
        whileTap={{ scale: 0.95 }}
        transition={SPRING}
        className={cn(
          "relative flex items-center justify-center gap-4 rounded-full px-6 py-4 font-semibold text-sm transition-colors duration-300 overflow-hidden",
          primary
            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-neutral-200"
            : "bg-[var(--bg-surface)]/5 text-white border border-white/10 hover:bg-[var(--bg-surface)]/10",
          className
        )}
      >
        <span className="relative z-10">{children}</span>
        {primary && (
          <div className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/10 group-hover:bg-black/20 transition-all duration-300 group-hover:translate-x-1 group-hover:-translate-y-[1px] group-hover:scale-105">
            <ArrowRight size={14} className="text-[var(--text-primary)]" />
          </div>
        )}
      </motion.div>
    </Link>
  );
}

// ── FLOATING NAV ──
function FloatingNav() {
  const [open, setOpen] = useState(false);
  const links = ["Problema", "Ecosistema", "Ingeniería", "Planes"];

  return (
    <>
      <nav className="fixed top-6 left-0 right-0 z-[100] flex justify-center px-4">
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.32, 0.72, 0, 1] }}
          className="flex items-center justify-between px-3 py-3 w-full max-w-[800px] rounded-full bg-[#050505]/60 backdrop-blur-3xl border border-white/10 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.5)]"
        >
          <div className="flex items-center gap-3 pl-4">
            <div className="w-8 h-8 rounded-full bg-[var(--bg-surface)] flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.3)]">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="black"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 22V2M4 12h16M20 22V2" />
              </svg>
            </div>
            <span className="font-bold text-[16px] tracking-tight text-white">
              ObraPro
            </span>
          </div>

          <div className="hidden md:flex items-center gap-8">
            {links.map((l) => (
              <a
                key={l}
                href={`#${l.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}
                className="text-xs font-medium text-neutral-400 hover:text-white transition-colors"
              >
                {l}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2 pr-1">
            <Link
              href="/dashboard"
              className="hidden md:flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-bold hover:bg-neutral-200 transition-colors"
            >
              Dashboard
            </Link>
            <button
              onClick={() => setOpen(true)}
              className="md:hidden flex flex-col justify-center items-center w-10 h-10 rounded-full bg-[var(--bg-surface)]/5 border border-white/10 text-white"
            >
              <Menu size={16} />
            </button>
          </div>
        </motion.div>
      </nav>

      {/* Fullscreen Mobile Menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(24px)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
            className="fixed inset-0 z-[200] bg-[#050505]/95 flex flex-col items-center justify-center"
          >
            <button
              onClick={() => setOpen(false)}
              className="absolute top-8 right-8 p-4 bg-[var(--bg-surface)]/10 rounded-full text-white hover:rotate-90 transition-transform duration-500"
            >
              <X size={24} />
            </button>
            <div className="flex flex-col items-center gap-8 text-center">
              {links.map((l, i) => (
                <motion.a
                  key={l}
                  href={`#${l.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}`}
                  onClick={() => setOpen(false)}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1, duration: 0.8, ease: [0.32, 0.72, 0, 1] }}
                  className="text-4xl font-black text-white tracking-tighter"
                >
                  {l}
                </motion.a>
              ))}
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.8 }}
                className="mt-8"
              >
                <MagneticButton href="/dashboard" primary>
                  Ir al Dashboard
                </MagneticButton>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ── INFINITE MARQUEE (TRUST) ──
function InfiniteMarquee() {
  return (
    <div className="w-full overflow-hidden border-y border-white/5 bg-[var(--bg-surface)]/[0.02] py-8 flex items-center relative">
      <div className="absolute left-0 top-0 bottom-0 w-32 bg-gradient-to-r from-[#050505] to-transparent z-10" />
      <div className="absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-[#050505] to-transparent z-10" />
      <motion.div
        className="flex whitespace-nowrap gap-16 md:gap-32 px-8"
        animate={{ x: [0, -1000] }}
        transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
      >
        {[1, 2].map((set) => (
          <React.Fragment key={set}>
            <div className="flex items-center gap-2 opacity-30 grayscale"><Building size={24} /><span className="font-bold text-xl tracking-tighter">Inmobiliaria Sur</span></div>
            <div className="flex items-center gap-2 opacity-30 grayscale"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg><span className="font-bold text-xl tracking-tighter">Echeverría & Cía</span></div>
            <div className="flex items-center gap-2 opacity-30 grayscale"><HardHat size={24} /><span className="font-bold text-xl tracking-tighter">Constructora Oruga</span></div>
            <div className="flex items-center gap-2 opacity-30 grayscale"><Bot size={24} /><span className="font-bold text-xl tracking-tighter">Socovesa Group</span></div>
            <div className="flex items-center gap-2 opacity-30 grayscale"><ShieldCheck size={24} /><span className="font-bold text-xl tracking-tighter">Besalco Corp</span></div>
          </React.Fragment>
        ))}
      </motion.div>
    </div>
  );
}

// ── TESTIMONIAL CAROUSEL ──
function TestimonialCard({ quote, author, role }: { quote: string, author: string, role: string }) {
  return (
    <div className="min-w-[300px] md:min-w-[400px] snap-center bg-[#111] border border-white/10 p-8 rounded-[2rem] flex flex-col justify-between">
      <div>
        <Quote className="text-emerald-500/30 mb-6" size={32} />
        <p className="text-lg font-medium text-neutral-300 leading-relaxed mb-8">"{quote}"</p>
      </div>
      <div>
        <h4 className="font-bold text-white">{author}</h4>
        <p className="text-sm text-neutral-500">{role}</p>
      </div>
    </div>
  );
}

// ── FAQ ACCORDION ──
function FaqAccordion({ q, a }: { q: string, a: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="border-b border-white/10">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex justify-between items-center py-6 text-left"
      >
        <span className="text-lg md:text-xl font-medium">{q}</span>
        <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.3 }}>
          <ChevronDown className="text-neutral-500" />
        </motion.div>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden text-neutral-400 leading-relaxed"
          >
            <p className="pb-6">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── MAIN LANDING ──
export default function HighEndLanding() {
  const { scrollYProgress } = useScroll();
  const heroY = useTransform(scrollYProgress, [0, 0.2], [0, 150]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0]);

  return (
    <div className="min-h-screen bg-[#050505] text-white selection:bg-[var(--bg-surface)]/20 font-sans overflow-x-hidden">
      <FloatingNav />

      {/* ── BACKGROUND MESH & EFFECTS ── */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden opacity-40">
        <div className="absolute top-[-10%] w-[800px] h-[800px] bg-emerald-500/10 blur-[120px] rounded-full mix-blend-screen" />
        <div className="absolute top-[20%] left-[-20%] w-[600px] h-[600px] bg-blue-500/10 blur-[120px] rounded-full mix-blend-screen" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[900px] h-[900px] bg-purple-500/10 blur-[150px] rounded-full mix-blend-screen" />
      </div>
      
      {/* Noise overlay para textura editorial */}
      <div
        className="fixed inset-0 pointer-events-none z-50 opacity-[0.03]"
        style={{ backgroundImage: 'url("https://grainy-gradients.vercel.app/noise.svg")' }}
      />

      {/* ── HERO SECTION ── */}
      <section className="relative min-h-[100dvh] flex flex-col items-center justify-center pt-32 pb-20 px-4 md:px-6 z-10">
        <motion.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="text-center flex flex-col items-center max-w-[900px] w-full"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: [0.32, 0.72, 0, 1] }}
            className="mb-8 px-4 py-1.5 rounded-full border border-white/10 bg-[var(--bg-surface)]/5 backdrop-blur-md flex items-center gap-2 w-fit mx-auto shadow-[0_0_30px_rgba(255,255,255,0.05)]"
          >
            <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-neutral-300">
              Vanguardia en Software ERP
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30, filter: "blur(12px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1.2, delay: 0.1, ease: [0.32, 0.72, 0, 1] }}
            className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.9] mb-8"
          >
            El Motor que Gana{" "}
            <span className="bg-gradient-to-br from-emerald-400 via-emerald-300 to-emerald-700 bg-clip-text text-transparent">
              Licitaciones.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 30, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1.2, delay: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="text-lg md:text-xl text-neutral-400 font-medium max-w-[700px] mx-auto mb-12 leading-relaxed"
          >
            Desde la adjudicación en Mercado Público hasta el último Estado de Pago. Automatización de nivel NASA para presupuestos y control de obra de extremo a extremo.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 0.3, ease: [0.32, 0.72, 0, 1] }}
            className="flex flex-col sm:flex-row items-center gap-4"
          >
            <MagneticButton href="/dashboard" primary>
              Descubre cómo Ganar Licitaciones
            </MagneticButton>
            <MagneticButton href="#ecosistema">Explorar Arquitectura</MagneticButton>
          </motion.div>
        </motion.div>

        {/* Hero Image / Dashboard Mockup with 3D Rotation */}
        <motion.div
          initial={{ opacity: 0, y: 150, rotateX: 15, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          transition={{ duration: 1.4, delay: 0.4, ease: [0.32, 0.72, 0, 1] }}
          className="relative mt-24 w-full max-w-[1100px] perspective-[2000px] z-20"
        >
          <TiltCard tiltAmount={10}>
          <BezelCard className="p-2 md:p-3 relative group">
            <div className="bg-neutral-900 relative overflow-hidden flex flex-col rounded-[calc(2rem-8px)] aspect-video">
              {/* Pseudo-Mockup since we might not have the image uploaded to vercel yet */}
              <div className="absolute inset-0 bg-gradient-to-br from-neutral-900 to-black flex flex-col">
                <div className="h-12 border-b border-white/5 flex items-center px-4 gap-4">
                  <div className="flex gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500/50" />
                    <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                    <div className="w-3 h-3 rounded-full bg-green-500/50" />
                  </div>
                  <div className="w-64 h-6 bg-[var(--bg-surface)]/5 rounded-md" />
                </div>
                <div className="flex-1 flex">
                  <div className="w-48 border-r border-white/5 p-4 hidden md:flex flex-col gap-4">
                    <div className="w-full h-8 bg-[var(--bg-surface)]/5 rounded-md" />
                    <div className="w-3/4 h-8 bg-[var(--bg-surface)]/5 rounded-md" />
                    <div className="w-5/6 h-8 bg-[var(--bg-surface)]/5 rounded-md" />
                  </div>
                  <div className="flex-1 p-8 grid grid-cols-3 gap-6">
                    <div className="col-span-3 md:col-span-2 h-48 bg-[var(--bg-surface)]/5 rounded-2xl border border-white/5" />
                    <div className="col-span-3 md:col-span-1 h-48 bg-[var(--bg-surface)]/5 rounded-2xl border border-white/5" />
                    <div className="col-span-3 h-64 bg-[var(--bg-surface)]/5 rounded-2xl border border-white/5" />
                  </div>
                </div>
              </div>
              
              {/* Optional overlay image if real screenshot is available */}
              <img
                src="/hero_dashboard.png"
                alt="Dashboard Mockup"
                className="absolute inset-0 w-full h-full object-cover opacity-60 mix-blend-screen"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            </div>
          </BezelCard>
          </TiltCard>
          <div className="absolute -bottom-20 left-1/2 -translate-x-1/2 w-full max-w-[80%] h-40 bg-emerald-500/20 blur-[100px] pointer-events-none -z-10" />
        </motion.div>
      </section>

      <InfiniteMarquee />

      {/* ── THE PAIN (AGITATION) ── */}
      <section id="problema" className="relative py-32 px-4 md:px-6 max-w-[900px] mx-auto text-center z-10">
        <motion.div {...FADE_UP}>
          <AlertTriangle size={48} className="mx-auto text-emerald-500 mb-8 opacity-80" strokeWidth={1} />
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter leading-[1.1] mb-8">
            Pierdes el <span className="text-emerald-500">40% de las licitaciones</span> por usar planillas Excel manuales.
          </h2>
          <p className="text-xl text-neutral-400 font-medium leading-relaxed max-w-[700px] mx-auto mb-16">
            Licitaciones rechazadas por falta de anexos. Presupuestos sin APUs dinámicos. Y cuando ganas, la Gantt nunca cuadra con tus estados de pago reales.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            {[
              { t: "Fuera del Proyecto", d: "Auditor IA de bases de Mercado Público para que nunca te declaren inadmisible." },
              { t: "Adentro del Proyecto", d: "Gantt sincronizada financieramente al avance. Generación de EDP automático." },
              { t: "Automatización NASA", d: "APUs que se arman solos. Motores de ingeniería integrados (RIC, NCh)." },
            ].map((p, i) => (
              <div key={i} className="bg-[var(--bg-surface)]/5 border border-white/10 p-6 rounded-2xl">
                <h4 className="font-bold text-white mb-2">{p.t}</h4>
                <p className="text-sm text-neutral-500">{p.d}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* ── THE ASYMMETRICAL BENTO GRID (ECOSISTEMA) ── */}
      <section id="ecosistema" className="relative py-32 px-4 md:px-6 max-w-[1200px] mx-auto z-10">
        <motion.div {...FADE_UP} className="mb-20">
          <div className="px-3 py-1 rounded-full bg-[var(--bg-surface)]/5 border border-white/10 w-fit mb-6">
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-neutral-400">
              Arquitectura del Sistema
            </span>
          </div>
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight max-w-[600px]">
            Un ecosistema unificado. <br />
            <span className="text-neutral-500">Cero planillas sueltas.</span>
          </h2>
        </motion.div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 auto-rows-[minmax(280px,auto)] gap-4 md:gap-6">
          
          {/* Card 1: Presupuestos (Large) */}
          <motion.div {...FADE_UP} className="md:col-span-8 md:row-span-2 h-full">
            <TiltCard tiltAmount={5} className="h-full">
            <BezelCard className="h-full group hover:shadow-[0_0_40px_rgba(255,255,255,0.05)]">
              <div className="p-10 flex flex-col h-full relative z-10">
                <div className="w-12 h-12 rounded-full bg-[var(--bg-surface)]/10 flex items-center justify-center mb-auto border border-white/10">
                  <Calculator size={20} className="text-white" />
                </div>
                <div className="mt-20">
                  <h3 className="text-2xl font-bold mb-3 tracking-tight">Presupuestos Invencibles</h3>
                  <p className="text-neutral-400 font-medium leading-relaxed max-w-[400px]">
                    Construye ofertas técnicas y económicas de altísima precisión. APUs que se arman solos con IA y se conectan a tu base de datos de materiales.
                  </p>
                </div>
              </div>
              <div className="absolute right-0 bottom-0 w-2/3 h-2/3 bg-gradient-to-tl from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            </BezelCard>
            </TiltCard>
          </motion.div>

          {/* Card 2: Licitaciones IA (Small Square) */}
          <motion.div {...FADE_UP} className="md:col-span-4 md:row-span-1 h-full">
            <TiltCard tiltAmount={10} className="h-full">
            <BezelCard className="h-full">
              <div className="p-8 flex flex-col h-full">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-6 border border-emerald-500/20">
                  <Bot size={18} />
                </div>
                <h3 className="text-xl font-bold mb-2 tracking-tight">Auditor de Bases IA</h3>
                <p className="text-sm text-neutral-400 font-medium leading-relaxed">
                  Lee las bases de licitación de Mercado Público en segundos y alerta sobre requisitos de capacidad económica para que nunca te declaren fuera de bases.
                </p>
              </div>
            </BezelCard>
            </TiltCard>
          </motion.div>

          {/* Card 3: Gantt y EDP (Small Square) */}
          <motion.div {...FADE_UP} className="md:col-span-4 md:row-span-1 h-full">
            <TiltCard tiltAmount={10} className="h-full">
            <BezelCard className="h-full">
              <div className="p-8 flex flex-col h-full">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center mb-6 border border-blue-500/20">
                  <CalendarRange size={18} />
                </div>
                <h3 className="text-xl font-bold mb-2 tracking-tight">Estados de Pago y Gantt</h3>
                <p className="text-sm text-neutral-400 font-medium leading-relaxed">
                  Generación automática de EDP matemáticamente encadenados al avance real de la Carta Gantt. Dile adiós a los descuadres financieros.
                </p>
              </div>
            </BezelCard>
            </TiltCard>
          </motion.div>

          {/* Card 4: RRHH & Asistencia (Wide) */}
          <motion.div {...FADE_UP} className="md:col-span-12 md:row-span-1 h-full">
            <TiltCard tiltAmount={3} className="h-full">
            <BezelCard className="h-full">
              <div className="p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 h-full">
                <div className="max-w-[500px]">
                  <div className="w-12 h-12 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center mb-6 border border-purple-500/20">
                    <Activity size={20} />
                  </div>
                  <h3 className="text-2xl font-bold mb-3 tracking-tight">Control Extremo a Extremo</h3>
                  <p className="text-neutral-400 font-medium leading-relaxed">
                    Tus jefes de obra reportan el avance físico desde terreno. Esa data fluye hasta la gerencia para actualizar el costo real vs presupuestado. Control de nivel NASA.
                  </p>
                </div>
                {/* Decorative Elements */}
                <div className="w-full md:w-auto flex-1 flex justify-end">
                  <div className="flex flex-col gap-3 w-full max-w-[300px]">
                    <div className="h-12 w-full bg-[var(--bg-surface)]/5 rounded-xl border border-white/10 flex items-center px-4 gap-3">
                      <Check size={14} className="text-emerald-400" />
                      <span className="text-xs font-bold">Avance Reportado: 12%</span>
                    </div>
                    <div className="h-12 w-full bg-[var(--bg-surface)]/5 rounded-xl border border-white/10 flex items-center px-4 gap-3 opacity-50 ml-4">
                      <HardHat size={14} className="text-neutral-400" />
                      <span className="text-xs font-bold">Cuadrilla: 14 operarios</span>
                    </div>
                  </div>
                </div>
              </div>
            </BezelCard>
            </TiltCard>
          </motion.div>
        </div>
      </section>

      {/* ── Z-AXIS CASCADE (INGENIERÍA) ── */}
      <section id="ingenieria" className="relative py-32 px-4 md:px-6 w-full z-10 overflow-hidden bg-black/50 border-y border-white/5">
        <div className="max-w-[1200px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-20">
          
          <motion.div {...FADE_UP} className="w-full lg:w-1/2">
            <div className="px-3 py-1 rounded-full bg-[var(--bg-surface)]/5 border border-white/10 w-fit mb-6">
              <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-neutral-400">
                Automatización Nivel NASA
              </span>
            </div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight mb-8">
              Calculadoras que arman presupuestos invencibles.
            </h2>
            <p className="text-lg text-neutral-400 font-medium leading-relaxed mb-10 max-w-[500px]">
              Tus ingenieros dejarán de pelear con Excel. Automatizamos el cálculo de materiales y cubicaciones cumpliendo estrictamente con la normativa chilena para que presentes la mejor oferta económica.
            </p>
            
            <div className="flex flex-col gap-6">
              {[
                { label: "Cálculo Eléctrico (RIC)", sub: "Alimentadores, caídas de tensión y canalizaciones." },
                { label: "Cálculo Sanitario (RIDAA)", sub: "Agua potable, alcantarillado e isométricas." },
                { label: "Mecánica de Suelos", sub: "Capacidad de carga, asentamientos y perfiles estratigráficos." },
              ].map((item, i) => (
                <div key={i} className="flex gap-4">
                  <div className="mt-1 w-6 h-6 rounded-full bg-[var(--bg-surface)]/10 flex items-center justify-center shrink-0 border border-white/10">
                    <Check size={10} className="text-white" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white mb-1">{item.label}</h4>
                    <p className="text-sm text-neutral-500 font-medium">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          <div className="w-full lg:w-1/2 relative h-[500px] flex items-center justify-center perspective-[1000px]">
            {/* Cards flotantes simulando la cascada en el eje Z */}
            {[
              { z: 0, rotate: -4, y: -40, x: -20, title: "Memoria Eléctrica RIC", label: "Aprobado SEC" },
              { z: 20, rotate: 2, y: 0, x: 20, title: "Diseño Sanitario RIDAA", label: "Cálculo UEA" },
              { z: 40, rotate: -2, y: 40, x: 0, title: "Sondeo de Suelos", label: "Terzaghi" },
            ].map((card, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: card.y + 50, rotateZ: 0 }}
                whileInView={{ opacity: 1, y: card.y, rotateZ: card.rotate, z: card.z }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 1, delay: i * 0.2, ease: [0.32, 0.72, 0, 1] }}
                className="absolute w-[300px] h-[200px] bg-[#111] border border-white/10 rounded-2xl p-6 shadow-2xl backdrop-blur-3xl group"
                style={{ transformStyle: "preserve-3d" }}
              >
                <TiltCard tiltAmount={15} className="w-full h-full flex flex-col justify-between">
                  <div>
                    <div className="w-8 h-8 rounded-full bg-[var(--bg-surface)]/5 border border-white/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-500">
                      <FileText size={14} />
                    </div>
                    <h5 className="font-bold text-lg">{card.title}</h5>
                  </div>
                  <div className="flex justify-between items-end">
                    <div className="h-2 w-24 bg-[var(--bg-surface)]/10 rounded-full" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded-md">
                      {card.label}
                    </span>
                  </div>
                </TiltCard>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS (DESIRE) ── */}
      <section className="relative py-32 overflow-hidden border-t border-white/5 z-10">
        <motion.div {...FADE_UP} className="px-4 md:px-6 max-w-[1200px] mx-auto mb-16">
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter">La industria ya cambió.</h2>
        </motion.div>
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-6 px-4 md:px-[max(1.5rem,calc((100vw-1200px)/2))] pb-8 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {[
            { q: "Aumentamos nuestra tasa de adjudicación un 40%. La IA nos evita errores tontos que antes nos dejaban fuera de bases.", a: "Roberto S.", r: "Gerente Comercial" },
            { q: "Al fin los presupuestos cuadran perfectamente con los estados de pago. Controlamos la caja como nunca antes.", a: "Andrea V.", r: "Jefa de Oficina Técnica" },
            { q: "Nuestros analistas preparan 3 veces más licitaciones al mes porque los APUs se generan en piloto automático.", a: "Felipe C.", r: "Gerente General" },
            { q: "Tener la Carta Gantt y la asistencia de terreno centralizada acabó con las sorpresas a fin de mes.", a: "Carlos M.", r: "Director de Proyectos" },
          ].map((t, i) => (
            <TestimonialCard key={i} quote={t.q} author={t.a} role={t.r} />
          ))}
        </div>
      </section>

      {/* ── FAQ (OBJECTIONS) ── */}
      <section className="relative py-32 px-4 md:px-6 max-w-[800px] mx-auto z-10 border-t border-white/5">
        <motion.div {...FADE_UP} className="mb-16 text-center">
          <h2 className="text-4xl md:text-5xl font-black tracking-tighter">Preguntas Frecuentes</h2>
        </motion.div>
        <motion.div {...FADE_UP} className="flex flex-col">
          {[
            { q: "¿Cómo me ayuda a ganar más licitaciones?", a: "Nuestra IA analiza las bases de licitación, extrae requisitos clave (como el K de contratación) y te genera una alerta para asegurar que tu oferta económica y técnica sea 100% admisible." },
            { q: "¿Los motores de cálculo se adaptan a la normativa de Mercado Público?", a: "Sí, todos los cálculos técnicos (RIC, RIDAA, NCh433) cumplen con la normativa chilena, lo que blinda tu propuesta técnica ante cualquier revisión." },
            { q: "¿Qué nivel de seguridad tienen mis datos de obra?", a: "Usamos bases de datos encriptadas (Firestore) con reglas de seguridad granulares. Tu competencia jamás verá tus precios unitarios ni tus márgenes." },
            { q: "¿Puedo vincular el software con Previred y el SII?", a: "Absolutamente. Exportamos en formatos compatibles con Previred e integramos con los XML del SII para el control de facturas." },
          ].map((f, i) => (
            <FaqAccordion key={i} q={f.q} a={f.a} />
          ))}
        </motion.div>
      </section>

      {/* ── PRICING CTA ── */}
      <section id="planes" className="relative py-40 px-4 md:px-6 max-w-[1000px] mx-auto text-center z-10 border-t border-white/5">
        <motion.div {...FADE_UP}>
          <div className="w-16 h-16 mx-auto rounded-full bg-[var(--bg-surface)]/10 flex items-center justify-center mb-8 shadow-[0_0_40px_rgba(255,255,255,0.1)] border border-white/20">
            <Globe2 size={24} className="text-white" />
          </div>
          <h2 className="text-5xl md:text-7xl font-black tracking-tighter leading-[0.9] mb-8">
            Gana tu próxima licitación hoy.
          </h2>
          <p className="text-xl text-neutral-400 font-medium max-w-[600px] mx-auto mb-12">
            Únete a las constructoras que usan automatización de nivel NASA para asegurar sus adjudicaciones y controlar la ejecución de extremo a extremo.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <MagneticButton href="/dashboard" primary className="px-10 py-5 text-base">
              Comenzar Gratis
            </MagneticButton>
            <span className="text-xs text-neutral-500 font-medium">Plan PRO desde $49/mes. Cancela cuando quieras.</span>
          </div>
        </motion.div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t border-white/10 py-12 px-6 bg-black z-10 relative">
        <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[var(--bg-surface)] flex items-center justify-center">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="black" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 22V2M4 12h16M20 22V2" />
              </svg>
            </div>
            <span className="font-bold text-sm tracking-tight text-white">ObraPro Chile</span>
          </div>
          <div className="flex gap-6 text-xs font-medium text-neutral-500">
            <Link href="/legal/terminos" className="hover:text-white transition-colors">Términos Legales</Link>
            <Link href="/privacidad" className="hover:text-white transition-colors">Privacidad</Link>
          </div>
          <p className="text-xs text-neutral-600">© 2026 ObraPro. Construido para la norma chilena.</p>
        </div>
      </footer>
    </div>
  );
}
