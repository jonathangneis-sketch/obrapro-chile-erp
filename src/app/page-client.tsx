"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import Link from "next/link";
import {
  ArrowRight,
  Menu,
  X,
  Code2,
  ShieldCheck,
  Factory,
  BarChart3,
  ChevronRight,
} from "lucide-react";

// ── Design System — Editorial / Ingeniería, marca real de ObraPro ─────────
// Colores tomados de src/lib/design-system.ts (DS.colors) — la landing
// pública debe verse continua con el dashboard real, no una demo de agencia
// desconectada del producto (corregido 07-ago-2026: la versión anterior usaba
// un azul genérico #2563EB que no era el de la marca).
const D = {
  bg: "#F9FAFB",
  surface: "#FFFFFF",
  border: "#E5E9F0",
  borderStrong: "#D1D5DB",
  textPri: "#111827",
  textSec: "#4B5563",
  textMut: "#9CA3AF",
  primary: "#2D6BE4", // Blueprint Blue — DS.colors.primary
  primaryDark: "#1D5BD4",
  accent: "#FF6B2B", // ObraPro Orange — DS.colors.accent
  accentSoft: "#FFF1EA",
};

const EASE_CUSTOM = [0.32, 0.72, 0, 1] as const;
const FADE_UP = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-40px" },
  transition: { duration: 0.6, ease: EASE_CUSTOM },
};

// ── Patrón de fondo — grilla de plano técnico, sin imágenes generadas ─────
// Nace del propio vocabulario del rubro (líneas de grilla + marcas de cota de
// un plano de ingeniería), no de un asset de stock ni de IA — decisión
// explícita tras rechazar las 3 imágenes "Dark Tech" generadas el 06-ago.
function BlueprintGrid({ tint = D.primary, opacity = 0.06 }: { tint?: string; opacity?: number }) {
  return (
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        backgroundImage: `linear-gradient(${tint}${Math.round(opacity * 255).toString(16).padStart(2, "0")} 1px, transparent 1px), linear-gradient(90deg, ${tint}${Math.round(opacity * 255).toString(16).padStart(2, "0")} 1px, transparent 1px)`,
        backgroundSize: "40px 40px",
        maskImage: "linear-gradient(to bottom, black, transparent)",
      }}
    />
  );
}

// ── TopNav: píldora flotante ────────────────────────────────────────────────
function TopNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EASE_CUSTOM }}
      className={`fixed left-0 right-0 z-50 flex justify-center transition-all duration-500 ${
        scrolled ? "top-4" : "top-6"
      } px-4`}
    >
      <div
        className="flex items-center justify-between w-full max-w-4xl px-4 py-2.5 rounded-full"
        style={{
          background: scrolled ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.6)",
          backdropFilter: "blur(16px)",
          border: `1px solid ${D.border}`,
          boxShadow: scrolled
            ? "0 4px 24px rgba(17,24,39,0.08)"
            : "0 2px 12px rgba(17,24,39,0.04)",
        }}
      >
        <Link href="/" className="flex items-center gap-3 pl-2">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-full"
            style={{ background: D.primary }}
          >
            <span className="font-bold text-[13px] text-white">OP</span>
          </div>
          <span className="font-bold text-[15px] tracking-tight hidden sm:block" style={{ color: D.textPri }}>
            ObraPro
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 pr-1">
          <Link
            href="/login"
            className="text-[13px] font-medium tracking-wide"
            style={{ color: D.textSec }}
          >
            Acceso Clientes
          </Link>
          <Link
            href="/login"
            className="group relative inline-flex items-center gap-3 text-[13px] font-medium pl-5 pr-1.5 py-1.5 rounded-full overflow-hidden transition-transform duration-300 active:scale-[0.97]"
            style={{ background: D.primary, color: "#fff" }}
          >
            Iniciar Sesión
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-0.5"
              style={{ background: "rgba(255,255,255,0.18)" }}
            >
              <ArrowRight size={13} strokeWidth={2.5} />
            </div>
          </Link>
        </nav>

        <button
          className="md:hidden p-2.5"
          style={{ color: D.textPri }}
          onClick={() => setOpen(!open)}
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: EASE_CUSTOM }}
            className="absolute top-[110%] left-4 right-4 rounded-3xl overflow-hidden p-5"
            style={{
              background: "rgba(255,255,255,0.96)",
              backdropFilter: "blur(20px)",
              border: `1px solid ${D.border}`,
              boxShadow: "0 12px 32px rgba(17,24,39,0.12)",
            }}
          >
            <div className="flex flex-col gap-4 items-stretch">
              <Link
                href="/login"
                className="text-[14px] font-medium text-center py-2.5 rounded-full border"
                style={{ color: D.textPri, borderColor: D.border }}
              >
                Acceso Clientes
              </Link>
              <Link
                href="/login"
                className="flex items-center justify-center gap-2 text-[14px] font-medium py-2.5 rounded-full"
                style={{ background: D.primary, color: "#fff" }}
              >
                Iniciar Sesión
                <ArrowRight size={14} />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

