"use client"

import { motion, useReducedMotion } from "framer-motion"

/**
 * ⚠ CORREGIDO 18-sep-2026: esta sección vendía SII, SAP, Softland, BIM 360 y
 * MS Project como integraciones reales, además de "Sincronización
 * Bidireccional" y "Webhooks en tiempo real". Ninguna existe en el código —
 * la CSP de `next.config.ts` (`connect-src`) ni siquiera lista un dominio
 * del SII. Se reemplaza por lo que el sistema exporta hoy de verdad:
 * Previred, Libro de Remuneraciones (DT) y Excel/CSV/PDF.
 */

const D = {
  bg: "#111827",
  surface: "#F0F3F8",
  border: "rgba(200,191,181,0.1)",
  textPri: "#F4F6F9",
  textMut: "#6B7280",
  accent: "#FF6B2B",
}

const INTEGRATIONS = [
  { name: "Archivo Previred", short: "Previred", type: "RRHH" },
  { name: "Libro de Remuneraciones (DT)", short: "LRE", type: "Cumplimiento" },
  { name: "Microsoft Excel", short: "Excel", type: "Exportación" },
  { name: "Exportación CSV", short: "CSV", type: "Exportación" },
  { name: "Exportación PDF", short: "PDF", type: "Reportes" },
]

export function Integrations() {
  const reduce = useReducedMotion()

  return (
    <section id="integrations" className="py-24 md:py-32 relative border-t" style={{ background: D.bg, borderColor: D.border }}>
      {/* High-end architectural grid background, not a glowing AI orb */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-[0.03]" 
        style={{
          backgroundImage: `linear-gradient(${D.textPri} 1px, transparent 1px), linear-gradient(90deg, ${D.textPri} 1px, transparent 1px)`,
          backgroundSize: "64px 64px"
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center">
          
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6 leading-[1.1]" style={{ color: D.textPri }}>
              Sale de ObraPro,<br/>
              <span className="opacity-50">listo para donde lo necesites.</span>
            </h2>
            <p className="text-[17px] leading-relaxed mb-10 max-w-lg" style={{ color: D.textMut }}>
              Los archivos que tu constructora ya sabe entregar — Previred, Libro de Remuneraciones, planillas y reportes — salen de ObraPro en el formato correcto, sin retipear nada.
            </p>

            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="h-px flex-1" style={{ background: D.border }} />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: D.textPri }}>Exportación de datos</span>
              </div>
              <ul className="grid grid-cols-2 gap-x-8 gap-y-4 mt-4">
                {["Archivo Previred (105 campos)", "Libro de Remuneraciones DT", "Exportación a Excel", "Exportación CSV/PDF"].map((item, i) => (
                  <li key={i} className="flex items-center gap-3 text-[14px] font-medium" style={{ color: D.textMut }}>
                    <div className="w-1 h-1 rounded-full" style={{ background: D.accent }} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>

          {/* High-end integration grid (Bento style, strict lines) */}
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
            className="grid grid-cols-2 md:grid-cols-3 gap-px bg-transparent border"
            style={{ borderColor: D.border, background: D.border }}
          >
            {INTEGRATIONS.map((int, i) => (
              <div 
                key={int.short}
                className="group relative h-32 flex flex-col items-center justify-center p-6 transition-colors duration-500 cursor-default"
                style={{ background: D.surface }}
              >
                {/* Hover reveal effect (subtle enterprise style, no neon) */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" style={{ background: `radial-gradient(circle at center, color-mix(in srgb, ${D.accent} 5%, transparent), transparent 70%)` }} />
                
                <span className="text-xl font-bold tracking-tight mb-2 group-hover:scale-105 transition-transform duration-500" style={{ color: D.textPri }}>
                  {int.short}
                </span>
                <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: D.textMut }}>
                  {int.type}
                </span>
              </div>
            ))}
          </motion.div>
          
        </div>
      </div>
    </section>
  )
}
