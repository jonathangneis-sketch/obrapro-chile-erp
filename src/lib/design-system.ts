export const DS = {
  colors: {
    // Marca ObraPro: tinta y papel; el naranja es el único acento.
    // (Antes "Blueprint Blue" #2D6BE4: el azul ya no es parte de la identidad.)
    primary: "#050505", // Tinta
    primaryLight: "#27272A", // Tinta suave (hover)
    accent: "#F97316", // ObraPro Orange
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
    // Informativo: gris neutro (no azul).
    info: "#475569",
    infoBg: "#f4f4f5",
    infoBorder: "#d4d4d8",

    // Neutrals (low-stress palette)
    surface: "#ffffff",
    surfaceAlt: "#fafafa",
    surfaceMuted: "#f4f4f0",
    border: "#e4e4e7",
    borderLight: "#f4f4f5",
    borderStrong: "#cbd5e1",

    // Typography
    text: "#050505",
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
  // Especialidades: se distinguen por rótulo e ícono, NO por color de marca.
  // La forma de los datos se conserva (PlanillaTecnica y TablaResultados la
  // leen); los cuatro valores son iguales: tinta sobre papel y grises.
  specialty: {
    electrico: {
      bg: "#fafafa",
      border: "#d4d4d8",
      text: "#27272a",
      icon: "#52525b",
      header: "#050505",
    },
    sanitario: {
      bg: "#fafafa",
      border: "#d4d4d8",
      text: "#27272a",
      icon: "#52525b",
      header: "#050505",
    },
    gas: {
      bg: "#fafafa",
      border: "#d4d4d8",
      text: "#27272a",
      icon: "#52525b",
      header: "#050505",
    },
    termico: {
      bg: "#fafafa",
      border: "#d4d4d8",
      text: "#27272a",
      icon: "#52525b",
      header: "#050505",
    },
  },
} as const;

export type Especialidad = "electrico" | "sanitario" | "gas" | "termico";
