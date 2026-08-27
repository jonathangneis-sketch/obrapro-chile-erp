"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown } from "lucide-react"

const FAQS_COL1 = [
  {
    q: "¿Qué diferencia a ObraPro de un ERP administrativo?",
    a: "Los ERP administrativos (SAP, Softland, Defontana) parten en la factura. ObraPro parte en la obra: cubica, calcula el presupuesto con NCh 1156, programa el Gantt y genera la propuesta. La ingeniería y el dinero viven en el mismo sistema.",
  },
  {
    q: "¿Cumple con la normativa chilena (RIC, NCh, Ley Karin)?",
    a: "Absolutamente. Este es nuestro diferencial principal. ObraPro incluye motores de cálculo nativos para RIC (SEC), NCh 853, RIDAA y DS 66. El módulo de RRHH tiene portal nativo para Ley Karin (Ley 21.643).",
  },
  {
    q: "¿Los Estados de Pago se conectan con el avance real?",
    a: "Sí. El avance físico reportado desde terreno se encadena a los APUs para generar el EDP del período, con retenciones y respaldo documental automático. Nada se actualiza manualmente.",
  },
]

const FAQS_COL2 = [
  {
    q: "¿Puedo controlar licitaciones de Mercado Público?",
    a: "Sí. El auditor de bases analiza los requisitos de la licitación — capital mínimo, anexos F30, equipo técnico — para reducir el riesgo de que tu oferta quede inadmisible.",
  },
  {
    q: "¿Se integra con Previred o factura electrónica?",
    a: "El módulo de RRHH genera los archivos listos para Previred y la Mutual. La integración directa con SII está en roadmap. Hoy el sistema cubre desde la cubicación hasta el EDP con respaldo documental completo.",
  },
  {
    q: "¿Cuánto tiempo toma la implementación?",
    a: "Al ser 100% cloud-native (SaaS), no hay instalación de servidores. Constructoras pequeñas operan en menos de 24 horas. Para empresas medianas ofrecemos onboarding guiado de 2 a 3 semanas.",
  },
]

function AccordionItem({
  faq,
  index,
  openKey,
  onToggle,
}: {
  faq: { q: string; a: string }
  index: string
  openKey: string | null
  onToggle: (k: string) => void
}) {
  const isOpen = openKey === index

  return (
    <div
      className="rounded-none overflow-hidden mb-3 transition-all duration-300"
      style={{
        background: isOpen ? "#E8E2DA" : "transparent",
        border: isOpen ? "1px solid rgba(196,120,58,0.3)" : "1px solid rgba(26,24,21,0.1)",
      }}
    >
      <button
        className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
        onClick={() => onToggle(index)}
      >
        <span
          className="text-[15px] font-semibold pr-4 leading-snug"
          style={{ color: isOpen ? "#C4783A" : "#1A1815" }}
        >
          {faq.q}
        </span>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.25 }}
          className="shrink-0 w-7 h-7 rounded-none flex items-center justify-center"
          style={{
            background: isOpen ? "#C4783A" : "rgba(26,24,21,0.05)",
            color: isOpen ? "#1A1815" : "#1A1815",
          }}
        >
          <ChevronDown size={14} strokeWidth={2.5} />
        </motion.div>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="overflow-hidden"
          >
            <p
              className="px-6 pb-6 text-[14.5px] leading-relaxed"
              style={{ color: "rgba(26,24,21,0.7)" }}
            >
              {faq.a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function FAQ() {
  const [openKey, setOpenKey] = useState<string | null>("col1-0")

  const toggle = (k: string) => setOpenKey(openKey === k ? null : k)

  return (
    <section className="py-28 px-4" style={{ background: "#C8BFB5" }}>
      <div className="mx-auto max-w-6xl">

        {/* Header */}
        <div className="text-center mb-16">
          <p
            className="text-[11.5px] font-bold tracking-[0.2em] uppercase mb-4"
            style={{ color: "#C4783A" }}
          >
            Preguntas frecuentes
          </p>
          <h2
            className="text-3xl md:text-5xl font-black tracking-tight mb-5 leading-none"
            style={{ color: "#1A1815" }}
          >
            Respuestas directas
          </h2>
          <p className="text-[16px] max-w-xl mx-auto" style={{ color: "rgba(26,24,21,0.7)" }}>
            Todo lo que el equipo de TI, Finanzas e Ingeniería necesita saber antes de implementar.
          </p>
        </div>

        {/* Two-column accordion grid (like Vambe) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
          <div>
            {FAQS_COL1.map((faq, i) => (
              <AccordionItem
                key={faq.q}
                faq={faq}
                index={`col1-${i}`}
                openKey={openKey}
                onToggle={toggle}
              />
            ))}
          </div>
          <div>
            {FAQS_COL2.map((faq, i) => (
              <AccordionItem
                key={faq.q}
                faq={faq}
                index={`col2-${i}`}
                openKey={openKey}
                onToggle={toggle}
              />
            ))}
          </div>
        </div>

      </div>
    </section>
  )
}
