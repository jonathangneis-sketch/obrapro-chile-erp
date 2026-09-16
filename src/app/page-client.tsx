"use client";
import { Integrations } from "@/components/ui/Integrations";
import { Security } from "@/components/ui/Security";
import { FAQ } from "@/components/ui/FAQ";
import { FinalCTA } from "@/components/ui/FinalCTA";
import { Footer } from "@/components/ui/Footer";
import { Pricing } from "@/components/ui/Pricing";
import { WorkerPortal } from "@/components/ui/WorkerPortal";
import { MetricsStrip } from "@/components/ui/MetricsStrip";

import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { Hero } from "@/components/ui/Hero";
import { SocialProof } from "@/components/ui/SocialProof";
import {
  ArrowRight,
  Menu,
  X,
  Code2,
  ShieldCheck,
  Factory,
  BarChart3,
  CheckCircle,
  HardHat,
} from "lucide-react";

const EASE = [0.25, 0.46, 0.45, 0.94] as const;

// ── Franja decorativa "cinta de obra" ──────────────────────────
function CautionDivider() {
  return (
    <div className="w-full h-[6px] overflow-hidden">
      <div
        className="h-full w-full"
        style={{
          background:
            "repeating-linear-gradient(90deg, #FF6B2B 0px, #FF6B2B 28px, #111827 28px, #111827 56px)",
        }}
      />
    </div>
  );
}

// ── Navbar ─────────────────────────────────────────────────────
function TopNav() {
  const [open, setOpen] = useState(false);

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EASE }}
      className="fixed left-0 right-0 z-50 flex justify-center top-4 px-4"
    >
      <div
        className="flex items-center justify-between w-full max-w-5xl px-5 py-3 rounded-2xl"
        style={{
          background: "rgba(26,24,21,0.92)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(196,120,58,0.2)",
          borderTop: "2px solid #FF6B2B",
          boxShadow: "0 4px 32px rgba(0,0,0,0.5)",
        }}
      >
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-2xl"
            style={{
              background: "#FF6B2B",
              clipPath: "polygon(0 0, 100% 0, 100% 75%, 75% 100%, 0 100%)",
            }}
          >
            <span className="font-black text-[11px] text-[#111827] tracking-tight">OP</span>
          </div>
          <div>
            <span className="font-black text-[15px] tracking-tight hidden sm:block text-[#F4F6F9] leading-none">
              ObraPro
            </span>
            <span className="hidden sm:block text-[8px] font-bold tracking-[0.2em] uppercase" style={{ color: "rgba(196,120,58,0.6)" }}>
              Chile · ERP Construcción
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {[
            { href: "/#architecture", label: "Plataforma" },
            { href: "/#pricing", label: "Precios" },
            { href: "/#integrations", label: "Integraciones" },
          ].map(({ href, label }) => (
            <Link
              key={label}
              href={href}
              className="px-3 py-1.5 text-[13px] font-medium transition-colors"
              style={{ color: "rgba(200,191,181,0.55)" }}
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-2">
          <Link
            href="/portal/login"
            className="px-4 py-2 text-[12px] font-medium transition-opacity hover:opacity-70"
            style={{ color: "rgba(200,191,181,0.45)" }}
          >
            Portal Trabajadores
          </Link>
          <Link
            href="/login"
            className="group inline-flex items-center gap-2 text-[13px] font-bold px-5 py-2 transition-all duration-200 hover:brightness-110 rounded-2xl"
            style={{
              background: "#FF6B2B",
              color: "#111827",
            }}
          >
            <HardHat size={13} />
            Empleador
            <ArrowRight size={12} strokeWidth={2.5} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2"
          style={{ color: "#FF6B2B" }}
          onClick={() => setOpen(!open)}
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute top-[calc(100%+4px)] left-4 right-4 overflow-hidden p-4 rounded-2xl"
          style={{
            background: "rgba(26,24,21,0.97)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(196,120,58,0.25)",
            borderTop: "2px solid #FF6B2B",
            boxShadow: "0 12px 32px rgba(0,0,0,0.5)",
          }}
        >
          <div className="flex flex-col gap-3">
            <Link
              href="/portal/login"
              className="text-[13px] font-medium text-center py-3 border rounded-2xl"
              style={{ color: "rgba(200,191,181,0.6)", borderColor: "rgba(196,120,58,0.2)" }}
              onClick={() => setOpen(false)}
            >
              Portal Trabajadores
            </Link>
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 text-[14px] font-bold py-3 rounded-2xl"
              style={{ background: "#FF6B2B", color: "#111827" }}
              onClick={() => setOpen(false)}
            >
              <HardHat size={14} />
              Empleador
            </Link>
          </div>
        </motion.div>
      )}
    </motion.header>
  );
}

