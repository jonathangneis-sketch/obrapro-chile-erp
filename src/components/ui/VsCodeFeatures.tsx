"use client";

import React from "react";
import { motion } from "framer-motion";
import { Settings, Code2, Bug, GitBranch, TerminalSquare } from "lucide-react";

const features = [
  {
    id: "setup",
    title: "Configurar",
    description:
      "Personaliza VS Code para adaptarlo a tu flujo de trabajo. Configura atajos de teclado, ajusta la configuración, gestiona extensiones y crea perfiles para diferentes proyectos.",
    icon: Settings,
    color: "from-blue-500 to-indigo-500",
    shadow: "shadow-blue-500/20",
  },
  {
    id: "edit",
    title: "Código de edición",
    description:
      "Aprovecha potentes funciones de edición como IntelliSense para completar inteligentemente, navegación de código para avanzar rápidamente por tu base de código, herramientas de refactorización y fragmentos.",
    icon: Code2,
    color: "from-purple-500 to-pink-500",
    shadow: "shadow-purple-500/20",
  },
  {
    id: "build",
    title: "Construcción, depuración y prueba",
    description:
      "Ejecuta tareas para automatizar tu proceso de compilación, usa el depurador integrado con soporte para muchos lenguajes y ejecuta tus pruebas directamente desde el editor.",
    icon: Bug,
    color: "from-amber-500 to-orange-500",
    shadow: "shadow-amber-500/20",
  },
  {
    id: "vcs",
    title: "Control de versiones",
    description:
      "VS Code ha integrado soporte para Git con funciones para staging y committing, gestión de ramas, resolución de conflictos de fusiones y colaboración en GitHub.",
    icon: GitBranch,
    color: "from-emerald-500 to-teal-500",
    shadow: "shadow-emerald-500/20",
  },
  {
    id: "terminal",
    title: "Terminal",
    description:
      "Usa el terminal integrado para ejecutar comandos sin salir del editor. Configura perfiles de terminal, aprovecha la integración de shell y personaliza la apariencia del terminal.",
    icon: TerminalSquare,
    color: "from-slate-700 to-slate-900",
    shadow: "shadow-slate-500/20",
  },
];

export function VsCodeFeatures() {
  return (
    <section className="py-24 bg-[var(--bg-base)] min-h-screen relative overflow-hidden flex items-center">
      {/* Subtle background effects */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-100/50 blur-[100px] mix-blend-multiply" />
        <div className="absolute top-[30%] right-[-10%] w-[30%] h-[50%] rounded-full bg-indigo-100/50 blur-[100px] mix-blend-multiply" />
      </div>

      <div className="max-w-7xl mx-auto px-6 relative z-10 w-full">
        {/* Header */}
        <div className="text-center mb-20 max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm text-sm font-bold text-[var(--text-secondary)] mb-8"
          >
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            Productividad Integrada
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[var(--text-primary)] tracking-tight mb-6"
          >
            Características del{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
              editor principal
            </span>
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-lg md:text-xl text-[var(--text-secondary)] leading-relaxed font-medium"
          >
            Visual Studio Code incluye un conjunto completo de funciones
            integradas para la edición productiva de código, la depuración y el
            control de versiones. Esta sección cubre las capacidades básicas
            disponibles desde el primer momento.
          </motion.p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;

            // Layout logic to center the last row if odd number of items
            const isLastRowCenter =
              index === features.length - 1 && features.length % 3 !== 0;
            const gridClass = isLastRowCenter
              ? "lg:col-start-2 lg:col-span-1 md:col-span-2"
              : "";

            return (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ y: -8 }}
                className={`
                  ${gridClass} group relative bg-[var(--bg-surface)] rounded-3xl p-8 border border-[var(--border-subtle)]/60 
                  shadow-xl shadow-slate-200/40 hover:shadow-2xl hover:shadow-slate-300/50 
                  transition-all duration-300 overflow-hidden flex flex-col
                `}
              >
                {/* Subtle gradient overlay on hover */}
                <div
                  className={`absolute inset-0 opacity-0 group-hover:opacity-[0.02] transition-opacity duration-500 bg-gradient-to-br ${feature.color}`}
                />

                {/* Icon Container */}
                <div
                  className={`
                  w-14 h-14 rounded-2xl flex items-center justify-center mb-8
                  bg-gradient-to-br ${feature.color} text-white shadow-lg ${feature.shadow}
                  transform group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-500
                `}
                >
                  <Icon size={28} strokeWidth={2} />
                </div>

                {/* Content */}
                <h3 className="text-xl font-extrabold text-[var(--text-primary)] mb-3 group-hover:text-blue-600 transition-colors duration-300">
                  {feature.title}
                </h3>

                <p className="text-[var(--text-secondary)] font-medium leading-relaxed flex-grow">
                  {feature.description}
                </p>

                {/* Decorative border bottom */}
                <div
                  className={`
                  absolute bottom-0 left-0 h-1 w-0 bg-gradient-to-r ${feature.color}
                  group-hover:w-full transition-all duration-500 ease-out
                `}
                />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