// ── Hero ─────────────────────────────────────────────────────────────────────
function HeroSection() {
  const reduce = useReducedMotion();

  return (
    <section
      className="relative min-h-[100dvh] flex flex-col justify-center px-4 overflow-hidden"
      style={{ background: D.bg }}
    >
      <BlueprintGrid />
      {/* Halo de acento — reemplaza el fondo generado por IA que se rechazó */}
      <div
        className="absolute -top-40 right-[-10%] w-[720px] h-[720px] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${D.primary}14, transparent 70%)`,
        }}
      />
      <div
        className="absolute bottom-[-20%] left-[-10%] w-[520px] h-[520px] rounded-full pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${D.accent}10, transparent 70%)`,
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl w-full pt-32 pb-24 flex flex-col items-center md:items-start text-center md:text-left">
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE_CUSTOM, delay: 0.1 }}
          className="w-full"
        >
          <div
            className="mb-8 inline-flex items-center px-4 py-1.5 rounded-full border"
            style={{ borderColor: D.border, background: D.surface }}
          >
            <span
              className="text-[10.5px] uppercase tracking-[0.2em] font-bold"
              style={{ color: D.accent }}
            >
              Sistema Integral ERP
            </span>
          </div>

          <h1
            className="text-4xl md:text-6xl lg:text-[4.75rem] font-bold tracking-tight mb-7 leading-[1.08]"
            style={{ color: D.textPri }}
          >
            Gestión integral para la
            <br />
            <span style={{ color: D.primary }}>construcción chilena.</span>
          </h1>

          <p
            className="text-[16px] md:text-[19px] mb-11 max-w-[55ch] leading-relaxed mx-auto md:mx-0"
            style={{ color: D.textSec }}
          >
            Plataforma ERP diseñada para constructoras. Centraliza el control de
            presupuestos, programación de obra, estados de pago y cumplimiento
            normativo en un único entorno.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4 justify-center md:justify-start">
            <Link
              href="/login"
              className="group relative inline-flex items-center justify-between gap-4 text-[15px] font-semibold pl-8 pr-2 py-2 rounded-full overflow-hidden transition-transform duration-300 active:scale-[0.98] w-full sm:w-auto"
              style={{ background: D.primary, color: "#fff" }}
            >
              <span>Ingresar al Sistema</span>
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1"
                style={{ background: "rgba(255,255,255,0.18)" }}
              >
                <ArrowRight size={16} strokeWidth={2.5} />
              </div>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ── Módulos: Bento asimétrico ────────────────────────────────────────────────
const MODULES = [
  {
    title: "Estudio y Propuesta",
    icon: <BarChart3 strokeWidth={1.5} className="w-6 h-6" />,
    items: [
      "Cubicación por partidas",
      "Análisis de Precios Unitarios (APU)",
      "Cierre financiero (NCh 1156)",
      "Programación Gantt y Ruta Crítica",
    ],
    span: "md:col-span-8 md:row-span-2",
    color: D.primary,
  },
  {
    title: "Control de Ejecución",
    icon: <Factory strokeWidth={1.5} className="w-6 h-6" />,
    items: [
      "Parte diario de obra",
      "Gestión de subcontratos",
      "Control de bodega",
      "Documentación legal",
    ],
    span: "md:col-span-4",
    color: D.accent,
  },
  {
    title: "Administración y Finanzas",
    icon: <ShieldCheck strokeWidth={1.5} className="w-6 h-6" />,
    items: [
      "Estados de Pago (EDP)",
      "Flujo de caja",
      "Gestión de facturación",
      "Control de gastos",
    ],
    span: "md:col-span-4",
    color: D.primary,
  },
  {
    title: "Ingeniería y Normativa",
    icon: <Code2 strokeWidth={1.5} className="w-6 h-6" />,
    items: [
      "Instalaciones (RIC, RIDAA)",
      "Térmica (NCh 853)",
      "Estructural (NCh 433)",
      "Memorias explicativas",
    ],
    span: "md:col-span-12",
    color: D.accent,
  },
];

