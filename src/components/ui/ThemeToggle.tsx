"use client";

import React, { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

const suscribirVacio = () => () => {};

/**
 * Botón circular para alternar entre Modo Claro (🌙) y Modo Oscuro (☀️).
 * Inspirado en el diseño circular minimalista con micro-animación de transición.
 */
export function ThemeToggle({ className, size = "md" }: ThemeToggleProps) {
  const { isDark, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    suscribirVacio,
    () => true,
    () => false,
  );

  const toggle = () => {
    setTheme(isDark ? "obrapro-canvas" : "graphite");
  };

  // En pantallas táctiles el botón crece a 44 px (área mínima cómoda, también con guantes en obra).
  const dimensiones = {
    sm: "w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11",
    md: "w-9 h-9 sm:w-10 sm:h-10 pointer-coarse:w-11 pointer-coarse:h-11",
    lg: "w-11 h-11",
  }[size];

  const iconoTamano = {
    sm: 16,
    md: 18,
    lg: 20,
  }[size];

  // Durante SSR / primer render cliente evita parpadeo de hidratación
  const efectivoOscuro = mounted ? isDark : false;

  return (
    <motion.button
      type="button"
      onClick={toggle}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 450, damping: 25 }}
      aria-label={
        efectivoOscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
      }
      title={efectivoOscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      className={cn(
        "relative flex items-center justify-center cursor-pointer select-none shrink-0 transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2",
        // Tokens del tema: se adaptan solos a claro/oscuro (identidad ObraPro, sin hex ni sombras).
        "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-surface)]",
        dimensiones,
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {efectivoOscuro ? (
          <motion.div
            key="sun"
            initial={{ rotate: -45, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 45, scale: 0.65, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex items-center justify-center pointer-events-none"
          >
            <Sun size={iconoTamano} strokeWidth={2.2} className="text-[var(--text-primary)]" />
          </motion.div>
        ) : (
          <motion.div
            key="moon"
            initial={{ rotate: 45, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: -45, scale: 0.65, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex items-center justify-center pointer-events-none"
          >
            <Moon
              size={iconoTamano}
              strokeWidth={2.2}
              className="text-[var(--text-primary)]"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export default ThemeToggle;
