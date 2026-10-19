"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Botón circular para alternar entre Modo Claro (🌙) y Modo Oscuro (☀️).
 * Inspirado en el diseño circular minimalista con micro-animación de transición.
 */
export function ThemeToggle({ className, size = "md" }: ThemeToggleProps) {
  const { isDark, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toggle = () => {
    setTheme(isDark ? "obrapro-canvas" : "graphite");
  };

  const dimensiones = {
    sm: "w-8 h-8",
    md: "w-9 h-9 sm:w-10 sm:h-10",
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
        "relative rounded-full flex items-center justify-center cursor-pointer select-none shrink-0 transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] focus-visible:ring-offset-2",
        efectivoOscuro
          ? "bg-[#18181B] text-white border border-white/15 hover:bg-[#27272A] shadow-sm"
          : "bg-[#E5E7EB] text-[#0A0A0A] border border-black/10 hover:bg-[#DCDFE4] shadow-sm",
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
            <Sun size={iconoTamano} strokeWidth={2.2} className="text-white" />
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
              className="text-[#0A0A0A]"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

export default ThemeToggle;
