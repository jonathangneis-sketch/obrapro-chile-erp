/**
 * src/lib/theme/ThemeProvider.tsx
 *
 * Provider global del sistema de temas de ObraPro.
 *
 * Resuelve:
 *  1. Fuente unica de verdad del tema en React.
 *  2. Sincronizacion con Firestore cuando el usuario esta autenticado.
 *  3. No causa FOUC: el script inline en layout.tsx aplica el tema en el DOM
 *     antes del primer paint; este Provider se sincroniza con ese valor.
 *  4. Escucha cambios en prefers-color-scheme para usuarios sin preferencia guardada.
 */
"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ThemeId,
  ThemeDefinition,
  THEMES,
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  getThemeDefinition,
  applyThemeToDOM,
  readThemeFromStorage,
  isValidThemeId,
  resolveInitialTheme,
} from "./_definitions";
import { persistThemePreference, loadThemeFromFirestore } from "./persistTheme";

// -- Tipos del contexto --------------------------------------------------------

interface ThemeContextValue {
  /** ID del tema activo */
  theme: ThemeId;
  /** Definicion completa del tema activo */
  themeDefinition: ThemeDefinition;
  /** Todos los temas disponibles */
  themes: ReadonlyArray<ThemeDefinition>;
  /** true si el tema activo es oscuro */
  isDark: boolean;
  /**
   * Cambia el tema. Persiste en localStorage y Firestore (si autenticado).
   * Es seguro llamar en cualquier evento de usuario.
   */
  setTheme: (id: ThemeId) => void;
}

// -- Contexto ------------------------------------------------------------------

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  themeDefinition: getThemeDefinition(DEFAULT_THEME),
  themes: THEMES,
  isDark: true,
  setTheme: () => {},
});

// -- Provider ------------------------------------------------------------------

interface ThemeProviderProps {
  children: React.ReactNode;
  /**
   * UID del usuario autenticado. Pasarlo desde AuthContext permite sincronizar
   * con Firestore sin acoplar ThemeProvider a AuthContext directamente.
   */
  uid?: string | null;
}

export function ThemeProvider({ children, uid = null }: ThemeProviderProps) {
  /**
   * Estado inicial: leemos el data-theme que el script inline ya aplico al DOM.
   * Esto evita el flash: el DOM ya tiene el tema correcto, React solo se sincroniza.
   *
   * En SSR no hay DOM, por eso el fallback es DEFAULT_THEME ? pero supressHydrationWarning
   * en layout.tsx evita que React se queje de la discrepancia.
   */
  const [theme, setThemeState] = useState<ThemeId>(() => {
    if (typeof document !== "undefined") {
      const fromDOM = document.documentElement.getAttribute("data-theme");
      if (isValidThemeId(fromDOM)) return fromDOM;
    }
    return DEFAULT_THEME;
  });

  // Sincronizar con Firestore cuando el usuario se autentica
  useEffect(() => {
    if (!uid) return;
    loadThemeFromFirestore(uid).then((firestoreTheme) => {
      if (!firestoreTheme) return;
      // Solo aplicar si difiere del estado actual para evitar ciclos
      if (firestoreTheme !== theme) {
        applyThemeToDOM(firestoreTheme);
        setThemeState(firestoreTheme);
        // Sincronizar localStorage con la preferencia de Firestore
        try {
          localStorage.setItem(THEME_STORAGE_KEY, firestoreTheme);
        } catch {
          /* ok */
        }
      }
    });
    // Intencionalmente solo ejecutar cuando uid cambia (no con theme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // Escuchar cambios en prefers-color-scheme del sistema (solo si no hay preferencia guardada)
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => {
      const hasStoredPreference = !!readThemeFromStorage();
      if (!hasStoredPreference) {
        const newTheme: ThemeId = e.matches
          ? DEFAULT_THEME
          : "light-enterprise";
        applyThemeToDOM(newTheme);
        setThemeState(newTheme);
      }
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const setTheme = useCallback(
    (id: ThemeId) => {
      applyThemeToDOM(id);
      setThemeState(id);
      // Fire-and-forget: persiste en localStorage + Firestore (si hay uid)
      persistThemePreference(uid, id).catch(console.warn);
    },
    [uid],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const def = getThemeDefinition(theme);
    return {
      theme,
      themeDefinition: def,
      themes: THEMES,
      isDark: def.mode === "dark",
      setTheme,
    };
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

// -- Hook publico --------------------------------------------------------------

/**
 * Hook para acceder al sistema de temas de ObraPro.
 * Usar en cualquier componente cliente.
 *
 * @example
 * const { theme, isDark, setTheme } = useTheme();
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("[ObraPro] useTheme debe usarse dentro de <ThemeProvider>");
  }
  return ctx;
}

export type { ThemeContextValue };
