"use client";

/**
 * BIBLIOTECA TÉCNICA — Hub de normativas chilenas con búsqueda por texto
 * Sin stubs: todo link es funcional o referencia normativa real.
 */

import { useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen, ChevronLeft, Search, ExternalLink,
  Zap, Droplets, Flame, Thermometer, Building2,
  ShieldCheck, FileText, HardHat, BarChart3,
} from "lucide-react";

// ── Catálogo de normativas ────────────────────────────────────────────────────

interface NormaItem {
  codigo: string;
  titulo: string;
  categoria: string;
  organismo: string;
  descripcion: string;
  icon: React.ElementType;
  color: string;
  href: string;
  modulo?: string;
}

const NORMAS: NormaItem[] = [
  // Eléctrico
  { codigo: "RIC N°4",        titulo: "Reglamento Instalaciones Corrientes Fuertes", categoria: "Eléctrico",   organismo: "SEC",    descripcion: "Instalaciones eléctricas BT. Dimensionamiento de circuitos, protecciones y cuadros de carga según SEC.",           icon: Zap,        color: "#2D6BE4", href: "/dashboard/proyectos",               modulo: "Módulo Eléctrico"    },
  { codigo: "NCh Elec 4/2003",titulo: "Instalaciones de Consumo en Baja Tensión",   categoria: "Eléctrico",   organismo: "INN",    descripcion: "Requisitos mínimos para instalaciones domiciliarias de baja tensión. Complementa el RIC N°4.",                      icon: Zap,        color: "#2D6BE4", href: "/dashboard/normativas"                                             },
  // Gas
  { codigo: "DS N°66",        titulo: "Reglamento Instalaciones de Gas",            categoria: "Gas",         organismo: "SEC",    descripcion: "Instalaciones GLP y GN. Cálculo de tuberías, ventilación, presiones. Motor DS66 implementado en ObraPro.",          icon: Flame,      color: "#DC2626", href: "/dashboard/proyectos",               modulo: "Módulo Gas"          },
  { codigo: "DS N°20",        titulo: "Reglamento Servicios de Gas de Red",         categoria: "Gas",         organismo: "SEC",    descripcion: "Gas natural de red. Complementa el DS66 para redes domiciliarias de distribución GN.",                             icon: Flame,      color: "#DC2626", href: "/dashboard/normativas"                                             },
  // Sanitario
  { codigo: "NCh 2485",       titulo: "Instalaciones Domiciliarias Agua Potable",   categoria: "Sanitario",   organismo: "INN",    descripcion: "Dimensionamiento AP: caudales, presiones, materiales para redes de agua fría y caliente.",                          icon: Droplets,   color: "#0891B2", href: "/dashboard/proyectos",               modulo: "Módulo Sanitario"    },
  { codigo: "RIDAA",          titulo: "Reglamento Instalaciones Agua y Alcantarillado", categoria: "Sanitario", organismo: "SISS", descripcion: "Redes de alcantarillado domiciliario. Pendientes, diámetros y empalmes según SISS.",                                 icon: Droplets,   color: "#0891B2", href: "/dashboard/herramientas/ridda",      modulo: "Calculadora RIDDA"   },
  // Térmico
  { codigo: "OGUC Art. 4.1.10", titulo: "Acondicionamiento Térmico OGUC",          categoria: "Térmico",     organismo: "MINVU", descripcion: "Requisitos de aislación por zona climática. Transmitancia máxima en muros, techos y pisos.",                         icon: Thermometer,color: "#D97706", href: "/dashboard/proyectos",               modulo: "Módulo Térmico"      },
  { codigo: "NCh 853",        titulo: "Acondicionamiento Térmico — Envolvente",     categoria: "Térmico",     organismo: "INN",   descripcion: "Cálculo de transmitancia, puentes térmicos y condensación intersticial. Base del motor térmico.",                    icon: Thermometer,color: "#D97706", href: "/dashboard/proyectos",               modulo: "Módulo Térmico"      },
  // Estructural
  { codigo: "NCh 433:2026",   titulo: "Diseño Sísmico de Estructuras",              categoria: "Estructural", organismo: "INN",   descripcion: "Zonificación sísmica, espectros de diseño y coeficientes para Chile. Motor NCh433 implementado.",                    icon: Building2,  color: "#7C3AED", href: "/dashboard/normativas"                                             },
  { codigo: "NCh 430",        titulo: "Hormigón Armado — Requisitos de Diseño",     categoria: "Estructural", organismo: "INN",   descripcion: "Diseño de elementos HA: refuerzo mínimo, recubrimientos y verificaciones por resistencia y servicio.",               icon: Building2,  color: "#7C3AED", href: "/dashboard/normativas"                                             },
  // Seguridad
  { codigo: "DS N°594",       titulo: "Condiciones Sanitarias en Faenas de Construcción", categoria: "Seguridad", organismo: "MINSAL", descripcion: "EPP obligatorio, instalaciones sanitarias y primeros auxilios en obras. Registro en Libro de Obra.",            icon: ShieldCheck,color: "#16A34A", href: "/dashboard/construccion",            modulo: "Libro de Obra"       },
  // Economía
  { codigo: "NCh 1156",       titulo: "Presupuesto de Obras de Construcción",       categoria: "Economía",    organismo: "INN",   descripcion: "Estructura de capítulos y partidas para presupuestos. Base del motor APU y Presupuesto Maestro de ObraPro.",         icon: BarChart3,  color: "#D97706", href: "/dashboard/herramientas/presupuesto", modulo: "Presupuesto Maestro" },
  { codigo: "NCh 353",        titulo: "Cubicaciones de Obras",                      categoria: "Economía",    organismo: "INN",   descripcion: "Criterios de medición y cubicación de partidas. Complementa la NCh 1156 para estimaciones precisas.",                 icon: BarChart3,  color: "#D97706", href: "/dashboard/herramientas/cubicaciones", modulo: "Cubicaciones"       },
  // Urbanismo
  { codigo: "OGUC",           titulo: "Ordenanza General de Urbanismo y Construcción", categoria: "Urbanismo", organismo: "MINVU", descripcion: "Marco legal integral de la construcción chilena. Permisos DOM, rasantes, coeficientes y usos de suelo.",            icon: HardHat,    color: "#1E3A5F", href: "/dashboard/permisos",                modulo: "Permisos y Normativa" },
  { codigo: "LGUC",           titulo: "Ley General de Urbanismo y Construcción",    categoria: "Urbanismo",   organismo: "MINVU", descripcion: "Ley orgánica que sustenta la OGUC. Define el régimen de permisos, recepciones de obras y sanciones.",                icon: FileText,   color: "#1E3A5F", href: "/dashboard/normativas"                                             },
];

