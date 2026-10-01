/**
 * Lectura de montos desde una cartola bancaria en CSV (formato chileno).
 *
 * Las cartolas de los bancos chilenos vienen con punto como separador de miles
 * ("1.234.567"), coma como decimal, separador de columnas `;` (o `,` si van
 * entre comillas), fechas `dd-mm-aaaa` y números de documento/operación en la
 * misma fila. El parser anterior hacía `parseFloat` sobre la primera celda con
 * algo numérico, lo que producía tres errores silenciosos:
 *   - "1.234.567" → 1,234 (descartado por <100): ningún monto con miles entraba.
 *   - "2026-08-15" → 2026: una columna de fecha ISO se leía como un monto.
 *   - el Nº de documento (p. ej. 4589123) se tomaba como monto de la línea.
 *
 * Esta función devuelve, por cada línea, TODOS los montos candidatos (con
 * signo). Quien concilia decide cuál calza con una factura pendiente.
 */

const FECHA = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$/;
const CON_MILES = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/;
const PLANO = /^\d+(,\d{1,2})?$/;
const DECIMAL_PUNTO = /^\d+\.\d{1,2}$/;

/** Umbral bajo el cual una celda numérica no se considera un monto (folios cortos, días, etc.). */
export const MONTO_MINIMO_CARTOLA = 100;

function separarCeldas(linea: string): string[] {
  const sep = linea.includes(";") ? ";" : linea.includes("\t") ? "\t" : ",";
  return linea.split(sep);
}

/** Interpreta una celda como monto CLP con signo, o `null` si no lo es. */
export function parsearMontoCelda(celda: string): number | null {
  let t = celda
    .replace(/["'$\s ]/g, "")
    .replace(/^CLP/i, "");
  if (!t) return null;

  let negativo = false;
  if (t.startsWith("(") && t.endsWith(")")) {
    negativo = true;
    t = t.slice(1, -1);
  }
  if (t.startsWith("-")) {
    negativo = !negativo ? true : negativo;
    t = t.slice(1);
  } else if (t.endsWith("-")) {
    negativo = true;
    t = t.slice(0, -1);
  } else if (t.startsWith("+")) {
    t = t.slice(1);
  }
  if (!t || FECHA.test(t)) return null;

  let valor: number;
  if (CON_MILES.test(t)) {
    valor = Number(t.replace(/\./g, "").replace(",", "."));
  } else if (PLANO.test(t)) {
    valor = Number(t.replace(",", "."));
  } else if (DECIMAL_PUNTO.test(t)) {
    valor = Number(t);
  } else {
    return null;
  }
  if (!Number.isFinite(valor)) return null;
  valor = Math.round(valor);
  if (valor === 0) return null;
  return negativo ? -valor : valor;
}

/** Montos candidatos (|monto| > 100) de cada línea no vacía. */
export function parsearMontosCartola(texto: string): number[][] {
  return texto
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "")
    .map((linea) =>
      separarCeldas(linea)
        .map(parsearMontoCelda)
        .filter((m): m is number => m !== null && Math.abs(m) > MONTO_MINIMO_CARTOLA),
    )
    .filter((montos) => montos.length > 0);
}
