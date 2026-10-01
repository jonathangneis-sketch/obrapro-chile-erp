/**
 * Formato de montos en convención chilena: separador de miles con punto, coma
 * decimal, CLP sin decimales, UF con 2 decimales.
 *
 * Existían ≥6 copias locales de `Intl.NumberFormat("es-CL", { currency: "CLP" })`
 * y de abreviaturas "$1.2M" (con punto decimal, que en Chile se lee como miles).
 * Los módulos principales (Centro de Operaciones, Proyectos, Licitaciones, CRM)
 * usan estas funciones para que una misma cifra se vea igual en todas partes.
 */

const fmtCLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

const fmtNumero = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });
const fmtUF = new Intl.NumberFormat("es-CL", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function esFinito(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** "$1.234.567". Valores no numéricos se muestran como "$0". */
export function formatCLP(n: number | null | undefined): string {
  return fmtCLP.format(esFinito(n) ? Math.round(n) : 0);
}

/** "1.234.567" sin símbolo. */
export function formatNumeroCL(n: number | null | undefined): string {
  return fmtNumero.format(esFinito(n) ? Math.round(n) : 0);
}

/**
 * Abreviatura para tableros: "$1,2 M" (millones) con una decimal bajo los
 * 100 M, "$1.234 M" sobre eso. Bajo el millón muestra el monto completo.
 * Usa coma decimal — `toFixed(1)` producía "1.2M", que en Chile se lee "mil
 * doscientos".
 */
export function formatCLPCompacto(n: number | null | undefined): string {
  const v = esFinito(n) ? n : 0;
  const abs = Math.abs(v);
  if (abs < 1_000_000) return formatCLP(v);
  const millones = v / 1_000_000;
  const texto =
    abs < 100_000_000
      ? millones.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : Math.round(millones).toLocaleString("es-CL");
  return `$${texto} M`;
}

/** "UF 1.234,56". */
export function formatUF(n: number | null | undefined): string {
  return `UF ${fmtUF.format(esFinito(n) ? n : 0)}`;
}

/** Monto en su moneda nativa (proyectos y propuestas pueden venir en UF). */
export function formatMoneda(n: number | null | undefined, moneda: "CLP" | "UF" = "CLP"): string {
  return moneda === "UF" ? formatUF(n) : formatCLP(n);
}

/** Porcentaje con una decimal y coma: "12,5%". */
export function formatPorcentaje(n: number | null | undefined, decimales = 1): string {
  const v = esFinito(n) ? n : 0;
  return `${v.toLocaleString("es-CL", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })}%`;
}
