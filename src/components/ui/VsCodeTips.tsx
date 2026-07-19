"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Command,
  Terminal,
  Search,
  Layers,
  Layout,
  Edit3,
  AlignLeft,
  EyeOff,
  Keyboard,
  Settings,
  GitBranch,
  Bug,
  FileJson,
  CheckCircle2,
  SlidersHorizontal,
  MousePointerClick,
} from "lucide-react";

type TipCategory = "atajos" | "personalizacion" | "git" | "depuracion";

interface Tip {
  id: string;
  title: string;
  description: string;
  shortcut?: string;
  macShortcut?: string;
  icon: React.ElementType;
  color: string;
  bgLight: string;
  border: string;
  videoUrl?: string;
  gifUrl?: string;
}

const categorizedTips: Record<TipCategory, Tip[]> = {
  atajos: [
    {
      id: "command-palette",
      title: "Paleta de Comandos",
      description:
        "Accede a todos los comandos disponibles basados en tu contexto actual.",
      shortcut: "Ctrl + Shift + P",
      macShortcut: "⌘ + Shift + P",
      icon: Command,
      color: "text-blue-500",
      bgLight: "bg-blue-50",
      border: "border-blue-100",
    },
    {
      id: "quick-open",
      title: "Apertura Rápida",
      description:
        "Busca y abre archivos rápidamente sin tener que usar el explorador.",
      shortcut: "Ctrl + P",
      macShortcut: "⌘ + P",
      icon: Search,
      color: "text-purple-500",
      bgLight: "bg-purple-50",
      border: "border-purple-100",
    },
    {
      id: "multi-cursor",
      title: "Multicursor",
      description:
        "Añade múltiples cursores para editar varias líneas al mismo tiempo.",
      shortcut: "Alt + Click",
      macShortcut: "Option + Click",
      icon: Edit3,
      color: "text-emerald-500",
      bgLight: "bg-emerald-50",
      border: "border-emerald-100",
    },
    {
      id: "terminal",
      title: "Terminal Integrada",
      description: "Abre la terminal sin salir de tu editor.",
      shortcut: "Ctrl + `",
      macShortcut: "⌃ + `",
      icon: Terminal,
      color: "text-[var(--text-secondary)]",
      bgLight: "bg-[var(--bg-elevated)]",
      border: "border-[var(--border-subtle)]",
    },
    {
      id: "split-editor",
      title: "Edición Lado a Lado",
      description:
        "Divide el editor para ver múltiples archivos simultáneamente.",
      shortcut: "Ctrl + \\",
      macShortcut: "⌘ + \\",
      icon: Layout,
      color: "text-amber-500",
      bgLight: "bg-amber-50",
      border: "border-amber-100",
    },
    {
      id: "zen-mode",
      title: "Modo Zen",
      description:
        "Oculta toda la interfaz excepto el código para una concentración total.",
      shortcut: "Ctrl + K, Z",
      macShortcut: "⌘ + K, Z",
      icon: EyeOff,
      color: "text-violet-500",
      bgLight: "bg-violet-50",
      border: "border-violet-100",
    },
  ],
  personalizacion: [
    {
      id: "settings-json",
      title: "Ajustes de Usuario (JSON)",
      description: "Abre tu configuración global directamente en formato JSON.",
      shortcut: "Ctrl + ,",
      macShortcut: "⌘ + ,",
      icon: FileJson,
      color: "text-orange-500",
      bgLight: "bg-orange-50",
      border: "border-orange-100",
    },
    {
      id: "format-on-save",
      title: "Formatear al Guardar",
      description:
        "Automatiza el formato añadiendo 'editor.formatOnSave': true en settings.",
      shortcut: "Auto",
      macShortcut: "Auto",
      icon: CheckCircle2,
      color: "text-emerald-500",
      bgLight: "bg-emerald-50",
      border: "border-emerald-100",
    },
    {
      id: "color-theme",
      title: "Tema de Color",
      description: "Cambia rápidamente el esquema de colores de tu editor.",
      shortcut: "Ctrl + K, Ctrl + T",
      macShortcut: "⌘ + K, ⌘ + T",
      icon: SlidersHorizontal,
      color: "text-indigo-500",
      bgLight: "bg-indigo-50",
      border: "border-indigo-100",
    },
    {
      id: "keyboard-shortcuts",
      title: "Mapas de Teclas",
      description: "Visualiza y personaliza todos tus atajos de teclado.",
      shortcut: "Ctrl + K, Ctrl + S",
      macShortcut: "⌘ + K, ⌘ + S",
      icon: Keyboard,
      color: "text-rose-500",
      bgLight: "bg-rose-50",
      border: "border-rose-100",
    },
  ],
  git: [
    {
      id: "compare-clipboard",
      title: "Comparar con Portapapeles",
      description:
        "Compara el archivo actual con el contenido que has copiado.",
      shortcut: "Ctrl + K, D",
      macShortcut: "⌘ + K, D",
      icon: Layers,
      color: "text-teal-500",
      bgLight: "bg-teal-50",
      border: "border-teal-100",
    },
    {
      id: "gutter-indicators",
      title: "Gutter / Diff Rápido",
      description:
        "Las barras a la izquierda del código (verde, azul, roja) muestran cambios de Git. Haz click en ellas para ver la diferencia.",
      shortcut: "Click Izq",
      macShortcut: "Click Izq",
      icon: MousePointerClick,
      color: "text-blue-500",
      bgLight: "bg-blue-50",
      border: "border-blue-100",
    },
    {
      id: "git-view",
      title: "Panel de Control de Código",
      description:
        "Abre rápidamente la vista de Git para hacer commits o stashes.",
      shortcut: "Ctrl + Shift + G",
      macShortcut: "⌃ + ⇧ + G",
      icon: GitBranch,
      color: "text-amber-600",
      bgLight: "bg-amber-50",
      border: "border-amber-100",
    },
  ],
  depuracion: [
    {
      id: "start-debug",
      title: "Iniciar Depuración",
      description: "Inicia la ejecución de tu código acoplado al debugger.",
      shortcut: "F5",
      macShortcut: "F5",
      icon: Bug,
      color: "text-red-500",
      bgLight: "bg-red-50",
      border: "border-red-100",
    },
    {
      id: "toggle-breakpoint",
      title: "Punto de Interrupción",
      description: "Añade o quita un breakpoint en la línea actual.",
      shortcut: "F9",
      macShortcut: "F9",
      icon: CheckCircle2,
      color: "text-rose-500",
      bgLight: "bg-rose-50",
      border: "border-rose-100",
    },
    {
      id: "step-over",
      title: "Paso a Paso (Step Over)",
      description: "Ejecuta la siguiente línea sin entrar en las funciones.",
      shortcut: "F10",
      macShortcut: "F10",
      icon: AlignLeft,
      color: "text-fuchsia-500",
      bgLight: "bg-fuchsia-50",
      border: "border-fuchsia-100",
    },
    {
      id: "step-into",
      title: "Entrar (Step Into)",
      description:
        "Entra a la función que se está llamando en la línea actual.",
      shortcut: "F11",
      macShortcut: "F11",
      icon: Layers,
      color: "text-purple-500",
      bgLight: "bg-purple-50",
      border: "border-purple-100",
    },
  ],
};

