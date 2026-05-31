"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

type Typography = 'Inter' | 'Roboto' | 'Outfit' | 'Montserrat';
type ThemeMode = 'light' | 'dark';

interface Theme {
  id: string;
  name: string;
  background: string;
  foreground: string;
  primary: string;
  accent: string;
  typography: Typography;
}

const THEMES: Theme[] = [
  {
    id: 'inacap-light',
    name: 'INACAP Oficial (Claro)',
    background: '#f8fafc', // slate-50
    foreground: '#001d3d', // navy
    primary: '#001d3d',
    accent: '#e63946', // red
    typography: 'Outfit',
  },
  {
    id: 'engineering-navy',
    name: 'Ingeniería Avanzada',
    background: '#ffffff',
    foreground: '#1e293b', // slate-800
    primary: '#0f172a',
    accent: '#0ea5e9', // sky-500
    typography: 'Inter',
  },
  {
    id: 'minimalist-pro',
    name: 'Minimalista Profesional',
    background: '#fafafa',
    foreground: '#262626',
    primary: '#000000',
    accent: '#404040',
    typography: 'Montserrat',
  },
  {
    id: 'industrial-dark',
    name: 'Industrial Dark (HUD)',
    background: '#09090b', // zinc-950
    foreground: '#fafafa',
    primary: '#00fff2', // cyan
    accent: '#ff4d00', // orange
    typography: 'Roboto',
  }
];

interface ThemeContextType {
  theme: ThemeMode;
  toggleTheme: () => void;
  currentTheme: Theme;
  setThemeById: (id: string) => void;
  themes: Theme[];
  customStyles: {
    background: string;
    foreground: string;
    typography: Typography;
  };
  setCustomStyles: (styles: Partial<{ background: string; foreground: string; typography: Typography }>) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<Theme>(THEMES[0]);
  const [customStyles, setCustomStylesState] = useState({
    background: THEMES[0].background,
    foreground: THEMES[0].foreground,
    typography: THEMES[0].typography,
  });

  const [themeMode, setThemeMode] = useState<ThemeMode>("light");

  // Determine theme mode (light vs dark)
  const getThemeMode = (themeId: string): ThemeMode => {
    return themeId === 'industrial-dark' ? 'dark' : 'light';
  };

  const applyThemeClass = (mode: ThemeMode) => {
    const root = window.document.documentElement;
    if (mode === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  };

  const setThemeById = (id: string) => {
    const matchedTheme = THEMES.find(t => t.id === id);
    if (matchedTheme) {
      setCurrentTheme(matchedTheme);
      setCustomStylesState({
        background: matchedTheme.background,
        foreground: matchedTheme.foreground,
        typography: matchedTheme.typography,
      });
      const mode = getThemeMode(id);
      setThemeMode(mode);
      localStorage.setItem("theme", mode);
      localStorage.setItem("theme-preset-id", id);
      applyThemeClass(mode);
    }
  };

  const setCustomStyles = (styles: Partial<{ background: string; foreground: string; typography: Typography }>) => {
    setCustomStylesState(prev => {
      const next = { ...prev, ...styles };
      localStorage.setItem("theme-custom", JSON.stringify(next));
      return next;
    });
  };

  const toggleTheme = () => {
    const nextMode = themeMode === "dark" ? "light" : "dark";
    setThemeMode(nextMode);
    localStorage.setItem("theme", nextMode);
    
    // Auto-select matching preset
    const nextPresetId = nextMode === "dark" ? "industrial-dark" : "inacap-light";
    const matchedTheme = THEMES.find(t => t.id === nextPresetId);
    if (matchedTheme) {
      setCurrentTheme(matchedTheme);
      setCustomStylesState({
        background: matchedTheme.background,
        foreground: matchedTheme.foreground,
        typography: matchedTheme.typography,
      });
      localStorage.setItem("theme-preset-id", nextPresetId);
    }
    applyThemeClass(nextMode);
  };

  useEffect(() => {
    // 1. Initial load from local storage
    const savedMode = localStorage.getItem("theme") as ThemeMode | null;
    const savedPresetId = localStorage.getItem("theme-preset-id");
    const savedCustom = localStorage.getItem("theme-custom");

    let initialMode: ThemeMode = "light";
    let initialPresetId = "inacap-light";

    if (savedMode === "light" || savedMode === "dark") {
      initialMode = savedMode;
      initialPresetId = savedMode === "dark" ? "industrial-dark" : "inacap-light";
    } else {
      const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      initialMode = systemPrefersDark ? "dark" : "light";
      initialPresetId = initialMode === "dark" ? "industrial-dark" : "inacap-light";
    }

    if (savedPresetId && THEMES.some(t => t.id === savedPresetId)) {
      initialPresetId = savedPresetId;
      initialMode = getThemeMode(initialPresetId);
    }

    const activeTheme = THEMES.find(t => t.id === initialPresetId) || THEMES[0];
    setCurrentTheme(activeTheme);
    setThemeMode(initialMode);
    applyThemeClass(initialMode);

    if (savedCustom) {
      try {
        const parsed = JSON.parse(savedCustom);
        setCustomStylesState({
          background: parsed.background || activeTheme.background,
          foreground: parsed.foreground || activeTheme.foreground,
          typography: parsed.typography || activeTheme.typography,
        });
      } catch (e) {
        setCustomStylesState({
          background: activeTheme.background,
          foreground: activeTheme.foreground,
          typography: activeTheme.typography,
        });
      }
    } else {
      setCustomStylesState({
        background: activeTheme.background,
        foreground: activeTheme.foreground,
        typography: activeTheme.typography,
      });
    }
  }, []);

  useEffect(() => {
    // Apply CSS variables to root
    const root = document.documentElement;
    root.style.setProperty('--app-bg', customStyles.background);
    root.style.setProperty('--app-fg', customStyles.foreground);
    root.style.setProperty('--app-font', customStyles.typography);
    
    // Additional theme variables
    root.style.setProperty('--app-primary', currentTheme.primary);
    root.style.setProperty('--app-accent', currentTheme.accent);
  }, [customStyles, currentTheme]);

  return (
    <ThemeContext.Provider value={{
      theme: themeMode,
      toggleTheme,
      currentTheme,
      setThemeById,
      themes: THEMES,
      customStyles,
      setCustomStyles
    }}>
      <div style={{ fontFamily: customStyles.typography }} className="min-h-screen">
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider');
  return context;
};
