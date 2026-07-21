export const DS = {
  colors: {
    // Marca ObraPro — UNIFICADA con globals.css (Blueprint Blue + ObraPro Orange).
    // Antes navy/rojo (#1B365D/#E20613); se alineó al brand que ve el usuario en
    // landing, sidebar y login para una sola fuente de verdad de color.
    primary: "#2D6BE4", // Blueprint Blue
    primaryLight: "#1D5BD4", // Azul para hover
    accent: "#FF6B2B", // ObraPro Orange
    accentLight: "#FFF1EA", // Naranja muy suave para fondos

    // Status
    success: "#16a34a",
    successBg: "#f0fdf4",
    successBorder: "#bbf7d0",
    warning: "#d97706",
    warningBg: "#fffbeb",
    warningBorder: "#fde68a",
    danger: "#dc2626",
    dangerBg: "#fef2f2",
    dangerBorder: "#fecaca",
    info: "#0369a1",
    infoBg: "#f0f9ff",
    infoBorder: "#bae6fd",

    // Neutrals (low-stress palette)
    surface: "#ffffff",
    surfaceAlt: "#fafafa",
    surfaceMuted: "#f4f6f9",
    border: "#e5e9f0",
    borderLight: "#f0f3f8",
    borderStrong: "#c8d1e0",

    // Typography
    text: "#111827",
    textSecondary: "#374151",
    textMuted: "#6b7280",
    textFaint: "#9ca3af",
  },
  fonts: {
    heading: "'Inter', 'Outfit', sans-serif",
    body: "'Inter', sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
  },
  radius: {
    sm: "6px",
    md: "10px",
    lg: "14px",
    xl: "20px",
  },
  shadow: {
    sm: "0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)",
    md: "0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
    lg: "0 8px 24px rgba(0,0,0,0.10), 0 4px 8px rgba(0,0,0,0.04)",
  },
  // Specialty colors per engineering discipline
  specialty: {
    electrico: {
      bg: "#eff6ff",
      border: "#bfdbfe",
      text: "#1e40af",
      icon: "#3b82f6",
      header: "#1e3a8a",
    },
    sanitario: {
      bg: "#ecfdf5",
      border: "#a7f3d0",
      text: "#065f46",
      icon: "#10b981",
      header: "#064e3b",
    },
    gas: {
      bg: "#fff7ed",
      border: "#fed7aa",
      text: "#9a3412",
      icon: "#f97316",
      header: "#7c2d12",
    },
    termico: {
      bg: "#fdf4ff",
      border: "#e9d5ff",
      text: "#6b21a8",
      icon: "#a855f7",
      header: "#4a044e",
    },
  },
} as const;

export type Especialidad = "electrico" | "sanitario" | "gas" | "termico";
