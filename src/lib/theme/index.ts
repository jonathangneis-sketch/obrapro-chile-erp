/**
 * src/lib/theme/index.ts
 * Barrel export del sistema de temas ? importar desde '@/lib/theme'
 */
export * from "./_definitions";
export { ThemeProvider, useTheme } from "./ThemeProvider";
export type { ThemeContextValue } from "./ThemeProvider";
export { persistThemePreference, loadThemeFromFirestore } from "./persistTheme";
