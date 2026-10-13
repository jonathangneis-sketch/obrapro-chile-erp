"use client"

import { useState, useEffect } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { ArrowRight, TrendingDown, Activity, HardHat, Ruler, Building2, Wrench } from "lucide-react"
import { DemoModal } from "./DemoModal"
import Image from "next/image"
import Link from "next/link"

const EASE = [0.25, 0.46, 0.45, 0.94] as const

// Marcadores estilo plano técnico en las esquinas
function BlueprintCorner({ position }: { position: "tl" | "tr" | "bl" | "br" }) {
  const corners = {
    tl: "top-0 left-0",
    tr: "top-0 right-0 rotate-90",
    bl: "bottom-0 left-0 -rotate-90",
    br: "bottom-0 right-0 rotate-180",
  }
  return (
    <div className={`absolute ${corners[position]} w-8 h-8 pointer-events-none`}>
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <path d="M2 30 L2 2 L30 2" stroke="#FF6B2B" strokeWidth="1.5" opacity="0.6" />
        <circle cx="2" cy="2" r="2" fill="#FF6B2B" opacity="0.6" />
      </svg>
    </div>
  )
}

// Etiqueta técnica estilo anotación de plano
function TechBadge({ label, value, color = "#FF6B2B" }: { label: string; value: string; color?: string }) {
  return (
    <div
      className="flex flex-col items-center"
      style={{ borderLeft: `2px solid ${color}`, paddingLeft: "10px" }}
    >
      <span className="text-[9.5px] uppercase tracking-[0.2em] font-bold text-white/40 leading-none mb-1">
        {label}
      </span>
      <span className="text-[14px] font-black leading-none" style={{ color }}>
        {value}
      </span>
    </div>
  )
}

