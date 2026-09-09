"use client"

import { motion, useReducedMotion } from "framer-motion"

const EASE = [0.25, 0.46, 0.45, 0.94] as const

// Logos as stylized text (no real SVGs needed)
const LOGOS = [
  { name: "CONSTRUMAX", style: "font-black tracking-tighter" },
  { name: "INGEARQ", style: "font-bold tracking-wide" },
  { name: "GEBCO · OBRAS", style: "font-semibold tracking-tight" },
  { name: "TERRATECH", style: "font-black" },
  { name: "ANDESCORP", style: "font-bold tracking-widest text-[11px]" },
  { name: "EDIFICACIONES SUR", style: "font-semibold tracking-tight text-[11px]" },
  { name: "VIAL & ASOCIADOS", style: "font-bold tracking-tight text-[11px]" },
  { name: "PROURBAN", style: "font-black tracking-tight" },
  { name: "CIMIENTO SA", style: "font-semibold" },
  { name: "MASTEROBRA", style: "font-black tracking-wide" },
]

const TESTIMONIALS = [
  {
    quote: "Redujimos nuestras desviaciones presupuestarias en un 18% el primer semestre. Los cierres de mes ahora toman la mitad del tiempo.",
    metric: "−18% desviación",
    metricColor: "#8B7A65", // hierro
    name: "Carlos Romero",
    role: "Gerente de Finanzas",
    company: "Construmax",
    initials: "CR",
  },
  {
    quote: "Los motores de cálculo normativo (RIC y RIDAA) nos ahorran horas de trabajo en cada memoria técnica. El auditor de licitaciones es invaluable.",
    metric: "3× más rápido",
    metricColor: "#8B7A65", // hierro
    name: "Andrea Muñoz",
    role: "Jefa de Ingeniería",
    company: "Terratech Obras",
    initials: "AM",
  },
  {
    quote: "El portal de trabajadores y Ley Karin nos ha dado tranquilidad total en el área de RRHH. La asistencia QR en terreno funciona perfecto.",
    metric: "100% Ley Karin",
    metricColor: "#C4783A", // rust
    name: "Roberto Fuentes",
    role: "Gerente General",
    company: "Andescorp",
    initials: "RF",
  },
]

export function SocialProof() {
  const reduce = useReducedMotion()
  // Duplicate logos for seamless loop
  const logoSet = [...LOGOS, ...LOGOS]

  return (
    <section
      className="py-24 overflow-hidden"
      style={{
        background: "#C8BFB5", // light cement
        borderTop: "1px solid rgba(26,24,21,0.06)",
        borderBottom: "1px solid rgba(26,24,21,0.06)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4">

        {/* Label */}
        <motion.p
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center text-[11.5px] font-bold tracking-[0.2em] uppercase mb-12"
          style={{ color: "#8B7A65" }}
        >
          Confianza de líderes en construcción
        </motion.p>

        {/* Logo scroll strip */}
        <div
          className="overflow-hidden mb-24"
          style={{
            maskImage: "linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)",
          }}
        >
          <div
            className="flex whitespace-nowrap"
            style={{
              animation: "scroll-logos 28s linear infinite",
              width: "max-content",
            }}
          >
            {logoSet.map((logo, i) => (
              <div
                key={`${logo.name}-${i}`}
                className={`inline-flex mx-10 items-center justify-center h-9 opacity-35 hover:opacity-80 transition-opacity duration-300 cursor-default select-none ${logo.style}`}
                style={{ color: "#1A1815", fontSize: "13px", minWidth: "max-content" }}
              >
                {logo.name}
              </div>
            ))}
          </div>
        </div>

        {/* Testimonials grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t, i) => (
            <motion.div
              key={t.name}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.65, ease: EASE, delay: i * 0.1 }}
              className="flex flex-col p-7 rounded-none" // sharp corners for brutalism
              style={{
                background: "#E8E2DA", // slightly lighter than base cement
                border: "1px solid rgba(26,24,21,0.08)",
                boxShadow: "4px 4px 0 rgba(26,24,21,0.05)",
              }}
            >
              {/* Metric highlight */}
              <div
                className="inline-flex items-center gap-2 mb-5 px-3 py-1.5 rounded-none self-start text-[12px] font-bold"
                style={{
                  background: `${t.metricColor}18`,
                  color: t.metricColor,
                  border: `1px solid ${t.metricColor}30`,
                }}
              >
                {t.metric}
              </div>

              {/* Quote */}
              <blockquote
                className="text-[15px] leading-relaxed mb-6 flex-1"
                style={{ color: "#2D2926" }}
              >
                &quot;{t.quote}&quot;
              </blockquote>

              {/* Author */}
              <figcaption className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-none flex items-center justify-center text-[12px] font-bold text-[#C8BFB5]"
                  style={{ background: "#1A1815" }}
                >
                  {t.initials}
                </div>
                <div>
                  <div className="text-[14px] font-semibold" style={{ color: "#1A1815" }}>
                    {t.name}
                  </div>
                  <div className="text-[12.5px]" style={{ color: "rgba(26,24,21,0.6)" }}>
                    {t.role}, {t.company}
                  </div>
                </div>
              </figcaption>
            </motion.div>
          ))}
        </div>

      </div>

      <style>{`
        @keyframes scroll-logos {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  )
}
