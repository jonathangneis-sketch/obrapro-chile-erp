/**
 * Inyección de fórmulas en CSV: Excel ejecuta una celda que empieza con
 * = + - @, tabulador o retorno. A esas celdas de TEXTO se les antepone un
 * apóstrofo. Los números (también negativos, con miles o con $) no se tocan.
 *
 * Solo hace falta en CSV/TXT: ExcelJS guarda los textos de un .xlsx como texto
 * y nunca como fórmula.
 */
const PELIGROSO = /^[=+\-@\t\r]/;
const ES_MONTO = /^[+-]?\s*\$?\s*\d[\d.,]*\s*%?$/;

export function neutralizarFormula<T>(valor: T): T | string {
  if (typeof valor !== "string" || !PELIGROSO.test(valor)) return valor;
  // Un guion o un más solos son el «sin dato» de las tablas.
  if (valor === "-" || valor === "+" || ES_MONTO.test(valor)) return valor;
  return `'${valor}`;
}
