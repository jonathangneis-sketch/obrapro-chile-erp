"use client"

import { useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { Play, ArrowRight, Activity, ShieldCheck, Cpu } from "lucide-react"
import { DemoModal } from "./DemoModal"
import Image from "next/image"

// ── Design System — Editorial / Ingeniería (Dark Tech) ─────────
const D = {
  bg: "var(--bg-base)",
  surface: "var(--bg-surface)",
  border: "var(--border-default)",
  borderStrong: "var(--border-strong)",
  textPri: "var(--text-primary)",
  textSec: "var(--text-secondary)",
  textMut: "var(--text-muted)",
  primary: "var(--primary)",
  primaryDark: "var(--primary-hover)",
  accent: "var(--accent)",
  accentSoft: "var(--accent-muted)",
}

const EASE_CUSTOM = [0.32, 0.72, 0, 1] as const

function BlueprintGrid({ tint = "var(--primary)", opacity = 0.08 }: { tint?: string; opacity?: number }) {
  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        backgroundImage: `linear-gradient(color-mix(in srgb, ${tint} ${opacity * 100}%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, ${tint} ${opacity * 100}%, transparent) 1px, transparent 1px)`,
        backgroundSize: "40px 40px",
        maskImage: "linear-gradient(to bottom, black 20%, transparent 80%)",
      }}
    />
  )
}

