/**
 * Componentes UI compartidos entre las pestañas del módulo SSO — extraídos al
 * dividir proyectos/[id]/sso/page.tsx (backlog P2, ago-2026, 2150 líneas).
 * Sin cambios de comportamiento, solo movimiento de código.
 */

export function ClasifBadge({
  clasificacion,
  color,
}: {
  clasificacion: string;
  color: string;
}) {
  return (
    <span
      style={{
        background: `color-mix(in srgb, ${color} 13%, transparent)`,
        color,
        border: `1px solid color-mix(in srgb, ${color} 33%, transparent)`,
        fontSize: "var(--tipo-caption)",
        fontWeight: 700,
        padding: "2.0px 8px",
        borderRadius: "4px",
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        fontFamily: "var(--font-mono, monospace)",
      }}
    >
      {clasificacion}
    </span>
  );
}
