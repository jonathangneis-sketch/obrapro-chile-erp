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

/**
 * Para archivos separados por «;» SIN comillas (Previred, LRE): un «;» o un
 * salto de línea dentro de un texto corre las columnas o agrega filas. Se
 * cambian por un espacio; los números no se tocan.
 */
export function sinSeparadores<T>(valor: T): T | string {
  return typeof valor === "string" ? valor.replace(/[;\r\n]+/g, " ") : valor;
}