function BentoSection() {
  const reduce = useReducedMotion();

  return (
    <section className="py-28 px-4" style={{ background: D.surface }}>
      <div className="mx-auto max-w-7xl">
        <motion.div {...(reduce ? {} : FADE_UP)} className="mb-16 max-w-2xl">
          <h2
            className="text-3xl md:text-5xl font-bold tracking-tight mb-5 leading-none"
            style={{ color: D.textPri }}
          >
            Arquitectura de la Plataforma
          </h2>
          <p className="text-[15px] md:text-[17px] leading-relaxed" style={{ color: D.textSec }}>
            ObraPro estructura la información en cuatro pilares fundamentales,
            cubriendo el ciclo de vida completo del proyecto de construcción.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 auto-rows-min">
          {MODULES.map((mod, i) => (
            <motion.div
              key={mod.title}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.6, ease: EASE_CUSTOM, delay: i * 0.08 }}
              className={`group flex flex-col ${mod.span}`}
            >
              {/* Doble borde — "hardware maquinado" sin depender de una textura generada */}
              <div
                className="relative h-full flex flex-col p-1.5 rounded-[1.75rem] overflow-hidden transition-shadow duration-500"
                style={{
                  background: D.bg,
                  border: `1px solid ${D.border}`,
                }}
              >
                <div
                  className="relative h-full flex flex-col p-8 md:p-9 rounded-[calc(1.75rem-0.375rem)] overflow-hidden"
                  style={{ background: D.surface, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)" }}
                >
                  <div
                    className="absolute top-0 left-0 right-0 h-1 origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500"
                    style={{ background: mod.color }}
                  />
                  <div className="relative z-10 flex flex-col h-full">
                    <div className="flex items-center gap-4 mb-7">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center"
                        style={{ background: `${mod.color}14`, color: mod.color }}
                      >
                        {mod.icon}
                      </div>
                      <h3
                        className="text-[13px] md:text-[14px] font-bold uppercase tracking-[0.08em]"
                        style={{ color: D.textPri }}
                      >
                        0{i + 1} — {mod.title}
                      </h3>
                    </div>

                    <ul className="space-y-3.5 mt-auto">
                      {mod.items.map((item, j) => (
                        <li key={j} className="flex items-start gap-3" style={{ color: D.textSec }}>
                          <ChevronRight size={15} className="mt-0.5 shrink-0" style={{ color: D.textMut }} />
                          <span className="text-[14.5px] leading-snug">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="py-14 px-6 border-t" style={{ background: D.bg, borderColor: D.border }}>
      <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-full"
            style={{ background: D.primary }}
          >
            <span className="text-[11px] font-bold text-white">OP</span>
          </div>
          <span className="font-bold text-[13px]" style={{ color: D.textPri }}>
            ObraPro Chile © {new Date().getFullYear()}
          </span>
        </div>

        <div className="flex items-center gap-6">
          <Link
            href="/legal/terminos"
            className="text-[12px] font-medium hover:opacity-70 transition-opacity"
            style={{ color: D.textMut }}
          >
            Términos Legales
          </Link>
          <Link
            href="/legal/privacidad"
            className="text-[12px] font-medium hover:opacity-70 transition-opacity"
            style={{ color: D.textMut }}
          >
            Privacidad
          </Link>
        </div>
      </div>
    </footer>
  );
}

// ── Root Export ───────────────────────────────────────────────────────────
export default function EditorialLanding() {
  return (
    <div
      className="min-h-[100dvh] font-sans overflow-x-hidden"
      style={{ background: D.bg }}
    >
      <TopNav />
      <HeroSection />
      <BentoSection />
      <Footer />
    </div>
  );
}