// ── Feature Bento Grid — Estética Hormigón Visto ──────────────────
const MODULES = [
  {
    num: "01",
    tag: "ESTUDIO Y PROPUESTA",
    title: "Del APU al presupuesto en un solo flujo",
    icon: BarChart3,
    items: [
      "APU con catálogo maestro de partidas",
      "Presupuestos y licitaciones NCh 1156",
      "Programación Gantt y Ruta Crítica",
      "Valor Ganado — avance físico vs financiero",
    ],
    span: "md:col-span-7",
    bg: "#0F172A",             // azul medianoche profundo
    accentColor: "#FF6B2B",
    textLight: true,
  },
  {
    num: "02",
    tag: "CONTROL DE EJECUCIÓN",
    title: "Parte diario y subcontratos desde el terreno",
    icon: Factory,
    items: [
      "Parte diario de obra digital",
      "Gestión de subcontratos",
      "Control de bodega y activos",
      "Órdenes de compra con aprobación",
    ],
    span: "md:col-span-5",
    bg: "#FF6B2B",             // naranja ObraPro — el módulo de ejecución destaca
    accentColor: "#111827",
    textLight: true,
  },
  {
    num: "03",
    tag: "FINANZAS Y RRHH",
    title: "EDP, remuneraciones y Ley Karin integrados",
    icon: ShieldCheck,
    items: [
      "Estados de Pago (EDP) y flujo de caja",
      "Remuneraciones, finiquitos y Previred",
      "Asistencia en terreno con código QR",
      "Portal de Denuncia Ley Karin",
    ],
    span: "md:col-span-5",
    bg: "#0D1F12",             // verde oscuro forestal — finanzas / seguridad
    accentColor: "#4ADE80",   // verde esmeralda para checkmarks
    textLight: true,
  },
  {
    num: "04",
    tag: "INGENIERÍA NORMATIVA",
    title: "Motores de cálculo 100% normativos",
    icon: Code2,
    items: [
      "Cálculos eléctricos RIC / SEC",
      "Sanitario y Gas (RIDAA / DS66)",
      "Térmica NCh 853",
      "Mecánica de suelos y topografía",
    ],
    span: "md:col-span-7",
    bg: "#1A0A2E",             // púrpura muy oscuro — ingeniería técnica / precisión
    accentColor: "#A78BFA",   // violeta claro para checkmarks
    textLight: true,
  },
];