const CATEGORIAS = ["Todas", "Eléctrico", "Gas", "Sanitario", "Térmico", "Estructural", "Seguridad", "Economía", "Urbanismo"];

// ── Componente ────────────────────────────────────────────────────────────────

export default function BibliotecaPage() {
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("Todas");

  const normasFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return NORMAS.filter(n => {
      const matchCat = categoria === "Todas" || n.categoria === categoria;
      const matchQ   = !q || [n.codigo, n.titulo, n.descripcion, n.organismo, n.categoria]
        .some(s => s.toLowerCase().includes(q));
      return matchCat && matchQ;
    });
  }, [busqueda, categoria]);

  const card = { background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" } as React.CSSProperties;

  return (
    <div className="min-h-screen p-4 md:p-8 pb-24" style={{ background: "var(--bg-base)", color: "var(--text-primary)" }}>

      {/* Header */}
      <div className="flex items-center gap-3 mb-8 flex-wrap">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", color: "var(--text-secondary)" }}
        >
          <ChevronLeft size={14} /> Dashboard
        </Link>
        <div className="h-4 w-px" style={{ background: "var(--border-default)" }} />
        <div className="flex items-center gap-2">
          <BookOpen size={16} style={{ color: "var(--primary)" }} />
          <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            Biblioteca Técnica
          </span>
        </div>
      </div>

      {/* Título */}
      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
          Normativas Chilenas
        </h1>
        <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
          {NORMAS.length} normativas · RIC · DS66 · NCh · OGUC · DS594 — acceso directo a módulos activos
        </p>
      </div>

      {/* Buscador */}
      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--text-muted)" }} />
          <input
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por código, título, organismo o descripción..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-primary)" }}
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {CATEGORIAS.map(c => (
            <button
              key={c}
              onClick={() => setCategoria(c)}
              className="px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
              style={{
                background: categoria === c ? "var(--primary)" : "var(--bg-elevated)",
                color:      categoria === c ? "#fff"            : "var(--text-muted)",
                border:     `1px solid ${categoria === c ? "var(--primary)" : "var(--border-subtle)"}`,
              }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Sin resultados */}
      {normasFiltradas.length === 0 && (
        <div className="py-16 text-center rounded-xl border" style={card}>
          <Search size={32} className="mx-auto mb-4 opacity-20" style={{ color: "var(--text-muted)" }} />
          <p className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
            Sin resultados para &ldquo;{busqueda}&rdquo;
          </p>
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {normasFiltradas.map((n, i) => (
          <motion.div
            key={n.codigo}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            className="rounded-xl border overflow-hidden flex flex-col"
            style={card}
          >
            {/* Banda de color */}
            <div className="h-1 w-full" style={{ background: n.color }} />

            <div className="p-4 flex flex-col flex-1 gap-3">
              {/* Icono + código */}
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${n.color}18` }}>
                  <n.icon size={16} style={{ color: n.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded" style={{ background: `${n.color}18`, color: n.color }}>
                      {n.codigo}
                    </span>
                    <span className="text-[9px] font-semibold" style={{ color: "var(--text-muted)" }}>{n.organismo}</span>
                  </div>
                  <p className="text-xs font-black leading-tight" style={{ color: "var(--text-primary)" }}>{n.titulo}</p>
                </div>
              </div>

              {/* Descripción */}
              <p className="text-[10px] leading-relaxed flex-1" style={{ color: "var(--text-secondary)" }}>
                {n.descripcion}
              </p>

              {/* Footer */}
              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
                  {n.categoria}
                </span>
                <Link
                  href={n.href}
                  className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest transition-all hover:opacity-70"
                  style={{ color: n.modulo ? n.color : "var(--text-muted)" }}
                >
                  {n.modulo ? `${n.modulo} →` : <><ExternalLink size={10} /> Ver Normativas</>}
                </Link>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Nota */}
      <div className="mt-6 p-4 rounded-xl border" style={card}>
        <p className="text-[9px] uppercase tracking-widest leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Normativas con módulo activo tienen motor de cálculo implementado en ObraPro.
          Las demás redirigen a documentación oficial. Fuentes: SEC · MINVU · INN · SISS · MINSAL.
        </p>
      </div>
    </div>
  );
}
