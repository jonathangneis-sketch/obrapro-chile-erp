"use client"

import { motion, useReducedMotion } from "framer-motion"
import Image from "next/image"

const D = {
  bg: "var(--bg-base)",
  surface: "var(--bg-surface)",
  border: "var(--border-default)",
  textPri: "var(--text-primary)",
  textMut: "var(--text-muted)",
}

export function SocialProof() {
  const reduce = useReducedMotion()

  return (
    <section className="py-20 overflow-hidden relative" style={{ background: D.bg, borderTop: `1px solid ${D.border}` }}>
      {/* Background ambient */}
      <div className="absolute inset-0 opacity-30" style={{ background: `radial-gradient(ellipse at center, ${D.surface} 0%, transparent 70%)` }} />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        
        <motion.p 
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center text-[12px] font-bold tracking-[0.15em] uppercase mb-12" 
          style={{ color: D.textMut }}
        >
          Confianza de líderes en construcción
        </motion.p>
        
        <div className="flex flex-wrap justify-center items-center gap-12 sm:gap-24">
          {[1, 2].map((i) => (
            <motion.div
              key={i}
              initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="relative h-12 w-32 grayscale opacity-40 hover:grayscale-0 hover:opacity-100 transition-all duration-500"
            >
              <Image
                src={`/assets/landing/logo-client-${i}.svg`}
                alt={`Cliente ${i}`}
                fill
                className="object-contain"
              />
            </motion.div>
          ))}
          <motion.div
             initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
             whileInView={{ opacity: 1, scale: 1 }}
             viewport={{ once: true }}
             transition={{ duration: 0.6, delay: 0.3 }}
             className="flex h-12 w-32 items-center justify-center grayscale opacity-40 hover:grayscale-0 hover:opacity-100 transition-all duration-500"
          >
             <div className="text-xl font-black tracking-tighter" style={{ color: D.textPri }}>CONSTRUMAX</div>
          </motion.div>
        </div>

        {/* Highlighted Testimonial */}
        <motion.div 
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-24 mx-auto max-w-3xl text-center relative"
        >
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[120px] font-serif opacity-10 pointer-events-none leading-none" style={{ color: D.textPri }}>"</div>
          <figure className="relative z-10">
            <blockquote className="text-[20px] md:text-[24px] font-medium leading-relaxed mb-8" style={{ color: D.textPri }}>
              "Desde que implementamos ObraPro, redujimos nuestras desviaciones presupuestarias en un 18% durante el primer semestre y hemos acelerado los cierres de mes a la mitad del tiempo."
            </blockquote>
            <figcaption className="flex items-center justify-center gap-x-4">
              <div 
                className="h-12 w-12 rounded-full flex items-center justify-center text-sm font-bold border"
                style={{ background: D.surface, borderColor: D.border, color: D.textPri }}
              >
                CR
              </div>
              <div className="text-left">
                <div className="text-[15px] font-semibold" style={{ color: D.textPri }}>Carlos Romero</div>
                <div className="text-[13px]" style={{ color: D.textMut }}>Gerente de Finanzas, Construmax</div>
              </div>
            </figcaption>
          </figure>
        </motion.div>

      </div>
    </section>
  )
}
