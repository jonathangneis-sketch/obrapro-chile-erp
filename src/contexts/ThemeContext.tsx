"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

// ── Tipos ──────────────────────────────────────────────────────────────────

export type ThemeId =
  | "ingenieria-clasica"
  | "ocean"
  | "emerald"
  | "royal"
  | "sunset"
  | "light-enterprise"
  | "midnight"
  | "graphite";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  preview: { bg: string; primary: string; accent: string };
  dark: boolean;
  tags: string[];
}

// ── Definiciones de temas ──────────────────────────────────────────────────

export const THEMES: ThemeDefinition[] = [
  {
    id: "ingenieria-clasica",
    name: "Ingeniería Clásica",
    description: "Oscuro técnico. Inspirado en Autodesk, ETAP y Bentley.",
    preview: { bg: "#08090c", primary: "#00B4D8", accent: "#E20613" },
    dark: true,
    tags: ["Default", "Dark", "Técnico"],
  },
  {
    id: "ocean",
    name: "Ocean",
    description: "Tecnología y agua. Azul profundo con acentos cyan.",
    preview: { bg: "#030d1a", primary: "#00B8D9", accent: "#3B82F6" },
    dark: true,
    tags: ["Dark", "Moderno"],
  },
  {
    id: "emerald",
    name: "Emerald",
    description: "Sustentabilidad y BIM verde. Energía renovable.",
    preview: { bg: "#020d09", primary: "#10B981", accent: "#34D399" },
    dark: true,
    tags: ["Dark", "BIM", "Verde"],
  },
  {
    id: "royal",
    name: "Royal",
    description: "Premium y futurista. Inspirado en Linear y Arc Browser.",
    preview: { bg: "#060311", primary: "#7C3AED", accent: "#A855F7" },
    dark: true,
    tags: ["Dark", "Premium", "Linear"],
  },
  {
    id: "sunset",
    name: "Sunset",
    description: "Moderno y creativo. Más amigable y cálido.",
    preview: { bg: "#0f0805", primary: "#F97316", accent: "#FB7185" },
    dark: true,
    tags: ["Dark", "Creativo"],
  },
  {
    id: "light-enterprise",
    name: "Light Enterprise",
    description: "Sidebar oscura + contenido claro. Inspirado en Procore y ACC.",
    preview: { bg: "#f8fafc", primary: "#1B365D", accent: "#E20613" },
    dark: false,
    tags: ["Light", "Enterprise", "Procore"],
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Neutro oscuro absoluto. Inspirado en Linear y Raycast.",
    preview: { bg: "#09090b", primary: "#6366f1", accent: "#8b5cf6" },
    dark: true,
    tags: ["Dark", "Software", "Linear"],
  },
  {
    id: "graphite",
    name: "Graphite",
    description: "Negro puro + grises. Inspirado en Vercel y GitHub Copilot.",
    preview: { bg: "#000000", primary: "#ffffff", accent: "#3b82f6" },
    dark: true,
    tags: ["Dark", "Minimal", "Vercel"],
  },
];

// ── Contexto ───────────────────────────────────────────────────────────────

interface ThemeContextValue {
  theme: ThemeId;
  themeDefinition: ThemeDefinition;
  setTheme: (id: ThemeId) => void;
  themes: ThemeDefinition[];
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "ingenieria-clasica",
  themeDefinition: THEMES[0],
  setTheme: () => {},
  themes: THEMES,
  isDark: true,
});

export function useTheme() {
  return useContext(ThemeContext);
}

// ── Provider ───────────────────────────────────────────────────────────────

const STORAGE_KEY = "estudios-mvp-theme";
const DEFAULT_THEME: ThemeId = "ingenieria-clasica";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);

  // Cargar preferencia guardada
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
      if (saved && THEMES.find((t) => t.id === saved)) {
        applyTheme(saved);
        setThemeState(saved);
      } else {
        applyTheme(DEFAULT_THEME);
      }
    } catch {
      applyTheme(DEFAULT_THEME);
    }
  }, []);

  const applyTheme = (id: ThemeId) => {
    const def = THEMES.find((t) => t.id === id) ?? THEMES[0];
    const root = document.documentElement;
    // Aplicar data-theme para CSS variables
    root.setAttribute("data-theme", id);
    // Light Enterprise usa body claro — resto oscuro
    if (def.dark) {
      root.classList.remove("light-theme");
    } else {
      root.classList.add("light-theme");
    }
  };

  const setTheme = useCallback((id: ThemeId) => {
    applyTheme(id);
    setThemeState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // SSR safety
    }
  }, []);

  const themeDefinition = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <ThemeContext.Provider
      value={{
        theme,
        themeDefinition,
        setTheme,
        themes: THEMES,
        isDark: themeDefinition.dark,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
