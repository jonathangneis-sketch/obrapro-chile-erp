/**
 * src/lib/theme/theme.ts
 *
 * Fuente unica de verdad para el sistema de temas de ObraPro.
 * 0 dependencias: sin React, sin Firebase, sin DOM.
 */

export type ThemeId = "obrapro-canvas" | "graphite";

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
    // tokens de `:root` en globals.css (gris claro #F6F6F8, tinta #1B1B1F,
    // naranja #F97316), que es contra lo que están diseñadas las pantallas.
    id: "obrapro-canvas",
    name: "ObraPro",
    description: "Diseño oficial: papel, tinta y naranja de seguridad.",
    preview: { bg: "#F6F6F8", primary: "#1B1B1F", accent: "#F97316" },
    mode: "light",
    tags: ["Light", "Oficial", "Default"],
  },
  {
    // Único tema oscuro. Fusiona el antiguo "obrapro-industrial".
    id: "graphite",
    name: "Graphite",
    description: "Oscuro: negro, grises y naranja de seguridad.",
    preview: { bg: "#050505", primary: "#F4F4F5", accent: "#F97316" },
    mode: "dark",
    tags: ["Dark", "Oficial"],
  },
] as const;

/**
 * Temas que existieron antes de reducir el sistema a dos. Un usuario puede
 * tenerlos guardados en localStorage o en Firestore (preferences.theme).
 * Todos los oscuros pasan a "graphite"; "light-enterprise" (claro) a canvas.
 * Debe coincidir con el mapa LG del script anti-parpadeo de app/layout.tsx.
 */
export const LEGACY_THEME_MAP: Readonly<Record<string, ThemeId>> = {
  midnight: "graphite",
  "ingenieria-clasica": "graphite",
  ocean: "graphite",
  emerald: "graphite",
  royal: "graphite",
  sunset: "graphite",
  "obrapro-industrial": "graphite",
  "light-enterprise": "obrapro-canvas",
};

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

/**
 * Convierte un valor guardado en un ThemeId vigente: lo devuelve si ya lo es,
 * migra los ids retirados (LEGACY_THEME_MAP) y devuelve null si es desconocido.
 */
export function normalizeThemeId(value: unknown): ThemeId | null {
  if (isValidThemeId(value)) return value;
  if (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(LEGACY_THEME_MAP, value)
  ) {
    return LEGACY_THEME_MAP[value];
  }
  return null;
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
    return normalizeThemeId(raw);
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
