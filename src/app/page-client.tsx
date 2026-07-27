"use client";

/**
 * LANDING — ObraPro Chile
 * Identidad: plano técnico de construcción. Grilla blueprint, rótulo de
 * lámina, códigos de norma en monoespaciada, acentos naranja obra.
 * Coherente con el sistema interno (Blueprint Blue #2D6BE4 · Naranja #FF6B2B).
 *
 * Regla dura: CERO datos fabricados — sin testimonios inventados, sin
 * estadísticas sin fuente, sin precios no definidos, sin logos de clientes.
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
} from "lucide-react";

// ── Paleta fija del landing (espejo del design system interno) ────────────────
const C = {
  base: "#FAFAFA",     // zinc-50
  surface: "#FFFFFF",  // white
  elevated: "#F4F4F5", // zinc-100
  line: "#E4E4E7",     // zinc-200
  lineSoft: "#F4F4F5", // zinc-100
  blue: "#2563EB",     // blue-600 (Blueprint)
  orange: "#EA580C",   // orange-600
  text: "#09090B",     // zinc-950
  textSec: "#52525B",  // zinc-600
  textMuted: "#A1A1AA",// zinc-400
};

// ── Animaciones del sistema ───────────────────────────────────────────────────
const FADE_UP = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: {
    duration: 0.55,
    ease: [0.32, 0.72, 0, 1] as [number, number, number, number],
  },
};

// ── Grilla de plano (fondo) ───────────────────────────────────────────────────
function BlueprintGrid() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: `
          linear-gradient(to right, rgba(0,0,0,0.04) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(0,0,0,0.04) 1px, transparent 1px),
          linear-gradient(to right, rgba(0,0,0,0.02) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(0,0,0,0.02) 1px, transparent 1px)
        `,
        backgroundSize: "120px 120px, 120px 120px, 24px 24px, 24px 24px",
        maskImage:
          "radial-gradient(ellipse 90% 70% at 50% 0%, black 40%, transparent 100%)",
        WebkitMaskImage:
          "radial-gradient(ellipse 90% 70% at 50% 0%, black 40%, transparent 100%)",
      }}
    />
  );
}

// ── Cinta de obra (separador con franjas diagonales) ─────────────────────────
function SafetyTape() {
  return (
    <div
      aria-hidden
      className="h-[6px] w-full"
      style={{
        backgroundImage: `repeating-linear-gradient(-45deg, ${C.orange} 0 14px, transparent 14px 28px)`,
        opacity: 0.55,
      }}
    />
  );
}

// ── Etiqueta técnica de sección (estilo lámina de plano) ─────────────────────
function SheetLabel({ code, title }: { code: string; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span
        className="font-jetbrains text-[11px] tracking-[0.18em] px-2 py-1 border"
        style={{
          color: C.orange,
          borderColor: `${C.orange}55`,
          background: `${C.orange}0D`,
        }}
      >
        {code}
      </span>
      <span
        className="font-jetbrains text-[11px] uppercase tracking-[0.22em]"
        style={{ color: C.textMuted }}
      >
        {title}
      </span>
      <div className="flex-1 h-px" style={{ background: C.line }} />
    </div>
  );
}

// ── Marca de registro (esquinas de plano) ────────────────────────────────────
function CornerTick({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const map = {
    tl: "top-0 left-0 border-t border-l",
    tr: "top-0 right-0 border-t border-r",
    bl: "bottom-0 left-0 border-b border-l",
    br: "bottom-0 right-0 border-b border-r",
  } as const;
  return (
    <span
      aria-hidden
      className={`absolute w-3 h-3 ${map[pos]}`}
      style={{ borderColor: `${C.blue}66` }}
    />
  );
}

// ── Navegación superior ───────────────────────────────────────────────────────
function TopNav() {
  const [open, setOpen] = useState(false);
  const items = [
    { label: "El flujo", href: "#flujo" },
    { label: "Motores normativos", href: "#motores" },
    { label: "Control de obra", href: "#obra" },
    { label: "Preguntas", href: "#faq" },
  ];
  return (
    <header
      className="fixed top-0 inset-x-0 z-50 border-b"
      style={{
        background: `${C.base}E6`,
        borderColor: C.line,
        backdropFilter: "blur(8px)",
      }}
    >
      <div className="mx-auto max-w-7xl px-5 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <span
            className="w-9 h-9 flex items-center justify-center"
            style={{ background: C.orange }}
          >
            <HardHat size={18} strokeWidth={2.2} color="#0B0E13" />
          </span>
          <span className="flex flex-col leading-none gap-0.5">
            <span
              className="font-sora font-bold text-[15px]"
              style={{ color: C.text }}
            >
              ObraPro
            </span>
            <span
              className="font-jetbrains text-[9.5px] tracking-[0.24em] uppercase"
              style={{ color: C.textMuted }}
            >
              Chile · ERP Construcción
            </span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-7">
          {items.map((it) => (
            <a
              key={it.href}
              href={it.href}
              className="text-[13px] font-medium transition-opacity opacity-80 hover:opacity-100"
              style={{ color: C.textSec }}
            >
              {it.label}
            </a>
          ))}
          <Link
            href="/login"
            className="font-sora text-[13px] font-semibold px-5 py-2.5 transition-transform hover:-translate-y-px"
            style={{ background: C.orange, color: "#0B0E13" }}
          >
            Ingresar al sistema
          </Link>
        </nav>

        <button
          className="md:hidden p-2"
          onClick={() => setOpen(!open)}
          aria-label="Abrir menú"
          style={{ color: C.text }}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden border-t overflow-hidden"
            style={{ borderColor: C.line, background: C.base }}
          >
            <div className="px-5 py-4 flex flex-col gap-4">
              {items.map((it) => (
                <a
                  key={it.href}
                  href={it.href}
                  onClick={() => setOpen(false)}
                  className="text-sm font-medium"
                  style={{ color: C.textSec }}
                >
                  {it.label}
                </a>
              ))}
              <Link
                href="/login"
                className="font-sora text-sm font-semibold px-5 py-3 text-center"
                style={{ background: C.orange, color: "#0B0E13" }}
              >
                Ingresar al sistema
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

// ── Rótulo de plano (title block del hero) ───────────────────────────────────
function TitleBlock() {
  const rows = [
    { k: "SISTEMA", v: "ObraPro Chile — ERP de obra" },
    { k: "FLUJO", v: "Cubicación → Presupuesto → Gantt → Propuesta" },
    { k: "CIERRE", v: "NCh 1156 · CD + GG + Imprevistos + Utilidad + IVA" },
    { k: "MOTORES", v: "RIC · RIDAA · DS 66 · NCh 853 · NCh 433" },
    { k: "MERCADO", v: "Normativa chilena · DOM / SEC / Mercado Público" },
  ];
  return (
    <div
      className="relative border"
      style={{ borderColor: C.line, background: C.surface }}
    >
      <CornerTick pos="tl" />
      <CornerTick pos="tr" />
      <CornerTick pos="bl" />
      <CornerTick pos="br" />
      <div
        className="px-4 py-2.5 border-b flex items-center justify-between"
        style={{ borderColor: C.line }}
      >
        <span
          className="font-jetbrains text-[10px] tracking-[0.22em] uppercase"
          style={{ color: C.textMuted }}
        >
          Rótulo del sistema
        </span>
        <span className="font-jetbrains text-[10px]" style={{ color: C.orange }}>
          LÁM. 01/01
        </span>
      </div>
      {rows.map((r) => (
        <div
          key={r.k}
          className="grid grid-cols-[92px_1fr] border-b last:border-b-0"
          style={{ borderColor: C.lineSoft }}
        >
          <span
            className="font-jetbrains text-[10px] tracking-[0.14em] px-4 py-3 border-r"
            style={{ color: C.textMuted, borderColor: C.lineSoft }}
          >
            {r.k}
          </span>
          <span
            className="font-jetbrains text-[11.5px] px-4 py-3"
            style={{ color: C.textSec }}
          >
            {r.v}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Paso del flujo (wedge) ────────────────────────────────────────────────────
function FlowStep({
  num,
  icon: Icon,
  title,
  norm,
  desc,
  last,
}: {
  num: string;
  icon: React.ElementType;
  title: string;
  norm: string;
  desc: string;
  last?: boolean;
}) {
  return (
    <motion.div {...FADE_UP} className="relative flex-1 min-w-[230px]">
      <div
        className="relative h-full border p-6"
        style={{ borderColor: C.line, background: C.surface }}
      >
        <CornerTick pos="tl" />
        <CornerTick pos="br" />
        <div className="flex items-start justify-between mb-5">
          <span
            className="w-11 h-11 flex items-center justify-center border"
            style={{
              borderColor: `${C.blue}55`,
              background: `${C.blue}12`,
              color: C.blue,
            }}
          >
            <Icon size={20} strokeWidth={1.8} />
          </span>
          <span
            className="font-jetbrains text-[26px] font-bold leading-none"
            style={{ color: `${C.text}22` }}
          >
            {num}
          </span>
        </div>
        <h3
          className="font-sora text-[16px] font-bold mb-1"
          style={{ color: C.text }}
        >
          {title}
        </h3>
        <span
          className="font-jetbrains text-[10px] tracking-[0.16em]"
          style={{ color: C.orange }}
        >
          {norm}
        </span>
        <p
          className="text-[13px] leading-relaxed mt-3"
          style={{ color: C.textSec }}
        >
          {desc}
        </p>
      </div>
      {!last && (
        <div
          aria-hidden
          className="hidden lg:flex absolute top-1/2 -right-[26px] w-[26px] items-center justify-center z-10"
        >
          <ArrowRight size={15} style={{ color: C.orange }} />
        </div>
      )}
    </motion.div>
  );
}

// ── Tarjeta de motor normativo ────────────────────────────────────────────────
function EngineCard({
  icon: Icon,
  name,
  norm,
  desc,
}: {
  icon: React.ElementType;
  name: string;
  norm: string;
  desc: string;
}) {
  return (
    <motion.div
      {...FADE_UP}
      className="relative border p-5"
      style={{ borderColor: C.line, background: C.base }}
    >
      <div className="flex items-center gap-3 mb-3">
        <span
          className="w-9 h-9 flex items-center justify-center border shrink-0"
          style={{
            borderColor: C.line,
            background: C.elevated,
            color: C.orange,
          }}
        >
          <Icon size={17} strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h3
            className="font-sora text-[14px] font-bold truncate"
            style={{ color: C.text }}
          >
            {name}
          </h3>
          <span
            className="font-jetbrains text-[10px] tracking-[0.14em]"
            style={{ color: C.blue }}
          >
            {norm}
          </span>
        </div>
      </div>
      <p className="text-[12.5px] leading-relaxed" style={{ color: C.textSec }}>
        {desc}
      </p>
    </motion.div>
  );
}

// ── Fila de módulo de obra ────────────────────────────────────────────────────
function SiteRow({
  icon: Icon,
  title,
  desc,
}: {
  icon: React.ElementType;
  title: string;
  desc: string;
}) {
  return (
    <motion.div
      {...FADE_UP}
      className="flex items-start gap-4 border-b py-5 last:border-b-0"
      style={{ borderColor: C.lineSoft }}
    >
      <span
        className="w-10 h-10 flex items-center justify-center border shrink-0"
        style={{ borderColor: C.line, background: C.elevated, color: C.blue }}
      >
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <div>
        <h3
          className="font-sora text-[15px] font-bold mb-1"
          style={{ color: C.text }}
        >
          {title}
        </h3>
        <p
          className="text-[13px] leading-relaxed"
          style={{ color: C.textSec }}
        >
          {desc}
        </p>
      </div>
    </motion.div>
  );
}

// ── FAQ ───────────────────────────────────────────────────────────────────────
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b" style={{ borderColor: C.lineSoft }}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-4 py-5 text-left"
      >
        <span
          className="font-sora text-[14.5px] font-semibold"
          style={{ color: C.text }}
        >
          {q}
        </span>
        <ChevronDown
          size={17}
          className="shrink-0 transition-transform duration-200"
          style={{
            color: C.orange,
            transform: open ? "rotate(180deg)" : "none",
          }}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <p
              className="pb-5 text-[13.5px] leading-relaxed max-w-3xl"
              style={{ color: C.textSec }}
            >
              {a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── LANDING ───────────────────────────────────────────────────────────────────
export default function HighEndLanding() {
  const normStrip = [
    "NCh 1156",
    "RIC N°1–19",
    "RIDAA",
    "DS N°66",
    "NCh 853",
    "NCh 433",
    "OGUC",
    "Ley 21.718",
    "F30-1",
    "Mercado Público",
  ];

  const faqs = [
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

  return (
    <div
      className="min-h-screen font-sans"
      style={
        {
          background: C.base,
          color: C.text,
          // ⚠ FIX (22-jul-2026): el titular del hero y los títulos de sección
          // salían NEGROS sobre el fondo oscuro — ilegibles. Causa:
          // globals.css aplica `h1..h6 { color: var(--text-primary) }`, y un
          // selector de elemento GANA sobre el color heredado del contenedor.
          // El landing usa su propia paleta oscura, independiente del tema de
          // la app, así que redefinimos aquí las variables de texto: toda
          // regla global las resuelve a la paleta del landing y el problema
          // no puede reaparecer en títulos nuevos.
          "--text-primary": C.text,
          "--text-secondary": C.textSec,
          "--text-muted": C.textMuted,
        } as React.CSSProperties
      }
    >
      <TopNav />

      {/* ── HERO ── */}
      <section className="relative pt-32 pb-20 px-5 overflow-hidden">
        <BlueprintGrid />
        <div className="relative mx-auto max-w-7xl grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 border px-3 py-1.5 mb-7"
              style={{
                borderColor: `${C.orange}44`,
                background: `${C.orange}0D`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: C.orange }}
              />
              <span
                className="font-jetbrains text-[10.5px] tracking-[0.22em] uppercase"
                style={{ color: C.orange }}
              >
                ERP de construcción · Normativa chilena
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08 }}
              className="font-sora font-extrabold tracking-tight leading-[1.04] text-4xl md:text-6xl mb-6"
            >
              De la cubicación
              <br />
              a la propuesta.
              <br />
              <span style={{ color: C.orange }}>Sin planillas sueltas.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16 }}
              className="text-[15.5px] leading-relaxed max-w-xl mb-9"
              style={{ color: C.textSec }}
            >
              ObraPro toma tu obra desde la cubicación, arma el presupuesto con
              cierre NCh 1156, programa el Gantt y exporta la propuesta lista
              para presentar. Lo que hoy vive repartido en cinco planillas
              desconectadas, en un solo sistema que calcula con la norma.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.24 }}
              className="flex flex-wrap items-center gap-4"
            >
              <Link
                href="/login"
                className="group inline-flex items-center gap-2.5 font-sora text-[14px] font-bold px-7 py-3.5 transition-transform hover:-translate-y-0.5"
                style={{ background: C.orange, color: "#0B0E13" }}
              >
                Ingresar al sistema
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </Link>
              <a
                href="#flujo"
                className="inline-flex items-center gap-2.5 font-sora text-[14px] font-semibold px-7 py-3.5 border"
                style={{ borderColor: C.line, color: C.textSec }}
              >
                Ver el flujo de trabajo
              </a>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="hidden lg:block"
          >
            <TitleBlock />
          </motion.div>
        </div>
      </section>

      <SafetyTape />

      {/* ── FRANJA DE NORMAS ── */}
      <section
        className="border-b py-5"
        style={{ borderColor: C.line, background: C.surface }}
      >
        <div className="mx-auto max-w-7xl px-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          {normStrip.map((n) => (
            <span
              key={n}
              className="font-jetbrains text-[11px] tracking-[0.18em] whitespace-nowrap"
              style={{ color: C.textMuted }}
            >
              {n}
            </span>
          ))}
        </div>
      </section>

      {/* ── EL FLUJO (WEDGE) ── */}
      <section id="flujo" className="relative py-24 px-5">
        <div className="mx-auto max-w-7xl">
          <SheetLabel code="LÁM. 01" title="El flujo de trabajo" />
          <motion.h2
            {...FADE_UP}
            className="font-sora font-extrabold tracking-tight text-3xl md:text-5xl mb-4 max-w-3xl"
          >
            La cadena completa de una obra,{" "}
            <span style={{ color: C.blue }}>conectada de punta a punta.</span>
          </motion.h2>
          <motion.p
            {...FADE_UP}
            className="text-[14.5px] leading-relaxed max-w-2xl mb-14"
            style={{ color: C.textSec }}
          >
            Cada etapa alimenta a la siguiente. Cambias una cantidad en la
            cubicación y el presupuesto, el programa y la propuesta se
            recalculan. Nada se copia a mano entre planillas.
          </motion.p>

          <div className="flex flex-col lg:flex-row gap-5 lg:gap-[26px]">
            <FlowStep
              num="01"
              icon={Ruler}
              title="Cubicación"
              norm="CATÁLOGO DE PARTIDAS"
              desc="Cubica por partida con catálogo de perfiles, hormigones y terminaciones. Cantidades trazables, no celdas sueltas."
            />
            <FlowStep
              num="02"
              icon={Calculator}
              title="Presupuesto"
              norm="CIERRE NCh 1156"
              desc="APU por partida y cierre financiero completo: costo directo, gastos generales, imprevistos, utilidad e IVA."
            />
            <FlowStep
              num="03"
              icon={CalendarRange}
              title="Programación"
              norm="GANTT · RUTA CRÍTICA"
              desc="Las partidas se convierten en tareas con duraciones y dependencias. Ruta crítica calculada, avance contra plan."
            />
            <FlowStep
              num="04"
              icon={FileOutput}
              title="Propuesta"
              norm="PDF · EXCEL"
              desc="Exporta el presupuesto con su desglose normativo y el programa de obra, listos para presentar al mandante."
              last
            />
          </div>
        </div>
      </section>

      <SafetyTape />

      {/* ── MOTORES NORMATIVOS ── */}
      <section
        id="motores"
        className="relative py-24 px-5"
        style={{ background: C.surface }}
      >
        <div className="mx-auto max-w-7xl">
          <SheetLabel code="LÁM. 02" title="Motores de cálculo normativo" />
          <motion.h2
            {...FADE_UP}
            className="font-sora font-extrabold tracking-tight text-3xl md:text-5xl mb-4 max-w-3xl"
          >
            La norma chilena,{" "}
            <span style={{ color: C.orange }}>como motor de cálculo.</span>
          </motion.h2>
          <motion.p
            {...FADE_UP}
            className="text-[14.5px] leading-relaxed max-w-2xl mb-14"
            style={{ color: C.textSec }}
          >
            Cada especialidad calcula contra su reglamento y genera la memoria
            técnica que piden DOM y SEC. Donde una constante no está verificada
            contra la norma vigente, el sistema lo advierte — nunca lo inventa.
          </motion.p>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <EngineCard
              icon={Zap}
              name="Eléctrico"
              norm="RIC N°1–19 · SEC"
              desc="Demanda, alimentadores, caída de tensión, protecciones y memoria explicativa para el trámite SEC."
            />
            <EngineCard
              icon={Droplets}
              name="Sanitario"
              norm="RIDAA · NCh 2485"
              desc="Dotaciones, diámetros y pérdidas de carga con memoria para el proyecto domiciliario."
            />
            <EngineCard
              icon={Flame}
              name="Gas"
              norm="DS N°66 · DS N°20"
              desc="Potencias, tiraje y ventilaciones para instalaciones interiores de gas."
            />
            <EngineCard
              icon={Thermometer}
              name="Térmico"
              norm="NCh 853 · RES. 1636"
              desc="Transmitancia por zona térmica, verificación de envolvente y PDA."
            />
            <EngineCard
              icon={Building2}
              name="Estructural"
              norm="NCh 433 · NCh 430"
              desc="Zonificación sísmica, clasificación de suelo y coeficiente sísmico de diseño."
            />
            <EngineCard
              icon={Landmark}
              name="Cierre financiero"
              norm="NCh 1156"
              desc="Cascada CD → GG → imprevistos → utilidad → IVA, con porcentajes configurables por proyecto."
            />
          </div>
        </div>
      </section>

      <SafetyTape />

      {/* ── CONTROL DE OBRA ── */}
      <section id="obra" className="relative py-24 px-5">
        <div className="mx-auto max-w-7xl grid lg:grid-cols-2 gap-14 items-start">
          <div>
            <SheetLabel code="LÁM. 03" title="Control de obra" />
            <motion.h2
              {...FADE_UP}
              className="font-sora font-extrabold tracking-tight text-3xl md:text-5xl mb-4"
            >
              Lo que pasa en terreno,{" "}
              <span style={{ color: C.blue }}>queda registrado.</span>
            </motion.h2>
            <motion.p
              {...FADE_UP}
              className="text-[14.5px] leading-relaxed mb-8"
              style={{ color: C.textSec }}
            >
              El presupuesto que ganó la licitación es el mismo que controla la
              ejecución: estados de pago contra avance real, subcontratos con
              su respaldo laboral y el libro de obras al día.
            </motion.p>
          </div>

          <div
            className="border px-6"
            style={{ borderColor: C.line, background: C.surface }}
          >
            <SiteRow
              icon={FileSpreadsheet}
              title="Estados de Pago (EDP)"
              desc="Generados desde el avance por partida, con retenciones y flujo de aprobación del mandante."
            />
            <SiteRow
              icon={ClipboardList}
              title="Parte diario"
              desc="Registro de cuadrillas, actividades y condiciones de la jornada, con cola offline para terreno sin señal."
            />
            <SiteRow
              icon={Users}
              title="Subcontratos y F30-1"
              desc="Control de contratos, avances y cumplimiento laboral antes de autorizar cada pago."
            />
            <SiteRow
              icon={BookOpen}
              title="Libro de obras"
              desc="Anotaciones con folio correlativo y trazabilidad de quién escribió qué y cuándo."
            />
          </div>
        </div>
      </section>

      <SafetyTape />

      {/* ── FAQ ── */}
      <section
        id="faq"
        className="relative py-24 px-5"
        style={{ background: C.surface }}
      >
        <div className="mx-auto max-w-4xl">
          <SheetLabel code="LÁM. 04" title="Preguntas frecuentes" />
          <motion.h2
            {...FADE_UP}
            className="font-sora font-extrabold tracking-tight text-3xl md:text-4xl mb-10"
          >
            Preguntas frecuentes
          </motion.h2>
          <div className="border-t" style={{ borderColor: C.lineSoft }}>
            {faqs.map((f) => (
              <FaqItem key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA FINAL ── */}
      <section className="relative py-24 px-5 overflow-hidden">
        <BlueprintGrid />
        <div className="relative mx-auto max-w-4xl text-center">
          <motion.h2
            {...FADE_UP}
            className="font-sora font-extrabold tracking-tight text-3xl md:text-5xl mb-5"
          >
            Empieza con una obra real.
          </motion.h2>
          <motion.p
            {...FADE_UP}
            className="text-[15px] leading-relaxed max-w-xl mx-auto mb-9"
            style={{ color: C.textSec }}
          >
            Crea el proyecto, cubica la primera partida y mira cómo el
            presupuesto se arma solo. Esa es la prueba que importa.
          </motion.p>
          <motion.div {...FADE_UP}>
            <Link
              href="/login"
              className="group inline-flex items-center gap-2.5 font-sora text-[15px] font-bold px-9 py-4 transition-transform hover:-translate-y-0.5"
              style={{ background: C.orange, color: "#0B0E13" }}
            >
              Ingresar al sistema
              <ArrowRight
                size={17}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="border-t" style={{ borderColor: C.line, background: C.base }}>
        <div className="mx-auto max-w-7xl px-5 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <span
              className="w-8 h-8 flex items-center justify-center"
              style={{ background: C.orange }}
            >
              <HardHat size={15} strokeWidth={2.2} color="#0B0E13" />
            </span>
            <div className="leading-tight">
              <span
                className="font-sora font-bold text-[13.5px] block"
                style={{ color: C.text }}
              >
                ObraPro Chile
              </span>
              <span
                className="font-jetbrains text-[10px] tracking-[0.18em]"
                style={{ color: C.textMuted }}
              >
                ERP DE CONSTRUCCIÓN · SANTIAGO DE CHILE
              </span>
            </div>
          </div>
          <div className="flex items-center gap-7">
            <Link
              href="/legal/terminos"
              className="text-[12.5px]"
              style={{ color: C.textMuted }}
            >
              Términos legales
            </Link>
            <Link
              href="/legal/privacidad"
              className="text-[12.5px]"
              style={{ color: C.textMuted }}
            >
              Privacidad
            </Link>
            <span
              className="font-jetbrains text-[10.5px]"
              style={{ color: C.textMuted }}
            >
              © {new Date().getFullYear()}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
