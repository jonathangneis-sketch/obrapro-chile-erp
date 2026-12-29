const COBERTURA = [
  "Cubicación",
  "APU",
  "Presupuesto con cierre financiero",
  "Gantt",
  "Estados de pago",
  "Remuneraciones y Previred",
  "LRE",
  "Ley Karin",
];

/**
 * Franja de cobertura: texto, no cifras. Es la lista de lo que el producto
 * cubre, sin números de clientes, métricas ni logos que no existen.
 */
export function Cobertura() {
  return (
    <section
      aria-label="Cobertura del sistema"
      className="lp-section--inverse"
      style={{ borderTop: "1px solid var(--lp-line)" }}
    >
      <ul className="lp-container flex flex-wrap gap-x-8 gap-y-3 py-6 md:py-7">
        {COBERTURA.map((c) => (
          <li key={c} className="lp-mono text-[0.8125rem] uppercase tracking-wider">
            {c}
          </li>
        ))}
      </ul>
    </section>
  );
}
