/**
 * src/lib/theme/theme.ts
 *
 * Fuente unica de verdad para el sistema de temas de ObraPro.
 * 0 dependencias: sin React, sin Firebase, sin DOM.
 */

export type ThemeId =
  | "obrapro-canvas"
  | "graphite"
  | "midnight"
  | "ingenieria-clasica"
  | "ocean"
  | "emerald"
  | "royal"
  | "sunset"
  | "light-enterprise"
  | "obrapro-industrial";

export type ThemeMode = "dark" | "light";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  preview: { bg: string; primary: string; accent: string };
  mode: ThemeMode;
  tags: string[];
}

export const THEMES: ReadonlyArray<ThemeDefinition> = [
  {
    // Diseño oficial (canvas). No tiene bloque [data-theme] propio: usa los
    // tokens de `:root` en globals.css (papel #F4F4F0, tinta #050505,
    // naranja #F97316), que es contra lo que están diseñadas las pantallas.
    id: "obrapro-canvas",
    name: "ObraPro",
    description: "Diseño oficial: papel, tinta y naranja de seguridad.",
    preview: { bg: "#F4F4F0", primary: "#050505", accent: "#F97316" },
    mode: "light",
    tags: ["Light", "Oficial", "Default"],
  },
  {
    id: "obrapro-industrial",
    name: "ObraPro Industrial",
    description: "Identidad oficial Dark Tech. OLED Black, Acero y Safety Orange.",
    preview: { bg: "#050505", primary: "#3f3f46", accent: "#FF4500" },
    mode: "dark",
    tags: ["Dark", "Tech"],
  },
  {
    id: "graphite",
    name: "Graphite",
    description: "Negro puro + grises. Minimalismo de alto contraste.",
    preview: { bg: "#000000", primary: "#ffffff", accent: "#3b82f6" },
    mode: "dark",
    tags: ["Dark", "Minimal"],
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Neutro oscuro absoluto. Inspirado en Linear y Raycast.",
    preview: { bg: "#09090b", primary: "#6366f1", accent: "#8b5cf6" },
    mode: "dark",
    tags: ["Dark", "Software"],
  },
  {
    id: "ingenieria-clasica",
    name: "Ingenieria Clasica",
    description: "Oscuro tecnico. Inspirado en Autodesk, ETAP y Bentley.",
    preview: { bg: "#08090c", primary: "#00B4D8", accent: "#E20613" },
    mode: "dark",
    tags: ["Dark", "Tecnico"],
  },
  {
    id: "ocean",
    name: "Ocean",
    description: "Tecnologia y agua. Azul profundo con acentos cyan.",
    preview: { bg: "#030d1a", primary: "#00B8D9", accent: "#3B82F6" },
    mode: "dark",
    tags: ["Dark", "Moderno"],
  },
  {
    id: "emerald",
    name: "Emerald",
    description: "Sustentabilidad y BIM verde. Energia renovable.",
    preview: { bg: "#020d09", primary: "#10B981", accent: "#34D399" },
    mode: "dark",
    tags: ["Dark", "BIM"],
  },
  {
    id: "royal",
    name: "Royal",
    description: "Premium y futurista. Inspirado en Linear y Arc Browser.",
    preview: { bg: "#060311", primary: "#7C3AED", accent: "#A855F7" },
    mode: "dark",
    tags: ["Dark", "Premium"],
  },
  {
    id: "sunset",
    name: "Sunset",
    description: "Moderno y creativo. Mas amigable y calido.",
    preview: { bg: "#0f0805", primary: "#F97316", accent: "#FB7185" },
    mode: "dark",
    tags: ["Dark", "Creativo"],
  },
  {
    id: "light-enterprise",
    name: "Light Enterprise",
    description: "Sidebar oscura + contenido claro. Inspirado en Procore.",
    preview: { bg: "#f8fafc", primary: "#1B365D", accent: "#E20613" },
    mode: "light",
    tags: ["Light", "Enterprise"],
  },
] as const;

export const DEFAULT_THEME: ThemeId = "obrapro-canvas";
export const THEME_STORAGE_KEY = "obrapro:theme";
export const THEME_FIRESTORE_FIELD = "preferences.theme";

export function getThemeDefinition(id: ThemeId | string): ThemeDefinition {
  return (
    THEMES.find((t) => t.id === id) ??
    THEMES.find((t) => t.id === DEFAULT_THEME)!
  );
}

export function isValidThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && THEMES.some((t) => t.id === value);
}

export function applyThemeToDOM(id: ThemeId): void {
  if (typeof document === "undefined") return;
  const def = getThemeDefinition(id);
  const root = document.documentElement;
  root.setAttribute("data-theme", id);
  root.setAttribute("data-mode", def.mode);
  if (def.mode === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function readThemeFromStorage(): ThemeId | null {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return isValidThemeId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeThemeToStorage(id: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    /* SSR */
  }
}

export function getSystemColorScheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function resolveInitialTheme(): ThemeId {
  // Sin preferencia guardada: siempre el diseño oficial, sin mirar el modo
  // del SO (debe coincidir con el script inline de layout.tsx).
  return readThemeFromStorage() ?? DEFAULT_THEME;
}
