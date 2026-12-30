/**
 * Lectura de números escritos al estilo chileno (planillas, CSV de Excel en
 * español): punto como separador de miles y coma como decimal.
 *
 * El parser anterior de la importación de liquidaciones borraba todo lo que no
 * fuera dígito, punto o guion: "7,5" (horas extra) se leía como 75 y
 * "1.500.000" como NaN (que terminaba en el valor por defecto, p. ej. 30 días
 * o 0 de bono, sin avisar).
 *
 * Reglas:
 *  - Si hay coma, la coma es el decimal y los puntos son miles: "1.234,5" = 1234.5
 *  - Sin coma y con varios puntos, son miles: "1.500.000" = 1500000
 *  - Sin coma y con un solo punto seguido de EXACTAMENTE 3 dígitos y una parte
 *    entera de 1 a 3 dígitos que no empieza en 0, es miles: "1.500" = 1500
 *    (montos en CLP). Con otra cantidad de decimales es decimal: "7.5" = 7.5.
 *    "0.125" es decimal (nadie escribe miles empezando en cero): antes se leía
 *    como 125 y un rendimiento de APU quedaba mil veces más grande.
 *  - Se ignoran símbolos ($, espacios, texto). Devuelve `null` si no hay número.
 */
export function parseNumeroChile(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;

  let t = String(valor).trim().replace(/[^\d.,-]/g, "");
  if (!t) return null;

  const negativo = t.startsWith("-");
  t = t.replace(/-/g, "");

  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else {
    const puntos = (t.match(/\./g) ?? []).length;
    if (puntos > 1) {
      t = t.replace(/\./g, "");
    } else if (puntos === 1 && /^[1-9]\d{0,2}\.\d{3}$/.test(t)) {
      t = t.replace(".", "");
    }
  }

  const n = Number(t);
  if (!Number.isFinite(n) || t === "" || t === ".") return null;
  return negativo ? -n : n;
}
