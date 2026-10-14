/**
 * Cifras tal como se escriben en un contrato chileno.
 *
 * El modelo COPIA la cifra del documento ("1.500 UF", "0,5 %", "5 por mil") y
 * además la entrega como número. El código no confía en el número: lo
 * contrasta con el texto literal usando estas funciones (principio 1: el
 * modelo extrae, el código calcula).
 */

/**
 * "1.500.000" → 1500000 · "1,5" → 1.5 · "0.5" → 0.5 · "12.345,67" → 12345.67.
 * Devuelve `null` si no es una cifra o es ambigua de verdad.
 *
 * Regla: con coma, la coma es el decimal y los puntos son miles. Solo con
 * puntos: si el patrón es grupos de 3 dígitos ("1.500", "12.345.678") son
 * miles; en otro caso ("0.5", "2.25") es decimal.
 */
export function parsearNumeroChileno(texto: string): number | null {
  const t = texto.trim().replace(/\s+/g, "");
  if (!/^-?\d[\d.,]*$/.test(t)) return null;
  const negativo = t.startsWith("-");
  const s = negativo ? t.slice(1) : t;

  let normalizado: string;
  if (s.includes(",")) {
    const partes = s.split(",");
    if (partes.length !== 2) return null;
    const entera = partes[0];
    if (entera.includes(".") && !/^\d{1,3}(\.\d{3})+$/.test(entera)) return null;
    if (!/^\d+$/.test(partes[1])) return null;
    normalizado = `${entera.replace(/\./g, "")}.${partes[1]}`;
  } else if (s.includes(".")) {
    normalizado = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
    if ((normalizado.match(/\./g) ?? []).length > 1) return null;
  } else {
    normalizado = s;
  }
  const n = Number(normalizado);
  if (!Number.isFinite(n)) return null;
  return negativo ? -n : n;
}

/** Todas las cifras (como número) que aparecen en un texto, en orden. */
export function extraerNumeros(texto: string): number[] {
  const out: number[] = [];
  // Una cifra: dígitos con separadores internos; el separador final (punto de oración) no cuenta.
  for (const m of texto.matchAll(/\d[\d.,]*\d|\d/g)) {
    const n = parsearNumeroChileno(m[0]);
    if (n !== null) out.push(n);
  }
  return out;
}

/** Igualdad numérica tolerante al ruido de coma flotante (no a errores reales). */
export function casiIgual(a: number, b: number, tolerancia = 1e-9): boolean {
  return Math.abs(a - b) <= tolerancia * Math.max(1, Math.abs(a), Math.abs(b));
}

/**
 * ¿La cifra `valor` aparece escrita en `texto`? ("1.500" y "1500" y "1,5 mil"
 * no se reconocen entre sí a propósito: se compara lo que dice el texto.)
 */
export function numeroApareceEnTexto(valor: number, texto: string): boolean {
  return extraerNumeros(texto).some((n) => casiIgual(n, valor));
}
