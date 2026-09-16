"use client"

import { motion, useReducedMotion } from "framer-motion"
import { TrendingDown, Timer, ShieldCheck, HardHat } from "lucide-react"

const EASE = [0.25, 0.46, 0.45, 0.94] as const

const METRICS = [
  {
    icon: TrendingDown,
    value: "En vivo",
    label: "Control presupuestario por partida",
    sub: "Compara presupuesto vs. gasto real, automático",
    color: "#6B7280",
    accentBg: "rgba(107,114,128,0.08)",
  },
  {
    icon: Timer,
    value: "1 flujo",
    label: "EDP y remuneraciones integradas",
    sub: "Sin duplicar datos entre planillas",
    color: "#6B7280",
    accentBg: "rgba(107,114,128,0.08)",
  },
  {
    icon: ShieldCheck,
    value: "Nativo",
    label: "Normativa chilena incorporada",
    sub: "NCh433 · RIC · RIDAA · DS66 · Ley Karin",
    color: "#FF6B2B",
    accentBg: "rgba(255,107,43,0.08)",
  },
  {
    icon: HardHat,
    value: "Llave en mano",
    label: "De la primera partida a la entrega",
    sub: "Estudio, obra, RRHH y finanzas en un sistema",
    color: "#FF6B2B",
    accentBg: "rgba(255,107,43,0.08)",
  },
]

export function MetricsStrip() {
  const reduce = useReducedMotion()

  return (
    <section
      className="py-16 px-4 relative overflow-hidden"
      style={{ background: "#161C2A" }} // azul-grafito coherente con tema oscuro
    >
      {/* Línea superior con gradiente naranja */}
      <div
        className="absolute top-0 left-0 right-0 h-px"
        style={{ background: "linear-gradient(to right, transparent, rgba(255,107,43,0.5), transparent)" }}
      />
      <div
        className="absolute bottom-0 left-0 right-0 h-px"
        style={{ background: "linear-gradient(to right, transparent, rgba(255,255,255,0.06), transparent)" }}
      />

      {/* Grid blueprint */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: "linear-gradient(rgba(255,107,43,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,107,43,0.03) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px" style={{ background: "rgba(255,255,255,0.04)" }}>
          {METRICS.map((m, i) => (
            <motion.div
              key={m.label}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, ease: EASE, delay: i * 0.07 }}
              className="group flex flex-col p-8 transition-colors duration-300"
              style={{ background: "#161C2A" }}
            >
              {/* Icono */}
              <div
                className="inline-flex items-center justify-center w-9 h-9 mb-5 rounded-xl"
                style={{ background: m.accentBg, color: m.color }}
              >
                <m.icon size={16} strokeWidth={1.8} />
              </div>

              {/* Valor — el foco visual */}
              <div
                className="text-3xl font-black mb-2 leading-none font-mono"
                style={{ color: m.color }}
              >
                {m.value}
              </div>

              {/* Label */}
              <div className="text-[14px] font-bold mb-1.5" style={{ color: "#E2E8F0" }}>
                {m.label}
              </div>

              {/* Sub */}
              <div className="text-[12px] leading-relaxed" style={{ color: "rgba(148,163,184,0.7)" }}>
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
