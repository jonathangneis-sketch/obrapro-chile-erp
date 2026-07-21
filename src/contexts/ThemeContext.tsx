/**
 * src/contexts/ThemeContext.tsx — BACKWARD-COMPAT SHIM
 * Re-exporta ThemeProvider y useTheme para que los imports existentes sigan funcionando.
 * Tipos y constantes vienen de @/lib/theme/_definitions (Server-safe).
 * ThemeProvider y useTheme vienen del archivo Client Component directamente.
 *
 * ⚠ BUG CRÍTICO CORREGIDO (jul-2026): antes se importaba desde "@/lib/theme"
 * (el barrel), pero ese specifier es AMBIGUO — coexisten src/lib/theme.ts
 * (tokens de diseño legacy: colors, NAV_MODULES, spacing, roles) y
 * src/lib/theme/index.ts (barrel del sistema de temas: THEMES, DEFAULT_THEME,
 * getThemeDefinition, etc.). El resolver de TypeScript/Next.js elegía
 * theme.ts como ganador, así que "@/lib/theme" NUNCA exportó THEMES/
 * DEFAULT_THEME/getThemeDefinition — el build fallaba con
 * "'@/lib/theme' has no exported member named 'THEMES'". Se corrige
 * apuntando directo al módulo real (_definitions.ts) para eliminar la
 * ambigüedad, sin tocar theme.ts (que sigue usando AppLayout.tsx).
 */
"use client";
export { ThemeProvider, useTheme } from "@/lib/theme/ThemeProvider";
export type { ThemeContextValue } from "@/lib/theme/ThemeProvider";
export { THEMES, DEFAULT_THEME, getThemeDefinition } from "@/lib/theme/_definitions";
export type { ThemeId, ThemeDefinition, ThemeMode } from "@/lib/theme/_definitions";
