"use client"

import { motion } from "framer-motion"
import { ArrowRight } from "lucide-react"

const D = {
  bg: "var(--bg-base)",
  surface: "var(--bg-surface)",
  border: "var(--border-default)",
  textPri: "var(--text-primary)",
  textMut: "var(--text-muted)",
  accent: "var(--accent)",
  primary: "var(--primary)",
}

export function FinalCTA() {
  return (
    <section className="relative py-32 border-t overflow-hidden" style={{ background: D.surface, borderColor: D.border }}>
      {/* Background glow lines */}
      <div className="absolute inset-0 opacity-[0.15]" style={{ background: `radial-gradient(ellipse at bottom, ${D.primary} 0%, transparent 60%)` }} />
      <div className="absolute inset-0" style={{ backgroundImage: `repeating-linear-gradient(45deg, ${D.border} 0, ${D.border} 1px, transparent 0, transparent 50%)`, backgroundSize: "40px 40px", opacity: 0.1, maskImage: "linear-gradient(to top, black, transparent)" }} />

      <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <h2 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-8 leading-[1.05]" style={{ color: D.textPri }}>
            El 80% de los sobrecostos ocurren por falta de control en terreno.
          </h2>
          <p className="text-[18px] md:text-[20px] mb-12 max-w-2xl mx-auto" style={{ color: D.textMut }}>
            Deja de adivinar tus márgenes al final del proyecto. Centraliza, controla y proyecta con precisión ingenieril.
          </p>
          
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <button
              className="group relative inline-flex items-center justify-between gap-4 text-[16px] font-semibold pl-8 pr-2 py-2 rounded-full overflow-hidden transition-all duration-300 hover:scale-[1.02]"
              style={{ background: D.textPri, color: D.bg }}
            >
              <span>Solicitar Demo VIP</span>
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1"
                style={{ background: "color-mix(in srgb, var(--bg-base) 15%, transparent)" }}
              >
                <ArrowRight size={18} strokeWidth={2.5} />
              </div>
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
