export const spacing = {
  // Escala basada en 4px
  xs: "4px",   // 1
  sm: "8px",   // 2
  md: "12px",  // 3
  lg: "16px",  // 4
  xl: "24px",  // 6
  "2xl": "32px", // 8
  "3xl": "48px", // 12
  "4xl": "64px", // 16
  
  // Clases utilitarias (para interpolación si es necesario, aunque Tailwind ya las tiene)
  p: {
    cell: "p-1.5 md:p-2",
    card: "p-4 md:p-6",
    panel: "p-6 md:p-8",
  },
  gaps: {
    base: "gap-4",
    tight: "gap-2",
    loose: "gap-6",
  }
};
