"use client"

import { motion, useReducedMotion } from "framer-motion"
import { TrendingDown, Timer, ShieldCheck, HardHat } from "lucide-react"

const EASE = [0.25, 0.46, 0.45, 0.94] as const

const METRICS = [
  {
    icon: TrendingDown,
    value: "−18%",
    label: "Desviación presupuestaria",
    sub: "Promedio primer semestre de uso",
    color: "#8B7A65",
    tag: "CONTROL FINANCIERO",
  },
  {
    icon: Timer,
    value: "2×",
    label: "Cierre mensual más rápido",
    sub: "EDP + remuneraciones integradas",
    color: "#8B7A65",
    tag: "PRODUCTIVIDAD",
  },
  {
    icon: ShieldCheck,
    value: "100%",
    label: "Normativa chilena",
    sub: "NCh · RIC · RIDAA · DS66 · Ley Karin",
    color: "#C4783A",
    tag: "CUMPLIMIENTO",
  },
  {
    icon: HardHat,
    value: "+200",
    label: "Constructoras activas",
    sub: "Proyectos controlados en Chile",
    color: "#C4783A",
    tag: "INDUSTRIA",
  },
]

export function MetricsStrip() {
  const reduce = useReducedMotion()

  return (
    <section
      className="py-16 px-4 relative overflow-hidden"
      style={{ background: "#2D2926" }} // Medium concrete
    >
      {/* Línea superior estilo plano */}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{ background: "linear-gradient(to right, transparent, rgba(196,120,58,0.4), transparent)" }}
      />
      <div
        className="absolute bottom-0 left-0 right-0 h-px"
        style={{ background: "linear-gradient(to right, transparent, rgba(196,120,58,0.2), transparent)" }}
      />

      {/* Grid blueprint */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          backgroundImage: "linear-gradient(rgba(196,120,58,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(196,120,58,0.05) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px" style={{ background: "rgba(200,191,181,0.06)" }}>
          {METRICS.map((m, i) => (
            <motion.div
              key={m.label}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, ease: EASE, delay: i * 0.07 }}
              className="group flex flex-col p-8 transition-colors duration-300 rounded-none"
              style={{ background: "#2D2926" }}
            >
              {/* Tag técnico */}
              <span
                className="text-[9px] font-bold tracking-[0.22em] uppercase mb-4 font-mono"
                style={{ color: "rgba(200,191,181,0.25)" }}
              >
                {m.tag}
              </span>

              {/* Valor */}
              <div
                className="text-5xl font-black mb-2 leading-none"
                style={{ color: m.color }}
              >
                {m.value}
              </div>

              {/* Label */}
              <div className="text-[14px] font-bold mb-1.5 text-[#C8BFB5]">
                {m.label}
              </div>

              {/* Sub */}
              <div className="text-[12px] leading-relaxed" style={{ color: "rgba(200,191,181,0.35)" }}>
                {m.sub}
              </div>

              {/* Borde inferior activo al hover */}
              <div
                className="mt-5 h-0.5 w-8 transition-all duration-500 group-hover:w-full"
                style={{ background: m.color }}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
