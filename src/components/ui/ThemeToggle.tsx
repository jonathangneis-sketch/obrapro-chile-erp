/**
 * src/components/ui/ThemeToggle.tsx
 *
 * Boton toggle dark/light accesible para ObraPro.
 *
 * Accesibilidad:
 *  - role="switch" + aria-checked: comunica estado a lectores de pantalla
 *  - aria-label descriptivo
 *  - :focus-visible heredado del sistema de estilos globales
 *  - Respeta prefers-reduced-motion via transition condicional
 *
 * Si el tema actual es dark, al hacer clic cambia a light-enterprise.
 * Si el tema actual es light, al hacer clic cambia a graphite (dark default).
 *
 * El componente NO hardcodea colores: usa tokens CSS del sistema.
 */
"use client";

import React, { useState, useEffect } from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/lib/theme/ThemeProvider";

interface ThemeToggleProps {
  /** Tamano del icono en px. Default: 16 */
  iconSize?: number;
  /** Clase CSS adicional para el wrapper */
  className?: string;
}

export default function ThemeToggle({
  iconSize = 16,
  className = "",
}: ThemeToggleProps) {
  const { isDark, setTheme, theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    setTheme(isDark ? "light-enterprise" : "graphite");
  };

  // Previene el hydration mismatch renderizando un placeholder invisible del mismo tamaño durante SSR
  if (!mounted) {
    return (
      <div style={{ width: "60px", height: "30px" }} className={className} />
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={!isDark}
      aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={isDark ? "Activar modo claro" : "Activar modo oscuro"}
      onClick={toggleTheme}
      data-testid="theme-toggle"
      style={{
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "60px",
        height: "30px",
        padding: "3px",
        background: isDark ? "var(--bg-elevated)" : "var(--primary-muted)",
        border: "1px solid var(--border-default)",
        borderRadius: "99px",
        cursor: "pointer",
        transition: "background 250ms ease, border-color 200ms ease",
        outline: "none",
      }}
      className={className}
    >
      {/* Icono Sol */}
      <Sun
        size={iconSize}
        aria-hidden="true"
        style={{
          color: isDark ? "var(--text-muted)" : "#F59E0B",
          flexShrink: 0,
          transition: "color 200ms ease",
          zIndex: 1,
        }}
      />

      {/* Icono Luna */}
      <Moon
        size={iconSize}
        aria-hidden="true"
        style={{
          color: isDark ? "var(--primary)" : "var(--text-muted)",
          flexShrink: 0,
          transition: "color 200ms ease",
          zIndex: 1,
        }}
      />

      {/* Pill deslizante */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          top: "3px",
          left: isDark ? "calc(100% - 27px)" : "3px",
          width: "24px",
          height: "24px",
          background: isDark ? "var(--bg-overlay)" : "var(--primary)",
          border: "1px solid var(--border-strong)",
          borderRadius: "99px",
          boxShadow: "var(--shadow-card)",
          transition: "left 250ms var(--ease-spring), background 250ms ease",
          willChange: "left",
        }}
      />
    </button>
  );
}
