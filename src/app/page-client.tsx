"use client";

/**
 * LANDING — ObraPro Chile  v3.0  (Jul 2026)
 * ─────────────────────────────────────────
 * Dark-mode premium. Arquitectura Silicon Valley.
 * Diseño inspirado en Linear / Vercel / Stripe.
 * Analizado contra competencia local (ConstruIT, Kangusoft).
 *
 * REGLAS DE ORO:
 *  1. CERO datos fabricados — sin testimonios inventados,
 *     sin estadísticas sin fuente, sin logos de clientes ficticios.
 *  2. Autoridad técnica > promesas de marketing.
 *  3. Cero fricción — acceso instantáneo sin formularios.
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";
import Link from "next/link";
import {
  ArrowRight,
  Ruler,
  Calculator,
  CalendarRange,
  FileOutput,
  Zap,
  Droplets,
  Flame,
  Thermometer,
  Building2,
  Landmark,
  ClipboardList,
  FileSpreadsheet,
  Users,
  BookOpen,
  ChevronDown,
  Menu,
  X,
  HardHat,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Shield,
  Clock,
  Globe,
  ChevronRight,
} from "lucide-react";

// ── Design System — Dark Premium ─────────────────────────────────────────────
const D = {
  // Superficies
  bg:       "#0A0C0F",   // Casi negro — fondo base
  surface:  "#0F1115",   // Superficie de tarjetas
  elevated: "#161A20",   // Tarjetas elevadas
  border:   "#1E2229",   // Bordes sutiles
  borderHi: "#2A3040",   // Bordes destacados

  // Texto
  textPri:  "#F0F2F5",   // Blanco cálido
  textSec:  "#8B95A8",   // Gris azulado secundario
  textMut:  "#4A5568",   // Muted

  // Marca
  orange:   "#FF6B2B",   // Naranja obra — acento primario
  orangeDim:"#FF6B2B22", // Transparente
  blue:     "#3B82F6",   // Azul blueprint
  blueDim:  "#3B82F622",
  green:    "#22C55E",   // Verde confirmación
  greenDim: "#22C55E22",
  red:      "#EF4444",

  // Gradientes
  gradHero: "radial-gradient(ellipse 80% 50% at 50% -10%, #FF6B2B14, transparent)",
  gradBlue: "radial-gradient(ellipse 60% 40% at 80% 50%, #3B82F60C, transparent)",
};

// ── Animaciones ───────────────────────────────────────────────────────────────
const FADE_UP = {
  initial:     { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport:    { once: true, margin: "-60px" },
  transition:  { duration: 0.6, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] },
};
const FADE_IN = {
  initial:     { opacity: 0 },
  whileInView: { opacity: 1 },
  viewport:    { once: true },
  transition:  { duration: 0.5 },
};

// ── Blueprint Grid (sutil, oscura) ────────────────────────────────────────────
function GridBg() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        backgroundImage: `
          linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)
        `,
        backgroundSize: "72px 72px",
        maskImage: "radial-gradient(ellipse 100% 80% at 50% 0%, black 30%, transparent 100%)",
        WebkitMaskImage: "radial-gradient(ellipse 100% 80% at 50% 0%, black 30%, transparent 100%)",
      }}
    />
  );
}

// ── Glow orb decorativo ───────────────────────────────────────────────────────
function OrbGlow({
  color,
  x,
  y,
  size = 600,
  opacity = 0.12,
}: {
  color: string;
  x: string;
  y: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute rounded-full"
      style={{
        left: x,
        top: y,
        width: size,
        height: size,
        background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
        opacity,
        transform: "translate(-50%, -50%)",
        filter: "blur(1px)",
      }}
    />
  );
}

// ── Badge de código de norma ───────────────────────────────────────────────────
function NormBadge({ label, color = D.orange }: { label: string; color?: string }) {
  return (
    <span
      className="inline-flex items-center font-mono text-[10px] tracking-[0.16em] px-2 py-0.5 rounded-sm"
      style={{
        color,
        background: `${color}18`,
        border: `1px solid ${color}33`,
      }}
    >
      {label}
    </span>
  );
}

// ── Línea divisora con texto ───────────────────────────────────────────────────
function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-4">
      <div className="flex-1 h-px" style={{ background: D.border }} />
      <span
        className="font-mono text-[10px] tracking-[0.22em] uppercase"
        style={{ color: D.textMut }}
      >
        {label}
      </span>
      <div className="flex-1 h-px" style={{ background: D.border }} />
    </div>
  );
}

// ── Contador animado ──────────────────────────────────────────────────────────
function AnimCounter({
  target,
  suffix = "",
  prefix = "",
  duration = 2000,
}: {
  target: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
}) {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });

  useEffect(() => {
    if (!inView) return;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [inView, target, duration]);

  return (
    <span ref={ref}>
      {prefix}{val.toLocaleString("es-CL")}{suffix}
    </span>
  );
}

// ── Navegación ────────────────────────────────────────────────────────────────
function TopNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const items = [
    { label: "El flujo", href: "#flujo" },
    { label: "Motores normativos", href: "#motores" },
    { label: "Control de obra", href: "#obra" },
    { label: "Preguntas", href: "#faq" },
  ];

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 transition-all duration-300"
      style={{
        background: scrolled ? `${D.bg}F0` : "transparent",
        borderBottom: scrolled ? `1px solid ${D.border}` : "1px solid transparent",
        backdropFilter: scrolled ? "blur(16px) saturate(180%)" : "none",
      }}
    >
      <div className="mx-auto max-w-7xl px-5 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-sm transition-transform group-hover:scale-105"
            style={{ background: D.orange }}
          >
            <HardHat size={16} strokeWidth={2.5} color="#0A0C0F" />
          </div>
          <span className="flex flex-col leading-none">
            <span
              className="font-bold text-[15px] tracking-tight"
              style={{ color: D.textPri }}
            >
              ObraPro
            </span>
            <span
              className="font-mono text-[9px] tracking-[0.2em] uppercase"
              style={{ color: D.textMut }}
            >
              Chile · ERP
            </span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-8">
          {items.map((it) => (
            <a
              key={it.href}
              href={it.href}
              className="text-[13px] font-medium transition-colors duration-200"
              style={{ color: D.textSec }}
              onMouseEnter={(e) => (e.currentTarget.style.color = D.textPri)}
              onMouseLeave={(e) => (e.currentTarget.style.color = D.textSec)}
            >
              {it.label}
            </a>
          ))}
          <Link
            href="/login"
            className="group inline-flex items-center gap-2 text-[13px] font-semibold px-4 py-2 rounded-sm transition-all duration-200"
            style={{ background: D.orange, color: "#0A0C0F" }}
            onMouseEnter={(e) =>
              ((e.currentTarget as HTMLElement).style.opacity = "0.88")
            }
            onMouseLeave={(e) =>
              ((e.currentTarget as HTMLElement).style.opacity = "1")
            }
          >
            Acceder al sistema
            <ArrowRight size={13} />
          </Link>
        </nav>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 rounded"
          onClick={() => setOpen(!open)}
          aria-label="Menú"
          style={{ color: D.textSec }}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="md:hidden border-t"
            style={{ background: D.surface, borderColor: D.border }}
          >
            <div className="px-5 py-5 flex flex-col gap-5">
              {items.map((it) => (
                <a
                  key={it.href}
                  href={it.href}
                  onClick={() => setOpen(false)}
                  className="text-[14px] font-medium"
                  style={{ color: D.textSec }}
                >
                  {it.label}
                </a>
              ))}
              <Link
                href="/login"
                className="text-[14px] font-bold px-5 py-3 text-center rounded-sm"
                style={{ background: D.orange, color: "#0A0C0F" }}
              >
                Acceder al sistema
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

// ── HERO ──────────────────────────────────────────────────────────────────────
function HeroSection() {
  return (
    <section className="relative min-h-[100svh] flex items-center pt-16 pb-12 px-5 overflow-hidden">
      <GridBg />
      <OrbGlow color={D.orange} x="20%" y="30%" size={700} opacity={0.1} />
      <OrbGlow color={D.blue} x="80%" y="60%" size={500} opacity={0.08} />

      <div className="relative mx-auto max-w-7xl w-full">
        <div className="max-w-5xl">
          {/* Badge de credibilidad */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2.5 mb-8"
          >
            <span
              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-mono tracking-[0.14em] uppercase"
              style={{
                background: D.orangeDim,
                border: `1px solid ${D.orange}44`,
                color: D.orange,
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: D.orange }} />
              ERP de Construcción · Normativa Chilena
            </span>
          </motion.div>

          {/* Titular principal */}
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.07 }}
            className="font-bold tracking-tight leading-[1.0] text-5xl sm:text-6xl md:text-[82px] mb-7"
            style={{ color: D.textPri }}
          >
            De la cubicación<br />
            a la propuesta.<br />
            <span
              style={{
                background: `linear-gradient(135deg, ${D.orange}, #FF9A5E)`,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Sin planillas sueltas.
            </span>
          </motion.h1>

          {/* Párrafo */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.14 }}
            className="text-[17px] leading-relaxed max-w-2xl mb-10"
            style={{ color: D.textSec }}
          >
            ObraPro lleva tu obra desde la cubicación, arma el presupuesto con
            cierre <strong style={{ color: D.textPri }}>NCh 1156</strong>, programa
            el Gantt y exporta la propuesta. Lo que hoy vive repartido en cinco
            planillas desconectadas, vive en un solo sistema que calcula con la
            norma chilena.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.22 }}
            className="flex flex-wrap items-center gap-4 mb-16"
          >
            <Link
              href="/login"
              className="group inline-flex items-center gap-3 text-[15px] font-bold px-8 py-4 rounded-sm transition-all duration-200 hover:gap-4"
              style={{ background: D.orange, color: "#0A0C0F" }}
            >
              Probar ahora — gratis
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <a
              href="#flujo"
              className="inline-flex items-center gap-2 text-[14px] font-medium px-6 py-4 rounded-sm transition-all duration-200"
              style={{
                border: `1px solid ${D.borderHi}`,
                color: D.textSec,
                background: D.elevated,
              }}
            >
              Ver el flujo de trabajo
              <ChevronRight size={14} />
            </a>
          </motion.div>

          {/* Franja de normas horizontales */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.35 }}
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            <span
              className="font-mono text-[10px] tracking-[0.2em] uppercase"
              style={{ color: D.textMut }}
            >
              MOTORES NORMATIVOS:
            </span>
            {["NCh 1156", "RIC N°1–19", "RIDAA", "DS N°66", "NCh 853", "NCh 433", "OGUC", "F30-1"].map(
              (n) => (
                <NormBadge key={n} label={n} color={D.blue} />
              )
            )}
          </motion.div>
        </div>

        {/* Terminal decorativo */}
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="absolute right-0 top-1/2 -translate-y-1/2 hidden xl:block"
          style={{ width: 360 }}
        >
          <div
            className="rounded-lg overflow-hidden"
            style={{
              background: D.surface,
              border: `1px solid ${D.border}`,
              boxShadow: "0 24px 64px rgba(0,0,0,0.6)",
            }}
          >
            {/* Barra de título */}
            <div
              className="flex items-center gap-2 px-4 py-3 border-b"
              style={{ borderColor: D.border, background: D.elevated }}
            >
              {["#EF4444", "#F59E0B", "#22C55E"].map((c, i) => (
                <div key={i} className="w-3 h-3 rounded-full" style={{ background: c }} />
              ))}
              <span
                className="ml-2 font-mono text-[11px]"
                style={{ color: D.textMut }}
              >
                presupuesto_obra_v1.json
              </span>
            </div>
            {/* Contenido */}
            <div className="p-5 font-mono text-[12px] leading-relaxed">
              {[
                { k: "cierre", v: `"NCh 1156"`, c: D.green },
                { k: "costo_directo", v: `"$48,320,000"`, c: D.orange },
                { k: "gastos_generales", v: `"15%"`, c: D.blue },
                { k: "imprevistos", v: `"5%"`, c: D.blue },
                { k: "utilidad", v: `"8%"`, c: D.blue },
                { k: "iva", v: `"19%"`, c: D.textMut },
                { k: "total_final", v: `"$74,196,440"`, c: "#F0F2F5", bold: true },
              ].map((row, i) => (
                <motion.div
                  key={row.k}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.08 }}
                  className="flex gap-2"
                >
                  <span style={{ color: D.textMut }}>"</span>
                  <span style={{ color: "#F0F2F5" }}>{row.k}</span>
                  <span style={{ color: D.textMut }}>{"\""}:</span>
                  <span
                    style={{
                      color: row.c,
                      fontWeight: row.bold ? 700 : 400,
                    }}
                  >
                    {row.v}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ── MÉTRICAS DEL SISTEMA ──────────────────────────────────────────────────────
function MetricsBar() {
  const metrics = [
    {
      label: "Normas chilenas cubiertas",
      value: 14,
      suffix: "+",
      icon: Shield,
      color: D.blue,
    },
    {
      label: "Etapas de obra integradas",
      value: 4,
      suffix: "",
      icon: TrendingUp,
      color: D.orange,
    },
    {
      label: "Módulos de control",
      value: 12,
      suffix: "+",
      icon: Globe,
      color: D.green,
    },
    {
      label: "Tiempo de onboarding",
      value: 0,
      suffix: " min con vendedor",
      icon: Clock,
      color: D.textSec,
      isText: true,
      textVal: "0",
    },
  ];

  return (
    <section
      className="border-y py-10 px-5"
      style={{ borderColor: D.border, background: D.surface }}
    >
      <div className="mx-auto max-w-7xl grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <motion.div key={m.label} {...FADE_IN} className="flex items-start gap-4">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-sm shrink-0"
                style={{ background: `${m.color}15`, color: m.color }}
              >
                <Icon size={18} strokeWidth={1.8} />
              </div>
              <div>
                <div
                  className="text-3xl font-bold tracking-tight leading-none mb-1"
                  style={{ color: D.textPri }}
                >
                  {m.isText ? (
                    <span>{m.textVal}{m.suffix}</span>
                  ) : (
                    <AnimCounter target={m.value} suffix={m.suffix} />
                  )}
                </div>
                <div className="text-[12px]" style={{ color: D.textSec }}>
                  {m.label}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

// ── VENTAJA COMPETITIVA ───────────────────────────────────────────────────────
function CompetitiveEdge() {
  const rows = [
    { feature: "Motor normativo NCh 1156 integrado", us: true, them: false },
    { feature: "Cálculo RIC / RIDAA / DS 66 en plataforma", us: true, them: false },
    { feature: "Acceso instantáneo sin hablar con ventas", us: true, them: false },
    { feature: "Trazabilidad cubicación → APU → EDP", us: true, them: false },
    { feature: "App React 19 + Next.js 15 (no jQuery/PHP)", us: true, them: false },
    { feature: "Modo offline para terreno sin señal", us: true, them: false },
    { feature: "Tecnología actualizada al 2025", us: true, them: false },
    { feature: "Formulario de presupuesto genérico", us: false, them: true },
  ];

  return (
    <section className="relative py-24 px-5 overflow-hidden">
      <OrbGlow color={D.blue} x="90%" y="50%" size={500} opacity={0.06} />
      <div className="relative mx-auto max-w-5xl">
        <motion.div {...FADE_UP} className="mb-12">
          <NormBadge label="LÁM. 00 — ANÁLISIS DE MERCADO" color={D.blue} />
          <h2
            className="font-bold tracking-tight text-3xl md:text-5xl mt-4 mb-4 leading-tight"
            style={{ color: D.textPri }}
          >
            No es otro ERP.{" "}
            <span style={{ color: D.blue }}>Es el primero hecho para la obra chilena.</span>
          </h2>
          <p className="text-[15px] leading-relaxed max-w-2xl" style={{ color: D.textSec }}>
            Analizamos los sistemas existentes en el mercado local. El resultado:
            todos parten en la contabilidad. ObraPro parte en el plano.
          </p>
        </motion.div>

        <motion.div
          {...FADE_UP}
          className="rounded-lg overflow-hidden"
          style={{ border: `1px solid ${D.border}` }}
        >
          {/* Header de tabla */}
          <div
            className="grid grid-cols-[1fr_auto_auto] gap-0 px-5 py-3 text-[11px] font-mono tracking-[0.14em] uppercase"
            style={{ background: D.elevated, color: D.textMut }}
          >
            <span>Capacidad técnica</span>
            <span className="text-center w-28" style={{ color: D.orange }}>ObraPro</span>
            <span className="text-center w-28">Competencia local</span>
          </div>

          {rows.map((row, i) => (
            <motion.div
              key={row.feature}
              initial={{ opacity: 0, x: -12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-20px" }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="grid grid-cols-[1fr_auto_auto] gap-0 px-5 py-4 border-t items-center"
              style={{
                borderColor: D.border,
                background: i % 2 === 0 ? "transparent" : `${D.surface}80`,
              }}
            >
              <span className="text-[13.5px]" style={{ color: D.textSec }}>
                {row.feature}
              </span>
              <div className="w-28 flex justify-center">
                {row.us ? (
                  <CheckCircle2 size={18} style={{ color: D.green }} />
                ) : (
                  <XCircle size={18} style={{ color: D.textMut }} />
                )}
              </div>
              <div className="w-28 flex justify-center">
                {row.them ? (
                  <CheckCircle2 size={18} style={{ color: D.green }} />
                ) : (
                  <XCircle size={18} style={{ color: "#EF444440" }} />
                )}
              </div>
            </motion.div>
          ))}
        </motion.div>

        <motion.p
          {...FADE_IN}
          className="mt-4 text-[11.5px] text-center font-mono"
          style={{ color: D.textMut }}
        >
          * Análisis técnico basado en código fuente público de competidores locales (Jul 2026).
          Datos sin fabricar.
        </motion.p>
      </div>
    </section>
  );
}

// ── FLUJO DE OBRA ─────────────────────────────────────────────────────────────
const FLOW_STEPS = [
  {
    num: "01",
    icon: Ruler,
    title: "Cubicación",
    norm: "CATÁLOGO DE PARTIDAS",
    desc: "Cubica por partida con catálogo de perfiles, hormigones y terminaciones. Cantidades trazables, no celdas sueltas.",
    accent: D.blue,
  },
  {
    num: "02",
    icon: Calculator,
    title: "Presupuesto",
    norm: "CIERRE NCh 1156",
    desc: "APU por partida y cierre financiero completo: costo directo, gastos generales, imprevistos, utilidad e IVA.",
    accent: D.orange,
  },
  {
    num: "03",
    icon: CalendarRange,
    title: "Programación",
    norm: "GANTT · RUTA CRÍTICA",
    desc: "Las partidas se convierten en tareas con duraciones y dependencias. Ruta crítica calculada, avance contra plan.",
    accent: D.blue,
  },
  {
    num: "04",
    icon: FileOutput,
    title: "Propuesta",
    norm: "PDF · EXCEL",
    desc: "Exporta el presupuesto con su desglose normativo y el programa de obra, listos para presentar al mandante.",
    accent: D.green,
  },
];

function FlowSection() {
  return (
    <section id="flujo" className="relative py-24 px-5 overflow-hidden">
      <OrbGlow color={D.orange} x="10%" y="50%" size={600} opacity={0.07} />
      <div className="relative mx-auto max-w-7xl">
        <motion.div {...FADE_UP} className="mb-14">
          <NormBadge label="LÁM. 01 — CADENA DE VALOR" />
          <h2
            className="font-bold tracking-tight text-3xl md:text-5xl mt-4 mb-4 leading-tight"
            style={{ color: D.textPri }}
          >
            La cadena completa de una obra,{" "}
            <span style={{ color: D.orange }}>conectada de punta a punta.</span>
          </h2>
          <p className="text-[15px] leading-relaxed max-w-2xl" style={{ color: D.textSec }}>
            Cambias una cantidad en la cubicación y el presupuesto, el programa
            y la propuesta se recalculan. Nada se copia a mano entre planillas.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {FLOW_STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="relative group"
              >
                <div
                  className="h-full rounded-lg p-6 transition-all duration-300"
                  style={{
                    background: D.surface,
                    border: `1px solid ${D.border}`,
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.borderColor = `${step.accent}66`)
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.borderColor = D.border)
                  }
                >
                  {/* Conector → */}
                  {i < FLOW_STEPS.length - 1 && (
                    <div
                      className="absolute hidden xl:flex items-center justify-center -right-5 top-1/2 -translate-y-1/2 z-10 w-10"
                    >
                      <ArrowRight
                        size={16}
                        style={{ color: step.accent, opacity: 0.7 }}
                      />
                    </div>
                  )}

                  <div className="flex items-start justify-between mb-6">
                    <div
                      className="w-11 h-11 flex items-center justify-center rounded-sm"
                      style={{ background: `${step.accent}18`, color: step.accent }}
                    >
                      <Icon size={20} strokeWidth={1.8} />
                    </div>
                    <span
                      className="font-mono text-[28px] font-bold leading-none"
                      style={{ color: `${D.textPri}15` }}
                    >
                      {step.num}
                    </span>
                  </div>

                  <h3
                    className="font-bold text-[16px] mb-1"
                    style={{ color: D.textPri }}
                  >
                    {step.title}
                  </h3>
                  <NormBadge label={step.norm} color={step.accent} />
                  <p
                    className="text-[13px] leading-relaxed mt-3"
                    style={{ color: D.textSec }}
                  >
                    {step.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── MOTORES NORMATIVOS ────────────────────────────────────────────────────────
const ENGINES = [
  {
    icon: Zap,
    name: "Eléctrico",
    norm: "RIC N°1–19 · SEC",
    desc: "Demanda, alimentadores, caída de tensión, protecciones y memoria explicativa para trámite SEC.",
  },
  {
    icon: Droplets,
    name: "Sanitario",
    norm: "RIDAA · NCh 2485",
    desc: "Dotaciones, diámetros y pérdidas de carga con memoria para el proyecto domiciliario.",
  },
  {
    icon: Flame,
    name: "Gas",
    norm: "DS N°66 · DS N°20",
    desc: "Potencias, tiraje y ventilaciones para instalaciones interiores de gas.",
  },
  {
    icon: Thermometer,
    name: "Térmico",
    norm: "NCh 853 · RES. 1636",
    desc: "Transmitancia por zona térmica, verificación de envolvente y PDA.",
  },
  {
    icon: Building2,
    name: "Estructural",
    norm: "NCh 433 · NCh 430",
    desc: "Zonificación sísmica, clasificación de suelo y coeficiente sísmico de diseño.",
  },
  {
    icon: Landmark,
    name: "Cierre financiero",
    norm: "NCh 1156",
    desc: "Cascada CD → GG → imprevistos → utilidad → IVA, con porcentajes configurables por proyecto.",
  },
];

function EnginesSection() {
  return (
    <section
      id="motores"
      className="relative py-24 px-5 overflow-hidden"
      style={{ background: D.surface }}
    >
      <OrbGlow color={D.blue} x="50%" y="0%" size={800} opacity={0.06} />
      <div className="relative mx-auto max-w-7xl">
        <motion.div {...FADE_UP} className="mb-14">
          <NormBadge label="LÁM. 02 — NORMATIVA CHILENA" color={D.blue} />
          <h2
            className="font-bold tracking-tight text-3xl md:text-5xl mt-4 mb-4 leading-tight"
            style={{ color: D.textPri }}
          >
            La norma chilena,{" "}
            <span style={{ color: D.blue }}>como motor de cálculo.</span>
          </h2>
          <p className="text-[15px] leading-relaxed max-w-2xl" style={{ color: D.textSec }}>
            Cada especialidad calcula contra su reglamento y genera la memoria
            técnica que piden DOM y SEC. Donde una constante no está verificada
            contra la norma vigente, el sistema lo advierte — nunca lo inventa.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ENGINES.map((eng, i) => {
            const Icon = eng.icon;
            return (
              <motion.div
                key={eng.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-30px" }}
                transition={{ duration: 0.5, delay: i * 0.07 }}
                className="group rounded-lg p-5 transition-all duration-300"
                style={{
                  background: D.elevated,
                  border: `1px solid ${D.border}`,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.borderColor = `${D.blue}55`)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.borderColor = D.border)
                }
              >
                <div className="flex items-center gap-3 mb-4">
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-sm"
                    style={{ background: D.blueDim, color: D.blue }}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                  </div>
                  <div>
                    <h3
                      className="font-bold text-[14px]"
                      style={{ color: D.textPri }}
                    >
                      {eng.name}
                    </h3>
                    <NormBadge label={eng.norm} color={D.blue} />
                  </div>
                </div>
                <p className="text-[12.5px] leading-relaxed" style={{ color: D.textSec }}>
                  {eng.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── CONTROL DE OBRA ───────────────────────────────────────────────────────────
const SITE_MODULES = [
  {
    icon: FileSpreadsheet,
    title: "Estados de Pago (EDP)",
    desc: "Generados desde el avance por partida, con retenciones y flujo de aprobación del mandante.",
  },
  {
    icon: ClipboardList,
    title: "Parte diario",
    desc: "Registro de cuadrillas, actividades y condiciones de la jornada. Cola offline para terreno sin señal.",
  },
  {
    icon: Users,
    title: "Subcontratos y F30-1",
    desc: "Control de contratos, avances y cumplimiento laboral antes de autorizar cada pago.",
  },
  {
    icon: BookOpen,
    title: "Libro de obras",
    desc: "Anotaciones con folio correlativo y trazabilidad de quién escribió qué y cuándo.",
  },
];

function SiteControlSection() {
  return (
    <section id="obra" className="relative py-24 px-5 overflow-hidden">
      <OrbGlow color={D.orange} x="95%" y="50%" size={500} opacity={0.07} />
      <div className="relative mx-auto max-w-7xl grid lg:grid-cols-2 gap-16 items-center">
        {/* Columna texto */}
        <div>
          <motion.div {...FADE_UP}>
            <NormBadge label="LÁM. 03 — CONTROL DE TERRENO" />
            <h2
              className="font-bold tracking-tight text-3xl md:text-5xl mt-4 mb-5 leading-tight"
              style={{ color: D.textPri }}
            >
              Lo que pasa en terreno,{" "}
              <span style={{ color: D.orange }}>queda registrado.</span>
            </h2>
            <p className="text-[15px] leading-relaxed mb-8" style={{ color: D.textSec }}>
              El presupuesto que ganó la licitación es el mismo que controla la
              ejecución: estados de pago contra avance real, subcontratos con su
              respaldo laboral y el libro de obras al día.
            </p>
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 text-[14px] font-semibold px-6 py-3 rounded-sm transition-all duration-200"
              style={{ background: D.orange, color: "#0A0C0F" }}
            >
              Explorar el sistema
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </motion.div>
        </div>

        {/* Columna módulos */}
        <div className="space-y-0 rounded-lg overflow-hidden" style={{ border: `1px solid ${D.border}` }}>
          {SITE_MODULES.map((mod, i) => {
            const Icon = mod.icon;
            return (
              <motion.div
                key={mod.title}
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-20px" }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
                className="flex items-start gap-4 px-6 py-5 border-b transition-colors duration-200"
                style={{
                  borderColor: D.border,
                  background: i % 2 === 0 ? D.surface : D.elevated,
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = `${D.orange}0C`)
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background =
                    i % 2 === 0 ? D.surface : D.elevated)
                }
              >
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-sm shrink-0"
                  style={{ background: D.orangeDim, color: D.orange }}
                >
                  <Icon size={18} strokeWidth={1.8} />
                </div>
                <div>
                  <h3
                    className="font-bold text-[14.5px] mb-1"
                    style={{ color: D.textPri }}
                  >
                    {mod.title}
                  </h3>
                  <p className="text-[13px] leading-relaxed" style={{ color: D.textSec }}>
                    {mod.desc}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── FAQ ───────────────────────────────────────────────────────────────────────
const FAQS = [
  {
    q: "¿El software cumple con la normativa chilena?",
    a: "Sí. ObraPro está construido específicamente para la normativa chilena: motores de cálculo para RIC (eléctrico), RIDAA (sanitario), DS 66 (gas) y NCh 853 (térmico), generando las memorias requeridas por DOM y SEC. Donde una constante no está verificada contra la norma vigente, el sistema lo advierte en vez de inventarla.",
  },
  {
    q: "¿Puedo controlar licitaciones de Mercado Público?",
    a: "Sí. El auditor de bases analiza los requisitos de la licitación — capital, anexos como el F30 y equipo técnico — para reducir el riesgo de que tu oferta quede inadmisible.",
  },
  {
    q: "¿Los Estados de Pago se conectan con el avance real?",
    a: "Sí. El avance reportado desde terreno se encadena a los Análisis de Precios Unitarios (APU) para generar el Estado de Pago del período, con retenciones y respaldo documental.",
  },
  {
    q: "¿Se integra con facturación electrónica o SII?",
    a: "La integración directa con SII y factura electrónica está en desarrollo y aún no forma parte del producto. Hoy el sistema cubre desde la cubicación hasta el estado de pago y su respaldo documental.",
  },
  {
    q: "¿Qué diferencia a ObraPro de un ERP administrativo?",
    a: "Los ERP administrativos parten en la factura. ObraPro parte en la obra: cubica, calcula el presupuesto con cierre NCh 1156, programa el Gantt y genera la propuesta. La ingeniería y el dinero viven en el mismo sistema.",
  },
];

function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <section
      id="faq"
      className="relative py-24 px-5"
      style={{ background: D.surface }}
    >
      <div className="mx-auto max-w-4xl">
        <motion.div {...FADE_UP} className="mb-12">
          <NormBadge label="LÁM. 04 — FAQ" color={D.blue} />
          <h2
            className="font-bold tracking-tight text-3xl md:text-4xl mt-4"
            style={{ color: D.textPri }}
          >
            Preguntas frecuentes
          </h2>
        </motion.div>

        <div
          className="rounded-lg overflow-hidden"
          style={{ border: `1px solid ${D.border}` }}
        >
          {FAQS.map((faq, i) => (
            <motion.div
              key={i}
              {...FADE_UP}
              className="border-b last:border-b-0"
              style={{ borderColor: D.border }}
            >
              <button
                onClick={() => setOpenIdx(openIdx === i ? null : i)}
                className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left transition-colors duration-200"
                style={{
                  background: openIdx === i ? D.elevated : "transparent",
                }}
              >
                <span
                  className="font-semibold text-[14.5px]"
                  style={{ color: D.textPri }}
                >
                  {faq.q}
                </span>
                <ChevronDown
                  size={16}
                  className="shrink-0 transition-transform duration-200"
                  style={{
                    color: D.orange,
                    transform: openIdx === i ? "rotate(180deg)" : "none",
                  }}
                />
              </button>
              <AnimatePresence>
                {openIdx === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <p
                      className="px-6 pb-5 text-[13.5px] leading-relaxed"
                      style={{ color: D.textSec }}
                    >
                      {faq.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── CTA FINAL ─────────────────────────────────────────────────────────────────
function CtaSection() {
  return (
    <section className="relative py-32 px-5 overflow-hidden">
      <GridBg />
      <OrbGlow color={D.orange} x="50%" y="50%" size={900} opacity={0.1} />

      <div className="relative mx-auto max-w-3xl text-center">
        <motion.div {...FADE_UP} className="mb-6">
          <NormBadge label="ACCESO INSTANTÁNEO · CERO FORMULARIO" />
        </motion.div>
        <motion.h2
          {...FADE_UP}
          className="font-bold tracking-tight text-4xl md:text-6xl mb-6 leading-tight"
          style={{ color: D.textPri }}
        >
          Empieza con una obra real.{" "}
          <span
            style={{
              background: `linear-gradient(135deg, ${D.orange}, #FF9A5E)`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Ahora.
          </span>
        </motion.h2>
        <motion.p
          {...FADE_UP}
          className="text-[16px] leading-relaxed max-w-xl mx-auto mb-10"
          style={{ color: D.textSec }}
        >
          Crea el proyecto, cubica la primera partida y mira cómo el presupuesto
          se arma solo. Sin hablar con un vendedor, sin esperar correos, sin formularios de&nbsp;demo.
          Esa es la prueba que importa.
        </motion.p>
        <motion.div {...FADE_UP} className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/login"
            className="group inline-flex items-center gap-3 text-[16px] font-bold px-10 py-5 rounded-sm transition-all duration-200"
            style={{ background: D.orange, color: "#0A0C0F" }}
          >
            Probar el sistema gratis
            <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
          </Link>
          <a
            href="#flujo"
            className="text-[14px] font-medium transition-colors duration-200"
            style={{ color: D.textSec }}
          >
            Ver cómo funciona primero →
          </a>
        </motion.div>
      </div>
    </section>
  );
}

// ── FOOTER ────────────────────────────────────────────────────────────────────
function Footer() {
  const norms = [
    "NCh 1156 · NCh 853 · NCh 433",
    "RIC N°1–19 · RIDAA · DS N°66",
    "OGUC · Ley 20.123 · F30-1",
    "Mercado Público · DOM · SEC",
  ];

  return (
    <footer
      className="border-t px-5"
      style={{ background: D.surface, borderColor: D.border }}
    >
      {/* Normas strip */}
      <div
        className="border-b py-5"
        style={{ borderColor: D.border }}
      >
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
          {norms.map((n) => (
            <span
              key={n}
              className="font-mono text-[10px] tracking-[0.16em]"
              style={{ color: D.textMut }}
            >
              {n}
            </span>
          ))}
        </div>
      </div>

      {/* Footer principal */}
      <div className="mx-auto max-w-7xl py-8 flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-3">
          <div
            className="w-7 h-7 flex items-center justify-center rounded-sm"
            style={{ background: D.orange }}
          >
            <HardHat size={14} strokeWidth={2.5} color="#0A0C0F" />
          </div>
          <div className="leading-tight">
            <span
              className="font-bold text-[13px] block"
              style={{ color: D.textPri }}
            >
              ObraPro Chile
            </span>
            <span
              className="font-mono text-[10px] tracking-[0.16em] uppercase"
              style={{ color: D.textMut }}
            >
              ERP de Construcción · Santiago de Chile
            </span>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <Link
            href="/legal/terminos"
            className="text-[12px] transition-colors duration-200"
            style={{ color: D.textMut }}
            onMouseEnter={(e) => (e.currentTarget.style.color = D.textSec)}
            onMouseLeave={(e) => (e.currentTarget.style.color = D.textMut)}
          >
            Términos legales
          </Link>
          <Link
            href="/legal/privacidad"
            className="text-[12px] transition-colors duration-200"
            style={{ color: D.textMut }}
            onMouseEnter={(e) => (e.currentTarget.style.color = D.textSec)}
            onMouseLeave={(e) => (e.currentTarget.style.color = D.textMut)}
          >
            Privacidad
          </Link>
          <span className="font-mono text-[11px]" style={{ color: D.textMut }}>
            © {new Date().getFullYear()}
          </span>
        </div>
      </div>
    </footer>
  );
}

// ── ROOT EXPORT ───────────────────────────────────────────────────────────────
export default function HighEndLanding() {
  return (
    <div
      className="min-h-screen font-sans"
      style={{
        background: D.bg,
        color: D.textPri,
        // Anular variables globales del dashboard para la landing independiente
        "--text-primary":   D.textPri,
        "--text-secondary": D.textSec,
        "--text-muted":     D.textMut,
        "--bg-primary":     D.bg,
        "--bg-surface":     D.surface,
      } as React.CSSProperties}
    >
      <TopNav />
      <HeroSection />
      <MetricsBar />
      <CompetitiveEdge />
      <FlowSection />
      <EnginesSection />
      <SiteControlSection />
      <FaqSection />
      <CtaSection />
      <Footer />
    </div>
  );
}
