"use client"

import { motion, useReducedMotion } from "framer-motion"
import { CheckCircle2, Zap, ShieldAlert, Users, Building2 } from "lucide-react"

const D = {
  bg: "var(--bg-base)",
  surface: "var(--bg-surface)",
  border: "var(--border-default)",
  borderStrong: "var(--border-strong)",
  textPri: "var(--text-primary)",
  textSec: "var(--text-secondary)",
  textMut: "var(--text-muted)",
  primary: "var(--primary)",
  accent: "var(--accent)",
}

const PLANS = [
  {
    name: "Plan Piloto",
    badge: "Arranque",
    description: "Estandariza tu primera obra y olvídate de los Excel desactualizados.",
    price: "Cotizar",
    features: [
      "Hasta 3 usuarios administradores",
      "5 usuarios de terreno (App móvil)",
      "1 a 3 obras simultáneas",
      "Estudio y Propuesta (Cubicación y APU)",
      "Ingeniería y Normativa básica (RIC, NCh)",
      "Configuración en menos de 24 hrs",
    ],
    icon: <Zap size={24} style={{ color: D.textPri }} />,
    highlighted: false,
    buttonText: "Comenzar piloto",
  },
  {
    name: "Plan Profesional",
    badge: "Más Elegido",
    description: "Conecta la oficina con la obra. Cierres a tiempo y control de subcontratos.",
    price: "Cotizar",
    features: [
      "Hasta 10 usuarios administradores",
      "Usuarios de terreno ilimitados",
      "Obras activas ilimitadas",
      "Control de Ejecución completo",
      "Administración y Finanzas (EDP, Flujo)",
      "Alertas tempranas de desviación",
    ],
    icon: <Building2 size={24} style={{ color: D.accent }} />,
    highlighted: true,
    buttonText: "Solicitar demo pro",
  },
  {
    name: "Corporativo",
    badge: "Enterprise",
    description: "Máxima escalabilidad, cumplimiento normativo automatizado y seguridad.",
    price: "A medida",
    features: [
      "Usuarios ilimitados",
      "Obras activas ilimitadas",
      "Bases de datos aisladas y dedicadas",
      "Integración API (SAP, Softland, SII)",
      "SLA garantizado y ejecutivo de cuenta",
      "Onboarding presencial de equipos",
    ],
    icon: <ShieldAlert size={24} style={{ color: D.primary }} />,
    highlighted: false,
    buttonText: "Contactar ventas",
  },
]

export function Pricing() {
  const reduce = useReducedMotion()

  return (
    <section className="relative py-32 px-4 overflow-hidden" style={{ background: D.bg }}>
      {/* Background ambient */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-px" style={{ background: `linear-gradient(90deg, transparent, ${D.border}, transparent)` }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full opacity-20 pointer-events-none blur-[120px]" style={{ background: D.primary }} />

      <div className="relative z-10 mx-auto max-w-7xl">
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6 }}
          className="text-center mb-20 max-w-3xl mx-auto"
        >
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6" style={{ color: D.textPri }}>
            Inversión escalable. <br className="hidden md:block" />
            <span style={{ color: D.textSec }}>ROI desde el primer Estado de Pago.</span>
          </h2>
          <p className="text-[17px] leading-relaxed" style={{ color: D.textMut }}>
            Olvídate de implementaciones de 6 meses y cobros ocultos. Diseñamos un modelo SaaS que crece junto con la complejidad de tus proyectos constructivos.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {PLANS.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.6, delay: i * 0.15 }}
              className={`relative flex flex-col p-[1px] rounded-[2rem] overflow-hidden transition-transform duration-500 hover:-translate-y-2 ${plan.highlighted ? 'z-10' : 'z-0 mt-0 md:mt-8'}`}
              style={{
                background: plan.highlighted 
                  ? `linear-gradient(135deg, ${D.accent}, ${D.primary})` 
                  : `linear-gradient(180deg, ${D.borderStrong}, transparent)`,
                boxShadow: plan.highlighted ? "0 32px 64px rgba(0,0,0,0.5)" : "0 12px 32px rgba(0,0,0,0.2)"
              }}
            >
              <div 
                className="relative h-full flex flex-col p-8 md:p-10 rounded-[calc(2rem-1px)]"
                style={{ 
                  background: plan.highlighted ? "var(--bg-base)" : "var(--bg-surface)",
                  backdropFilter: "blur(20px)"
                }}
              >
                {/* Glow behind highlighted */}
                {plan.highlighted && (
                  <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: `radial-gradient(circle at top right, ${D.accent}, transparent 70%)` }} />
                )}

                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center border" style={{ background: "color-mix(in srgb, var(--bg-surface) 50%, transparent)", borderColor: D.border }}>
                    {plan.icon}
                  </div>
                  <span 
                    className="text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border"
                    style={{ 
                      color: plan.highlighted ? D.accent : D.textPri, 
                      borderColor: plan.highlighted ? "color-mix(in srgb, var(--accent) 30%, transparent)" : D.border,
                      background: plan.highlighted ? "color-mix(in srgb, var(--accent) 10%, transparent)" : "transparent"
                    }}
                  >
                    {plan.badge}
                  </span>
                </div>

                <h3 className="text-2xl font-bold mb-2" style={{ color: D.textPri }}>{plan.name}</h3>
                <p className="text-[14px] leading-relaxed min-h-[60px] mb-8" style={{ color: D.textMut }}>{plan.description}</p>
                
                <div className="mb-8">
                  <span className="text-4xl font-extrabold tracking-tight" style={{ color: D.textPri }}>{plan.price}</span>
                  {plan.price !== "A medida" && <span className="text-[15px] font-medium ml-2" style={{ color: D.textMut }}>/ mensual</span>}
                </div>

                <button
                  className="w-full py-3.5 rounded-full text-[14px] font-bold transition-all duration-300 active:scale-[0.98] mb-10 border"
                  style={{ 
                    background: plan.highlighted ? D.textPri : "transparent",
                    color: plan.highlighted ? D.bg : D.textPri,
                    borderColor: plan.highlighted ? D.textPri : D.border,
                  }}
                >
                  {plan.buttonText}
                </button>

                <ul className="space-y-4 mt-auto">
                  {plan.features.map((feature, j) => (
                    <li key={j} className="flex items-start gap-3">
                      <CheckCircle2 size={18} className="shrink-0 mt-0.5" style={{ color: plan.highlighted ? D.accent : D.primary }} />
                      <span className="text-[14px] leading-snug" style={{ color: D.textSec }}>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
