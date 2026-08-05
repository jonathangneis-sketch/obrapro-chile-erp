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
        background: color + "22",
        color,
        border: `1px solid ${color}55`,
        fontSize: "10px",
        fontWeight: 700,
        padding: "2px 8px",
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
