"use client"

import { motion } from "framer-motion"
import { ArrowRight, CheckCircle, HardHat } from "lucide-react"

const EASE = [0.25, 0.46, 0.45, 0.94] as const

const BULLETS = [
  "Sin costos de implementación ocultos",
  "Onboarding en menos de 48 horas",
  "Soporte en español con expertos en construcción",
]

export function FinalCTA() {
  return (
    <section
      className="relative py-32 px-4 overflow-hidden"
      style={{ background: "#1A1815" }}
    >
      {/* Foto de fondo (muy oscura) */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: "url('/assets/landing/hero-concrete-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center 60%",
        }}
      />

      {/* Blueprint grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(196,120,58,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(196,120,58,0.05) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Gradiente sobre la foto */}
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(160deg, rgba(26,24,21,0.96) 0%, rgba(26,24,21,0.88) 100%)",
        }}
      />

      {/* Cinta superior */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px]"
        style={{
          background: "repeating-linear-gradient(90deg, #C4783A 0px, #C4783A 28px, #1A1815 28px, #1A1815 56px)",
        }}
      />

      {/* Corner markers */}
      <div className="absolute top-6 left-6 pointer-events-none">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M2 22 L2 2 L22 2" stroke="#C4783A" strokeWidth="1.5" opacity="0.4" />
        </svg>
      </div>
      <div className="absolute top-6 right-6 pointer-events-none rotate-90">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M2 22 L2 2 L22 2" stroke="#C4783A" strokeWidth="1.5" opacity="0.4" />
        </svg>
      </div>

      <div className="relative z-10 mx-auto max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.85, ease: EASE }}
        >
          {/* Tag técnico */}
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="h-px w-16" style={{ background: "rgba(196,120,58,0.4)" }} />
            <span
              className="text-[9px] font-bold tracking-[0.3em] uppercase font-mono"
              style={{ color: "rgba(196,120,58,0.7)" }}
            >
              FASE FINAL · COMENZAR HOY
            </span>
            <div className="h-px w-16" style={{ background: "rgba(196,120,58,0.4)" }} />
          </div>

          <h2 className="text-4xl md:text-6xl font-black tracking-tight mb-7 leading-[1.04] text-[#C8BFB5]">
            El 80% de los sobrecostos
            <br className="hidden md:block" />
            ocurren por falta de
            <br className="hidden md:block" />
            <span style={{ color: "#C4783A" }}>control en terreno.</span>
          </h2>

          <p className="text-[18px] mb-10 max-w-2xl mx-auto" style={{ color: "rgba(200,191,181,0.55)" }}>
            Deja de adivinar tus márgenes. Centraliza, controla y proyecta con precisión ingenieril.
          </p>

          {/* Bullets */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 mb-12">
            {BULLETS.map((b) => (
              <div key={b} className="flex items-center gap-2 text-[13px]" style={{ color: "rgba(200,191,181,0.45)" }}>
                <CheckCircle size={14} style={{ color: "#8B7A65" }} />
                <span>{b}</span>
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => window.dispatchEvent(new Event("openDemoModal"))}
              className="group inline-flex items-center justify-center gap-3 text-[16px] font-bold px-10 py-4 transition-all duration-300 hover:brightness-110 active:scale-[0.98] rounded-none"
              style={{
                background: "#C4783A",
                color: "#1A1815",
                boxShadow: "0 8px 40px rgba(196,120,58,0.2)",
              }}
            >
              <HardHat size={18} />
              <span>Solicitar Demo VIP</span>
              <ArrowRight
                size={17}
                strokeWidth={2.5}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </button>

            <a
              href="/login"
              className="inline-flex items-center justify-center gap-2 text-[14px] font-semibold px-8 py-4 transition-all duration-300 hover:bg-[#C8BFB5]/10 rounded-none"
              style={{
                background: "rgba(200,191,181,0.06)",
                border: "1px solid rgba(200,191,181,0.15)",
                color: "rgba(200,191,181,0.7)",
              }}
            >
              Acceso Empresas
            </a>
          </div>

          {/* REF técnico */}
          <p
            className="mt-10 text-[10px] font-mono tracking-[0.15em] uppercase"
            style={{ color: "rgba(200,191,181,0.15)" }}
          >
            ObraPro Chile · Sistema ERP Construcción · Normativa NCh · RIC · Ley 21.643
          </p>
        </motion.div>
      </div>
    </section>
  )
}
