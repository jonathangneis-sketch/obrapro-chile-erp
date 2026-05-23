"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

type Typography = 'Inter' | 'Roboto' | 'Outfit' | 'Montserrat';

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

  const setThemeById = (id: string) => {
    const theme = THEMES.find(t => t.id === id);
    if (theme) {
      setCurrentTheme(theme);
      setCustomStylesState({
        background: theme.background,
        foreground: theme.foreground,
        typography: theme.typography,
      });
    }
  };

  const setCustomStyles = (styles: Partial<{ background: string; foreground: string; typography: Typography }>) => {
    setCustomStylesState(prev => ({ ...prev, ...styles }));
  };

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
    <ThemeContext.Provider value={{ currentTheme, setThemeById, themes: THEMES, customStyles, setCustomStyles }}>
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