function BentoSection() {
  const reduce = useReducedMotion();

  return (
    <section id="architecture" className="py-24 px-4" style={{ background: "#111827" }}>
      <div className="mx-auto max-w-7xl">

        {/* Header estilo documentación técnica */}
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.65, ease: EASE }}
          className="mb-16"
        >
          {/* Separador técnico — visible sobre fondo oscuro */}
          <div className="flex items-center gap-4 mb-6">
            <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.1)" }} />
            <span
              className="text-[9px] font-bold tracking-[0.3em] uppercase font-mono"
              style={{ color: "rgba(255,107,43,0.6)" }}
            >
              MOD-001 · ARQUITECTURA DEL SISTEMA
            </span>
            <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.1)" }} />
          </div>

          <h2
            className="text-4xl md:text-5xl font-black tracking-tight mb-4 leading-none"
            style={{ color: "#F4F6F9" }}
          >
            Cuatro módulos.
            <br />
            <span style={{ color: "#FF6B2B" }}>Un solo sistema.</span>
          </h2>
          <p className="text-[16px] max-w-lg" style={{ color: "rgba(200,191,181,0.7)" }}>
            Desde el estudio de licitación hasta el cierre financiero — todo conectado en una plataforma construida para la obra.
          </p>
        </motion.div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {MODULES.map((mod, i) => (
            <motion.div
              key={mod.title}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.6, ease: EASE, delay: i * 0.08 }}
              className={`group ${mod.span}`}
            >
              <div
                className="relative h-full overflow-hidden rounded-2xl transition-all duration-500 hover:shadow-2xl hover:scale-[1.01]"
                style={{ background: mod.bg }}
              >
                {/* Blueprint grid overlay en cards oscuras */}
                {mod.textLight && (
                  <div
                    className="absolute inset-0 pointer-events-none opacity-[0.05]"
                    style={{
                      backgroundImage: "linear-gradient(rgba(200,191,181,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(200,191,181,0.8) 1px, transparent 1px)",
                      backgroundSize: "28px 28px",
                    }}
                  />
                )}

                {/* Marca de agua número — estilo molde industrial */}
                <div
                  className="absolute bottom-2 right-4 text-[100px] font-black leading-none pointer-events-none select-none"
                  style={{
                    color: mod.textLight
                      ? "rgba(200,191,181,0.04)"
                      : "rgba(26,24,21,0.06)",
                  }}
                >
                  {mod.num}
                </div>

                {/* Borde izquierdo de acento */}
                <div
                  className="absolute top-0 left-0 bottom-0 w-1"
                  style={{ background: mod.accentColor }}
                />

                <div className="relative p-8 md:p-10 pl-10 md:pl-12 h-full flex flex-col">
                  {/* Tag técnico */}
                  <div className="flex items-center justify-between mb-6">
                    <span
                      className="text-[9px] font-bold tracking-[0.25em] uppercase font-mono"
                      style={{
                        color: mod.textLight ? "rgba(200,191,181,0.4)" : "rgba(26,24,21,0.4)",
                      }}
                    >
                      {mod.tag}
                    </span>
                    <div
                      className="w-9 h-9 flex items-center justify-center rounded-2xl"
                      style={{
                        background: mod.textLight
                          ? "rgba(200,191,181,0.08)"
                          : `rgba(26,24,21,0.08)`,
                        color: mod.accentColor,
                      }}
                    >
                      <mod.icon size={18} strokeWidth={1.8} />
                    </div>
                  </div>

                  {/* Title */}
                  <h3
                    className="text-[18px] md:text-[20px] font-bold mb-6 leading-snug"
                    style={{ color: mod.textLight ? "#F4F6F9" : "#111827" }}
                  >
                    {mod.title}
                  </h3>

                  {/* Items */}
                  <ul className="space-y-3 mt-auto">
                    {mod.items.map((item) => (
                      <li key={item} className="flex items-start gap-3">
                        <CheckCircle
                          size={14}
                          className="mt-0.5 shrink-0"
                          style={{
                            color: mod.accentColor,
                            opacity: mod.textLight ? 0.8 : 1,
                          }}
                        />
                        <span
                          className="text-[13.5px] leading-snug"
                          style={{
                            color: mod.textLight
                              ? "rgba(200,191,181,0.7)"
                              : "rgba(26,24,21,0.8)",
                          }}
                        >
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}


export default function EditorialLanding() {
  return (
    <div className="min-h-[100dvh] font-sans overflow-x-hidden" style={{ background: "#111827" }}>
      <TopNav />
      <Hero />
      <MetricsStrip />
      <SocialProof />
      <CautionDivider />
      <BentoSection />
      <WorkerPortal />
      <Pricing />
      <Integrations />
      <Security />
      <FAQ />
      <FinalCTA />
      <Footer />
    </div>
  );
}