export function Hero() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false)
  const reduce = useReducedMotion()

  useEffect(() => {
    const handleOpenDemo = () => setIsDemoModalOpen(true)
    window.addEventListener("openDemoModal", handleOpenDemo)
    return () => window.removeEventListener("openDemoModal", handleOpenDemo)
  }, [])

  return (
    <section
      className="relative flex flex-col justify-center px-4 overflow-hidden min-h-[100dvh]"
      style={{ background: "#111827" }}
    >
      {/* === FONDO: Foto de concreto =========================================== */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/assets/landing/hero-concrete-bg.jpg"
          alt="Obra de hormigón arquitectónico"
          fill
          className="object-cover"
          priority
          quality={85}
        />
        {/* Gradiente que oscurece la foto para que el texto sea legible */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to right, rgba(26,24,21,0.95) 0%, rgba(26,24,21,0.75) 55%, rgba(26,24,21,0.4) 100%)",
          }}
        />
        {/* Gradiente inferior para blend con la siguiente sección */}
        <div
          className="absolute bottom-0 left-0 right-0 h-48"
          style={{ background: "linear-gradient(to top, #111827, transparent)" }}
        />
      </div>

      {/* === BLUEPRINT GRID ================================================ */}
      <div
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(196,120,58,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(196,120,58,0.06) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "linear-gradient(to right, black 50%, transparent 100%)",
        }}
      />

      {/* === CINTA DE PELIGRO (acento decorativo) ========================== */}
      <div
        className="absolute top-0 left-0 right-0 h-[3px] z-10"
        style={{
          background:
            "repeating-linear-gradient(90deg, #FF6B2B 0px, #FF6B2B 32px, #111827 32px, #111827 64px)",
        }}
      />

      {/* === MARCADORES DE ESQUINA (blueprint) ============================= */}
      <div className="absolute inset-4 z-10 pointer-events-none">
        <BlueprintCorner position="tl" />
        <BlueprintCorner position="tr" />
        <BlueprintCorner position="bl" />
        <BlueprintCorner position="br" />
      </div>

      {/* === REF LABEL (estilo plano técnico) ============================== */}
      <div className="absolute top-8 left-8 z-10 pointer-events-none">
        <span
          className="text-[9.5px] font-bold tracking-[0.25em] uppercase"
          style={{ color: "rgba(196,120,58,0.45)", fontFamily: "monospace" }}
        >
          REF: OBRAPRO-CL · GESTIÓN INTEGRAL
        </span>
      </div>
      <div className="absolute top-8 right-8 z-10 pointer-events-none text-right">
        <span
          className="text-[9.5px] font-bold tracking-[0.2em] uppercase"
          style={{ color: "rgba(255,255,255,0.2)", fontFamily: "monospace" }}
        >
          ESCALA 1:1 · CICLO COMPLETO DE OBRA
        </span>
      </div>

      {/* === CONTENIDO PRINCIPAL =========================================== */}
      <div className="relative z-10 mx-auto max-w-7xl w-full pt-32 pb-20 px-4 lg:px-8 flex flex-col lg:flex-row">
        <div className="w-full lg:w-[45%] xl:w-[42%] relative z-20">

          {/* Badge de obra */}
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
          >
            <div
              className="mb-8 inline-flex items-center gap-3 px-4 py-2 rounded-2xl"
              style={{
                background: "rgba(196,120,58,0.12)",
                border: "1px solid rgba(196,120,58,0.35)",
              }}
            >
              <HardHat size={13} style={{ color: "#FF6B2B" }} />
              <span
                className="text-[11px] uppercase tracking-[0.22em] font-bold"
                style={{ color: "#FF6B2B", fontFamily: "monospace" }}
              >
                ERP Integral · Constructoras Chilenas
              </span>
            </div>
          </motion.div>

          {/* Headline estilo obra — bold y directo */}
          <motion.h1
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: EASE, delay: 0.1 }}
            className="font-black tracking-tight mb-6 leading-[1.0]"
            style={{ fontSize: "clamp(2.5rem, 5vw, 4.5rem)", color: "#F4F6F9" }}
          >
            Construye de cero
            <br />
            <span
              style={{
                color: "#FF6B2B",
                WebkitTextStroke: "0px",
              }}
            >
              a la entrega de llaves.
            </span>
          </motion.h1>

          {/* Subline */}
          <motion.p
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
            className="text-[17px] md:text-[19px] mb-10 max-w-[52ch] leading-relaxed"
            style={{ color: "rgba(200,191,181,0.7)" }}
          >
            Sistema de gestión integral para constructoras chilenas: une estudio, terreno, RRHH, finanzas y normativa NCh en una sola plataforma, desde el primer plano hasta el cierre de obra.{" "}
            <span className="font-semibold" style={{ color: "rgba(200,191,181,0.9)" }}>Sin Excel. Sin carpetas. Sin sorpresas.</span>
          </motion.p>

          {/* KPIs técnicos inline — como tabla de especificaciones */}
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.25 }}
            className="flex flex-wrap items-center gap-6 sm:gap-8 mb-10"
          >
            <TechBadge label="Alcance" value="Estudio → Llave en mano" color="#6B7280" />
            <TechBadge label="Normativa" value="RIC · RIDAA · NCh433" color="#FF6B2B" />
            <TechBadge label="Gestión" value="Obra + RRHH + Finanzas" color="#6B7280" />
          </motion.div>

          {/* CTAs */}
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-start gap-3"
          >
            <button
              onClick={() => setIsDemoModalOpen(true)}
              className="group inline-flex items-center justify-center gap-3 text-[15px] font-bold px-8 py-4 rounded-2xl overflow-hidden transition-all duration-300 hover:brightness-110 active:scale-[0.98]"
              style={{
                background: "#FF6B2B",
                color: "#111827",
                boxShadow: "0 0 0 1px rgba(196,120,58,0.5), 0 8px 32px rgba(196,120,58,0.25)",
              }}
            >
              <span>Agendar una demo</span>
              <ArrowRight
                size={16}
                strokeWidth={2.5}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </button>

            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-3 text-[14px] font-semibold px-8 py-4 rounded-2xl transition-all duration-300 hover:bg-[color-mix(in_srgb,var(--bg-base)_10%,transparent)]"
              style={{
                background: "rgba(200,191,181,0.06)",
                border: "1px solid rgba(200,191,181,0.2)",
                color: "rgba(200,191,181,0.8)",
              }}
            >
              Empleador
            </Link>
          </motion.div>

        </div>
      </div>

      <DemoModal isOpen={isDemoModalOpen} onClose={() => setIsDemoModalOpen(false)} initialEmail="" />
    </section>
  )
}