const tabs = [
  { id: "atajos", label: "Navegación Base", icon: Keyboard },
  { id: "personalizacion", label: "Personalización", icon: SlidersHorizontal },
  { id: "git", label: "Integración Git", icon: GitBranch },
  { id: "depuracion", label: "Testing & Debug", icon: Bug },
];

export function VsCodeTips() {
  const [isMac, setIsMac] = useState(false);
  const [activeTab, setActiveTab] = useState<TipCategory>("atajos");
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const currentTips = categorizedTips[activeTab];

  return (
    <section className="py-20 bg-[var(--bg-base)] min-h-screen relative overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 relative z-10">
        {/* Encabezado Principal */}
        <div className="flex flex-col md:flex-row justify-between items-end mb-12 gap-6">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100/50 text-sm font-bold text-blue-700 mb-6 border border-blue-200"
            >
              <Terminal size={16} />
              Nivel Avanzado
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-4xl md:text-5xl font-extrabold text-[var(--text-primary)] tracking-tight"
            >
              Domina tu{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
                Entorno
              </span>
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg text-[var(--text-secondary)] mt-4 font-medium"
            >
              Secretos extraídos profundamente de la documentación oficial de
              Visual Studio Code.
            </motion.p>
          </div>

          {/* Toggle Windows/Mac */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex p-1 bg-[var(--bg-elevated)]/60 rounded-xl"
          >
            <button
              onClick={() => setIsMac(false)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                !isMac
                  ? "bg-[var(--bg-surface)] text-blue-600 shadow-md"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Win / Linux
            </button>
            <button
              onClick={() => setIsMac(true)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                isMac
                  ? "bg-[var(--bg-surface)] text-blue-600 shadow-md"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              macOS
            </button>
          </motion.div>
        </div>

        {/* Navegación por Pestañas */}
        <div className="flex overflow-x-auto pb-4 mb-8 gap-2 scrollbar-hide">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TipCategory)}
                className={`
                  flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all whitespace-nowrap
                  ${
                    isActive
                      ? "bg-[var(--bg-surface)] text-white shadow-xl shadow-slate-900/20"
                      : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-sm"
                  }
                `}
              >
                <TabIcon
                  size={18}
                  className={isActive ? "text-blue-400" : "text-[var(--text-muted)]"}
                />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Grilla de Tips Activa */}
        <div className="min-h-[400px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {currentTips.map((tip, index) => {
                const Icon = tip.icon;
                const isHovered = hoveredId === tip.id;

                return (
                  <motion.div
                    key={tip.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.05 }}
                    onMouseEnter={() => setHoveredId(tip.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`
                      group relative p-8 rounded-3xl border transition-all duration-500 overflow-hidden bg-[var(--bg-surface)]
                      ${isHovered ? `shadow-2xl ${tip.border} -translate-y-1` : "border-[var(--border-subtle)] shadow-lg shadow-slate-200/50"}
                    `}
                  >
                    {/* Hover Glow Background */}
                    <div
                      className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-white via-white to-${tip.color.split("-")[1]}-50/30`}
                    />

                    <div
                      className={`
                      relative w-14 h-14 rounded-2xl flex items-center justify-center mb-6 
                      transition-all duration-500 transform group-hover:scale-110 group-hover:rotate-3
                      ${isHovered ? tip.bgLight : "bg-[var(--bg-base)] border border-[var(--border-subtle)] shadow-inner"} 
                      ${tip.color}
                    `}
                    >
                      <Icon size={26} strokeWidth={2} />
                    </div>

                    <h3 className="relative text-xl font-extrabold text-[var(--text-primary)] mb-3 group-hover:text-blue-600 transition-colors">
                      {tip.title}
                    </h3>

                    <p className="relative text-[var(--text-secondary)] font-medium leading-relaxed mb-8 flex-grow">
                      {tip.description}
                    </p>

                    <div className="relative mt-auto pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                        Comando / Acción
                      </span>
                      <div className="inline-flex gap-1 items-center bg-[var(--bg-elevated)]/80 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)]/60 shadow-sm">
                        <span className="text-sm font-mono font-bold text-[var(--text-primary)] tracking-tight">
                          {isMac ? tip.macShortcut : tip.shortcut}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
