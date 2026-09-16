"use client"

import { motion, useReducedMotion } from "framer-motion"
import { Rocket, Users, Headphones } from "lucide-react"

const EASE = [0.25, 0.46, 0.45, 0.94] as const

// Módulos reales del sistema — no son clientes, es la cobertura del producto
const CAPABILITIES = [
  { name: "ESTUDIO", style: "font-black tracking-tighter" },
  { name: "APU", style: "font-bold tracking-wide" },
  { name: "LICITACIONES", style: "font-semibold tracking-tight" },
  { name: "CUBICACIÓN", style: "font-black" },
  { name: "INGENIERÍA", style: "font-bold tracking-widest text-[11px]" },
  { name: "OBRA Y TERRENO", style: "font-semibold tracking-tight text-[11px]" },
  { name: "RRHH", style: "font-bold tracking-tight text-[11px]" },
  { name: "FINANZAS", style: "font-black tracking-tight" },
  { name: "ABASTECIMIENTO", style: "font-semibold" },
  { name: "ACTIVOS", style: "font-black tracking-wide" },
  { name: "REPORTES Y BI", style: "font-bold tracking-tight" },
  { name: "SII", style: "font-black tracking-widest text-[11px]" },
]

// Beneficios reales de sumarse ahora, en acceso anticipado — sin nombres ni
// empresas inventadas. Nada de esto es una cifra o un resultado de un
// cliente: es lo que se ofrece a quien entra en esta etapa.
const BENEFITS = [
  {
    icon: Rocket,
    accentColor: "#6B7280",
    title: "Acceso anticipado",
    body: "Sé una de las primeras constructoras en Chile en operar con ObraPro, antes del lanzamiento comercial general.",
  },
  {
    icon: Users,
    accentColor: "#6B7280",
    title: "El sistema se construye contigo",
    body: "Lo que falta por afinar se prioriza según necesidades reales de obra, no según un roadmap genérico.",
  },
  {
    icon: Headphones,
    accentColor: "#FF6B2B",
    title: "Soporte directo con el equipo",
    body: "Hablas con quienes construyen el sistema, no con un ticket en una cola de soporte.",
  },
]

export function SocialProof() {
  const reduce = useReducedMotion()
  // Duplicar para el loop continuo
  const capabilitySet = [...CAPABILITIES, ...CAPABILITIES]

  return (
    <section
      className="py-24 overflow-hidden"
      style={{
        background: "#111827", // dark background
        borderTop: "1px solid rgba(255,255,255,0.06)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4">


        {/* Capability scroll strip */}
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
            {capabilitySet.map((cap, i) => (
              <div
                key={`${cap.name}-${i}`}
                className={`inline-flex mx-10 items-center justify-center h-9 opacity-35 hover:opacity-80 transition-opacity duration-300 cursor-default select-none ${cap.style}`}
                style={{ color: "#F4F6F9", fontSize: "13px", minWidth: "max-content" }}
              >
                {cap.name}
              </div>
            ))}
          </div>
        </div>

        {/* Beneficios de acceso anticipado */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {BENEFITS.map((b, i) => (
            <motion.div
              key={b.title}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.65, ease: EASE, delay: i * 0.1 }}
              className="flex flex-col p-7 rounded-2xl"
              style={{
                background: i === 2
                  ? "rgba(255,107,43,0.06)"
                  : "rgba(255,255,255,0.04)",
                border: i === 2
                  ? "1px solid rgba(255,107,43,0.2)"
                  : "1px solid rgba(255,255,255,0.08)",
              }}
            >
              {/* Icono */}
              <div
                className="inline-flex items-center justify-center w-10 h-10 mb-5 rounded-2xl self-start"
                style={{
                  background: `${b.accentColor}15`,
                  border: `1px solid ${b.accentColor}25`,
                }}
              >
                <b.icon size={18} style={{ color: b.accentColor }} strokeWidth={2.25} />
              </div>

              {/* Título */}
              <div className="text-[15px] font-bold mb-2" style={{ color: "#F1F5F9" }}>
                {b.title}
              </div>

              {/* Cuerpo */}
              <div className="text-[13.5px] leading-relaxed" style={{ color: "rgba(148,163,184,0.85)" }}>
                {b.body}
              </div>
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
