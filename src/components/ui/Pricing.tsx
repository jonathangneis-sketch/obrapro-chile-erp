"use client"

import { useState } from "react"
import { motion, useReducedMotion, AnimatePresence } from "framer-motion"
import { Check, Info } from "lucide-react"

const D = {
  bg: "#1A1815",
  surface: "#2D2926",
  border: "rgba(200,191,181,0.1)",
  textPri: "#C8BFB5",
  textMut: "#8B7A65",
  accent: "#C4783A",
  primary: "#C8BFB5",
}

const PRICING_PLANS = [
  {
    name: "Piloto",
    monthlyPrice: "2.5",
    annualPrice: "2",
    desc: "Para obras pequeñas buscando orden inicial.",
    features: [
      { text: "1 Proyecto activo", tooltip: "Puedes archivar proyectos pasados sin costo." },
      { text: "Hasta 3 usuarios", tooltip: "Administrador, Jefe de Obra y Finanzas." },
      { text: "Control de APU básico", tooltip: "Creación y seguimiento de Análisis de Precios Unitarios." },
      { text: "Soporte por email", tooltip: "Respuesta en 24-48 horas hábiles." }
    ]
  },
  {
    name: "Profesional",
    monthlyPrice: "4.5",
    annualPrice: "3.5",
    desc: "Para constructoras en crecimiento con múltiples frentes.",
    isPopular: true,
    features: [
      { text: "Proyectos ilimitados", tooltip: "Sin límite de obras activas simultáneas." },
      { text: "Hasta 15 usuarios", tooltip: "Control granular de permisos por rol." },
      { text: "Estados de Pago automáticos", tooltip: "Generación de EDP en un clic con firmás digitales." },
      { text: "Sincronización SII (Facturas)", tooltip: "Descarga automática de DTEs de compras." },
      { text: "Soporte prioritario", tooltip: "Soporte por chat en app. Respuesta < 2 horas." }
    ]
  },
  {
    name: "Corporativo",
    monthlyPrice: "12",
    annualPrice: "9.5",
    desc: "Plataforma completa para control gerencial y conectividad.",
    features: [
      { text: "Usuarios ilimitados", tooltip: "Sin restricciones de licencias." },
      { text: "Integración API (SAP, Softland)", tooltip: "Conecta ObraPro con tu ecosistema actual." },
      { text: "Cumplimiento normativo avanzado", tooltip: "Motores de cálculo para NCh y RIC integrados." },
      { text: "Business Intelligence", tooltip: "Dashboards gerenciales multiplataforma y reportes a medida." },
      { text: "Customer Success Manager", tooltip: "Un ingeniero dedicado a tu éxito operativo." }
    ]
  }
]

export function Pricing() {
  const [isAnnual, setIsAnnual] = useState(true)
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const reduce = useReducedMotion()

  return (
    <section id="pricing" className="py-24 md:py-32 relative border-t" style={{ background: D.surface, borderColor: D.border }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6" style={{ color: D.textPri }}>Inversión transparente</h2>
          <p className="text-[17px] mb-10" style={{ color: D.textMut }}>Sin costos ocultos de implementación. Recupera la inversión en el primer cierre de mes.</p>
          
          {/* Billing Toggle */}
          <div className="flex items-center justify-center gap-4 text-[14px] font-medium" style={{ color: D.textPri }}>
            <span className={!isAnnual ? "opacity-100" : "opacity-50"}>Mensual</span>
            <button
              onClick={() => setIsAnnual(!isAnnual)}
              className="relative w-14 h-8 rounded-full border transition-colors duration-300"
              style={{ 
                background: isAnnual ? D.accent : "transparent",
                borderColor: isAnnual ? D.accent : D.border
              }}
            >
              <div 
                className="absolute top-1 left-1 w-6 h-6 rounded-full bg-white transition-transform duration-300 shadow-sm"
                style={{ transform: isAnnual ? "translateX(24px)" : "translateX(0)" }}
              />
            </button>
            <span className={isAnnual ? "opacity-100" : "opacity-50"}>Anual</span>
            
            {/* Discount Badge */}
            <motion.div 
              initial={false}
              animate={{ scale: isAnnual ? 1 : 0.9, opacity: isAnnual ? 1 : 0 }}
              className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold"
              style={{ background: "color-mix(in srgb, var(--accent) 20%, transparent)", color: D.accent }}
            >
              Ahorra 20%
            </motion.div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {PRICING_PLANS.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="relative flex flex-col p-8 rounded-2xl border bg-transparent overflow-visible"
              style={{ 
                borderColor: plan.isPopular ? D.accent : D.border,
                boxShadow: plan.isPopular ? `0 0 40px -10px color-mix(in srgb, ${D.accent} 20%, transparent)` : "none"
              }}
            >
              {plan.isPopular && (
                <div className="absolute -top-4 left-0 right-0 flex justify-center z-10">
                  <div className="px-4 py-1 text-[12px] font-bold uppercase tracking-wider rounded-full" style={{ background: D.accent, color: "white" }}>
                    Más Recomendado
                  </div>
                </div>
              )}

              <h3 className="text-xl font-bold tracking-tight mb-2" style={{ color: D.textPri }}>{plan.name}</h3>
              <p className="text-[14px] min-h-[40px] mb-6" style={{ color: D.textMut }}>{plan.desc}</p>
              
              <div className="mb-8">
                <span className="text-4xl font-extrabold tracking-tight" style={{ color: D.textPri }}>
                  {isAnnual ? plan.annualPrice : plan.monthlyPrice}
                </span>
                <span className="text-[14px] ml-2" style={{ color: D.textMut }}>UF / mes</span>
                {isAnnual && (
                  <div className="text-[12px] mt-1 line-through opacity-50" style={{ color: D.textMut }}>
                    Facturado {plan.monthlyPrice} UF mensual
                  </div>
                )}
              </div>

              <ul className="flex-1 space-y-4 mb-8">
                {plan.features.map((f, fi) => (
                  <li key={fi} className="flex items-start gap-3">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: D.primary }} />
                    <span className="text-[14px] font-medium relative group flex items-center gap-1.5" style={{ color: D.textPri }}>
                      {f.text}
                      
                      {/* Tooltip trigger */}
                      <button 
                        onMouseEnter={() => setActiveTooltip(`${plan.name}-${fi}`)}
                        onMouseLeave={() => setActiveTooltip(null)}
                        className="opacity-50 hover:opacity-100 transition-opacity"
                        style={{ color: D.textMut }}
                      >
                        <Info size={14} />
                      </button>
                      
                      {/* Tooltip bubble */}
                      <AnimatePresence>
                        {activeTooltip === `${plan.name}-${fi}` && (
                          <motion.div 
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 rounded text-[12px] text-center z-20 pointer-events-none"
                            style={{ background: D.textPri, color: D.bg }}
                          >
                            {f.tooltip}
                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent" style={{ borderTopColor: D.textPri }} />
                          </motion.div>
                        )}
                      </AnimatePresence>

                    </span>
                  </li>
                ))}
              </ul>

              <button
                onClick={(e) => { e.preventDefault(); window.dispatchEvent(new Event('openDemoModal')); }}
                className="w-full py-3 rounded-lg text-[14px] font-bold transition-all duration-300 hover:scale-[1.02] flex items-center justify-center"
                style={{ 
                  background: plan.isPopular ? D.textPri : "transparent",
                  color: plan.isPopular ? D.bg : D.textPri,
                  border: plan.isPopular ? "none" : `1px solid ${D.border}`
                }}
              >
                Comenzar con {plan.name}
              </button>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  )
}
