"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Plus, Minus } from "lucide-react"

const D = {
  bg: "var(--bg-base)",
  surface: "var(--bg-surface)",
  border: "var(--border-default)",
  textPri: "var(--text-primary)",
  textSec: "var(--text-secondary)",
  textMut: "var(--text-muted)",
}

const FAQS = [
  {
    q: "¿Cuánto tiempo toma la implementación?",
    a: "Para el Plan Piloto, la configuración inicial toma menos de 24 horas. Para los planes Profesional y Corporativo, ofrecemos un proceso guiado de onboarding que suele dejar el sistema 100% operativo en terreno en un plazo de 2 a 3 semanas, muy por debajo de los promedios de la industria."
  },
  {
    q: "¿El software cumple con la normativa chilena (RIC, NCh)?",
    a: "Sí. Este es nuestro principal diferencial. ObraPro incorpora motores de cálculo nativos alineados con los pliegos RIC de la SEC, NCh 1156 para presupuestos, NCh 853 para térmica y NCh 433 para estructuras."
  },
  {
    q: "¿Necesito instalar servidores locales?",
    a: "No. ObraPro es 100% cloud-native (SaaS). Se accede desde cualquier navegador moderno y la aplicación móvil funciona en terreno, sincronizando los datos tan pronto se detecta conexión a internet."
  },
  {
    q: "¿Qué integraciones tienen disponibles hoy?",
    a: "Ofrecemos exportación compatible con Excel y Project nativamente. En los planes Enterprise, disponibilizamos nuestra API para integraciones bidireccionales con SAP, Softland y plataformas de Business Intelligence."
  }
]

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="py-24 border-t" style={{ background: D.bg, borderColor: D.border }}>
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-4" style={{ color: D.textPri }}>Respuestas Rápidas</h2>
          <p className="text-[15px]" style={{ color: D.textMut }}>Todo lo que el equipo de TI y Finanzas necesita saber.</p>
        </div>

        <div className="space-y-4">
          {FAQS.map((faq, i) => {
            const isOpen = openIndex === i
            return (
              <div key={i} className="border-b" style={{ borderColor: D.border }}>
                <button 
                  className="w-full py-6 flex items-center justify-between text-left focus:outline-none"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                >
                  <span className="text-[16px] font-semibold pr-8" style={{ color: isOpen ? D.textPri : D.textSec }}>
                    {faq.q}
                  </span>
                  <span className="shrink-0" style={{ color: D.textMut }}>
                    {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                  </span>
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <p className="pb-6 text-[15px] leading-relaxed" style={{ color: D.textMut }}>
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
