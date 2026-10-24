export const DS = {
  colors: {
    // Marca ObraPro: tinta y papel; el naranja es el único acento.
    // (Antes "Blueprint Blue" #2D6BE4: el azul ya no es parte de la identidad.)
    primary: "var(--text-primary)",
    primaryLight: "var(--bg-elevated)",
    accent: "var(--primary)",
    accentLight: "var(--primary-muted)",

    // Status
    success: "var(--status-success)",
    successBg: "color-mix(in srgb, var(--status-success) 8%, transparent)",
    successBorder: "color-mix(in srgb, var(--status-success) 45%, transparent)",
    warning: "var(--status-warning)",
    warningBg: "color-mix(in srgb, var(--status-warning) 8%, transparent)",
    warningBorder: "color-mix(in srgb, var(--status-warning) 45%, transparent)",
    danger: "var(--status-error)",
    dangerBg: "color-mix(in srgb, var(--status-error) 8%, transparent)",
    dangerBorder: "color-mix(in srgb, var(--status-error) 45%, transparent)",
    // Informativo: gris neutro (no azul).
    info: "var(--status-info)",
    infoBg: "var(--bg-elevated)",
    infoBorder: "var(--border-default)",

    // Neutrals (low-stress palette)
    surface: "var(--bg-surface)",
    surfaceAlt: "var(--bg-elevated)",
    surfaceMuted: "var(--bg-base)",
    border: "var(--border-default)",
    borderLight: "var(--border-subtle)",
    borderStrong: "var(--border-strong)",

    // Typography
    text: "var(--text-primary)",
    textSecondary: "var(--text-secondary)",
    textMuted: "var(--text-muted)",
    textFaint: "var(--text-muted)",
  },
  fonts: {
    heading: "'Inter', 'Outfit', sans-serif",
    body: "'Inter', sans-serif",
    mono: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
  },
  radius: {
    sm: "0px",
    md: "0px",
    lg: "0px",
    xl: "0px",
  },
  shadow: {
    sm: "none",
    md: "none",
    lg: "none",
  },
  // Especialidades: se distinguen por rótulo e ícono, NO por color de marca.
  // La forma de los datos se conserva (PlanillaTecnica y TablaResultados la
  // leen); los cuatro valores son iguales: tinta sobre papel y grises.
  specialty: {
    electrico: {
      bg: "var(--bg-elevated)",
      border: "var(--border-default)",
      text: "var(--text-primary)",
      icon: "var(--text-secondary)",
      header: "var(--text-primary)",
    },
    sanitario: {
      bg: "var(--bg-elevated)",
      border: "var(--border-default)",
      text: "var(--text-primary)",
      icon: "var(--text-secondary)",
      header: "var(--text-primary)",
    },
    gas: {
      bg: "var(--bg-elevated)",
      border: "var(--border-default)",
      text: "var(--text-primary)",
      icon: "var(--text-secondary)",
      header: "var(--text-primary)",
    },
    termico: {
      bg: "var(--bg-elevated)",
      border: "var(--border-default)",
      text: "var(--text-primary)",
      icon: "var(--text-secondary)",
      header: "var(--text-primary)",
    },
  },
} as const;

export type Especialidad = "electrico" | "sanitario" | "gas" | "termico";