export function Hero() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false)
  const reduce = useReducedMotion()

  return (
    <section
      className="relative flex flex-col justify-center px-4 overflow-hidden min-h-[100dvh]"
      style={{ background: D.bg }}
    >
      <BlueprintGrid opacity={0.06} />
      {/* Background contextual photo */}
      <div className="absolute inset-0 z-0 opacity-[0.06] pointer-events-none mix-blend-luminosity">
        <Image src="https://images.unsplash.com/photo-1541888081600-0196238382d5?q=80&w=2000&auto=format&fit=crop" alt="Construcci�n" fill className="object-cover" />
      </div>
      
      {/* Dynamic Ambient Glows */}
      <motion.div
        animate={{ opacity: [0.3, 0.5, 0.3], scale: [1, 1.05, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        className="absolute top-[-10%] right-[-5%] w-[800px] h-[800px] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, color-mix(in srgb, ${D.primary} 15%, transparent) 0%, transparent 60%)`,
        }}
      />
      <motion.div
        animate={{ opacity: [0.2, 0.4, 0.2], scale: [1, 1.1, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: "linear", delay: 1 }}
        className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, color-mix(in srgb, ${D.accent} 12%, transparent) 0%, transparent 60%)`,
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl w-full pt-32 pb-20 flex flex-col items-center text-center">
        
        {/* Badge */}
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE_CUSTOM }}
        >
          <div
            className="mb-8 inline-flex items-center gap-2 px-4 py-1.5 rounded-full border backdrop-blur-md"
            style={{ borderColor: D.border, background: "color-mix(in srgb, var(--bg-surface) 40%, transparent)" }}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ background: D.accent }}></span>
              <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: D.accent }}></span>
            </span>
            <span
              className="text-[11px] uppercase tracking-[0.2em] font-bold"
              style={{ color: D.textPri }}
            >
              ERP Next-Gen
            </span>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_CUSTOM, delay: 0.1 }}
          className="text-4xl md:text-6xl lg:text-[5rem] font-extrabold tracking-tight mb-6 leading-[1.05]"
          style={{ color: D.textPri }}
        >
          Control total de tu obra. <br className="hidden md:block" />
          <span style={{ color: D.textSec }} className="inline-block mt-2">Cero desviaciones.</span>
        </motion.h1>

        {/* Subheadline (ROI Focused) */}
        <motion.p
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_CUSTOM, delay: 0.2 }}
          className="text-[17px] md:text-[20px] mb-10 max-w-[60ch] leading-relaxed mx-auto font-medium"
          style={{ color: D.textMut }}
        >
          Centraliza presupuestos, programación y pagos en tiempo real. 
          <span style={{ color: D.textPri }}> Reduce las desviaciones financieras y acelera los cierres de mes.</span>
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_CUSTOM, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center gap-5 justify-center w-full"
        >
          <button
            onClick={() => setIsDemoModalOpen(true)}
            className="group relative inline-flex items-center justify-between gap-4 text-[15px] font-semibold pl-8 pr-2 py-2 rounded-full overflow-hidden transition-all duration-300 active:scale-[0.98] w-full sm:w-auto hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]"
            style={{ background: D.textPri, color: D.bg }}
          >
            <span>Solicitar Demo VIP</span>
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1"
              style={{ background: "color-mix(in srgb, var(--bg-base) 15%, transparent)" }}
            >
              <ArrowRight size={16} strokeWidth={2.5} />
            </div>
          </button>
          
          <button 
            className="group inline-flex items-center gap-3 text-[15px] font-semibold px-6 py-3 rounded-full transition-all duration-300 border"
            style={{ borderColor: D.border, color: D.textPri, background: "transparent" }}
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center border transition-colors duration-300" style={{ borderColor: D.border, background: D.surface }}>
              <Play size={12} className="ml-0.5" style={{ fill: D.textPri }} />
            </div>
            Ver producto en 60s
          </button>
        </motion.div>

        {/* Micro-benefits */}
        <motion.div 
          initial={reduce ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.6 }}
          className="mt-12 flex items-center justify-center gap-8 text-[13px] font-medium"
          style={{ color: D.textMut }}
        >
          <div className="flex items-center gap-2">
            <Activity size={14} style={{ color: D.accent }} />
            <span>ROI Medible</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} style={{ color: D.primary }} />
            <span>Normativa NCh 1156</span>
          </div>
          <div className="flex items-center gap-2 hidden sm:flex">
            <Cpu size={14} style={{ color: D.textPri }} />
            <span>Integración nativa</span>
          </div>
        </motion.div>

        {/* Dashboard Mockup (Double-Bezel Glassmorphism) */}
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: EASE_CUSTOM, delay: 0.4 }}
          className="mt-20 w-full relative perspective-1000"
        >
          <div 
            className="rounded-[2rem] p-3 transition-transform duration-700 hover:rotate-x-2"
            style={{ 
              background: `linear-gradient(145deg, color-mix(in srgb, ${D.surface} 80%, transparent), color-mix(in srgb, ${D.bg} 40%, transparent))`,
              border: `1px solid color-mix(in srgb, ${D.border} 50%, transparent)`,
              boxShadow: "0 24px 64px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)",
              backdropFilter: "blur(20px)"
            }}
          >
            <div className="overflow-hidden rounded-[1.25rem] border relative group" style={{ borderColor: D.borderStrong, background: D.bg }}>
              {/* Shine effect */}
              <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-tr from-transparent via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-1000 transform -translate-x-full group-hover:translate-x-full" />
              
              <div className="relative aspect-[16/9] w-full flex items-center justify-center bg-black/50">
                {/* Fallback wireframe */}
                <div className="absolute inset-0 flex flex-col p-4 opacity-30">
                  <div className="h-8 border-b mb-4 flex items-center gap-2" style={{ borderColor: D.border }}>
                    <div className="w-3 h-3 rounded-full bg-red-500/50" />
                    <div className="w-3 h-3 rounded-full bg-yellow-500/50" />
                    <div className="w-3 h-3 rounded-full bg-green-500/50" />
                  </div>
                  <div className="flex gap-4 h-full">
                    <div className="w-48 rounded-lg" style={{ background: D.surface }} />
                    <div className="flex-1 rounded-lg" style={{ background: D.surface }} />
                  </div>
                </div>

                <Image
                  src="/assets/landing/dashboard-preview@2x.avif"
                  alt="ObraPro Interface"
                  fill
                  className="object-cover relative z-10 opacity-0 transition-opacity duration-700"
                  onLoadingComplete={(img) => img.classList.remove('opacity-0')}
                  priority
                />
              </div>
            </div>
          </div>
        </motion.div>

      </div>

      <DemoModal isOpen={isDemoModalOpen} onClose={() => setIsDemoModalOpen(false)} />
    </section>
  )
}

