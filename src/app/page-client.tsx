"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  ArrowRight,
  Menu,
  X,
  HardHat,
} from "lucide-react";

// ── Design System — Editorial / Ingeniería ────────────────────────────────
const D = {
  bg:       "#F9FAFB", // Gris muy claro
  surface:  "#FFFFFF", // Blanco puro
  border:   "#E5E7EB", // Bordes suaves
  borderHi: "#D1D5DB", // Bordes acentuados
  textPri:  "#111827", // Casi negro
  textSec:  "#4B5563", // Gris medio
  textMut:  "#9CA3AF", // Gris claro
  accent:   "#2563EB", // Azul corporativo serio
};

// ── Animaciones sutiles ───────────────────────────────────────────────────
const FADE_UP = {
  initial:     { opacity: 0, y: 15 },
  whileInView: { opacity: 1, y: 0 },
  viewport:    { once: true, margin: "-40px" },
  transition:  { duration: 0.5, ease: "easeOut" },
};

// ── Navegación ────────────────────────────────────────────────────────────
function TopNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 transition-all duration-200"
      style={{
        background: scrolled ? `${D.surface}F2` : "transparent",
        borderBottom: scrolled ? `1px solid ${D.border}` : "1px solid transparent",
        backdropFilter: scrolled ? "blur(8px)" : "none",
      }}
    >
      <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-7 h-7 flex items-center justify-center bg-black text-white rounded-sm">
            <HardHat size={14} strokeWidth={2} />
          </div>
          <span className="font-bold text-[15px] tracking-tight text-black">
            ObraPro
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          <Link href="/login" className="text-[13px] font-medium text-black hover:text-gray-600 transition-colors">
            Acceso Clientes
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-[13px] font-medium px-4 py-2 bg-black text-white rounded-sm hover:bg-gray-900 transition-colors"
          >
            Iniciar Sesión
            <ArrowRight size={14} />
          </Link>
        </nav>

        <button
          className="md:hidden p-2 text-black"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t bg-white overflow-hidden"
            style={{ borderColor: D.border }}
          >
            <div className="px-6 py-4 flex flex-col gap-4">
              <Link
                href="/login"
                className="text-[14px] font-medium text-black text-center py-2 border rounded-sm"
              >
                Acceso Clientes
              </Link>
              <Link
                href="/login"
                className="text-[14px] font-medium bg-black text-white text-center py-2 rounded-sm"
              >
                Iniciar Sesión
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

// ── HERO ──────────────────────────────────────────────────────────────────
function HeroSection() {
  return (
    <section className="pt-32 pb-24 px-6 border-b" style={{ borderColor: D.border }}>
      <div className="mx-auto max-w-4xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-black mb-6 leading-[1.1]">
            Sistema de Gestión Integral para la Construcción Chilena.
          </h1>
          <p className="text-[16px] md:text-[18px] text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed">
            Plataforma ERP diseñada para constructoras. Centraliza el control de presupuestos, programación de obra, estados de pago y cumplimiento normativo en un único entorno.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 text-[14px] font-medium px-8 py-3.5 bg-black text-white rounded-sm hover:bg-gray-900 transition-colors w-full sm:w-auto"
            >
              Ingresar al Sistema
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ── MÓDULOS DEL SISTEMA ───────────────────────────────────────────────────
const MODULES = [
  {
    title: "Estudio y Propuesta",
    items: [
      "Cubicación por partidas.",
      "Análisis de Precios Unitarios (APU).",
      "Cierre financiero (NCh 1156).",
      "Programación Gantt y Ruta Crítica."
    ]
  },
  {
    title: "Control de Ejecución",
    items: [
      "Parte diario de obra y asistencia.",
      "Gestión de subcontratos (F30-1).",
      "Control de bodega e inventario.",
      "Documentación y libro de obras."
    ]
  },
  {
    title: "Administración y Finanzas",
    items: [
      "Estados de Pago (EDP) contra avance.",
      "Flujo de caja del proyecto.",
      "Gestión de facturación y cobros.",
      "Control de gastos operacionales."
    ]
  },
  {
    title: "Ingeniería y Normativa",
    items: [
      "Cálculos de instalaciones (RIC, RIDAA).",
      "Verificación térmica (NCh 853).",
      "Análisis estructural básico (NCh 433).",
      "Generación de memorias explicativas."
    ]
  }
];

function ModulesSection() {
  return (
    <section className="py-24 px-6 bg-white border-b" style={{ borderColor: D.border }}>
      <div className="mx-auto max-w-6xl">
        <motion.div {...FADE_UP} className="mb-16">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-black mb-4">
            Arquitectura de la Plataforma
          </h2>
          <p className="text-[15px] text-gray-600 max-w-3xl">
            ObraPro estructura la información en cuatro pilares fundamentales, cubriendo el ciclo de vida completo del proyecto de construcción, desde la licitación hasta la recepción definitiva.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-x-8 gap-y-12">
          {MODULES.map((mod, i) => (
            <motion.div
              key={mod.title}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="flex flex-col"
            >
              <div className="pb-4 border-b border-gray-200 mb-4 flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-black uppercase tracking-wide">
                  {String(i + 1).padStart(2, "0")} — {mod.title}
                </h3>
              </div>
              <ul className="space-y-3">
                {mod.items.map((item, j) => (
                  <li key={j} className="flex items-start gap-3">
                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full mt-2 shrink-0" />
                    <span className="text-[14px] text-gray-600 leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── FOOTER ────────────────────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="py-12 px-6 bg-gray-50">
      <div className="mx-auto max-w-6xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 flex items-center justify-center bg-black text-white rounded-sm">
            <HardHat size={12} strokeWidth={2} />
          </div>
          <span className="font-bold text-[13px] text-black">
            ObraPro Chile © {new Date().getFullYear()}
          </span>
        </div>
        
        <div className="flex items-center gap-6">
          <Link href="/legal/terminos" className="text-[12px] text-gray-500 hover:text-black transition-colors">
            Términos Legales
          </Link>
          <Link href="/legal/privacidad" className="text-[12px] text-gray-500 hover:text-black transition-colors">
            Privacidad
          </Link>
        </div>
      </div>
    </footer>
  );
}

// ── ROOT EXPORT ───────────────────────────────────────────────────────────
export default function EditorialLanding() {
  return (
    <div className="min-h-screen font-sans bg-gray-50">
      <TopNav />
      <HeroSection />
      <ModulesSection />
      <Footer />
    </div>
  );
}
