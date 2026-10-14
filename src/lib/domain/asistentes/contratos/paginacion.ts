/**
 * Texto sin páginas (pegado a mano o .txt) → "páginas" numeradas.
 *
 * Los documentos de texto no tienen páginas de verdad: se cortan en secciones
 * de ~3.000 caracteres respetando saltos de línea, o por el carácter de salto
 * de página (\f) si el archivo lo trae. La UI las muestra como "sección".
 */
import { CHARS_POR_SECCION_TEXTO, MAX_CHARS_PAGINA } from "./constantes";

export interface PaginaGenerica {
  pagina: number;
  texto: string;
}

function cortarEnLineas(texto: string, maxChars: number): string[] {
  const salida: string[] = [];
  let actual = "";
  for (const linea of texto.split(/\r?\n/)) {
    // Una línea sola más larga que el máximo se parte en seco.
    const trozos = linea.length > maxChars ? linea.match(new RegExp(`[\\s\\S]{1,${maxChars}}`, "g")) ?? [] : [linea];
    for (const trozo of trozos) {
      if (actual && actual.length + trozo.length + 1 > maxChars) {
        salida.push(actual);
        actual = trozo;
      } else {
        actual = actual ? `${actual}\n${trozo}` : trozo;
      }
    }
  }
  if (actual) salida.push(actual);
  return salida;
}

export function paginarTexto(texto: string, charsPorSeccion: number = CHARS_POR_SECCION_TEXTO): PaginaGenerica[] {
  const limpio = texto.replace(/\u0000/g, "");
  const tope = Math.min(Math.max(charsPorSeccion, 200), MAX_CHARS_PAGINA);
  const bloques = limpio.includes("\f") ? limpio.split("\f") : [limpio];
  const paginas: string[] = [];
  for (const bloque of bloques) {
    if (bloque.length <= tope) {
      paginas.push(bloque);
    } else {
      paginas.push(...cortarEnLineas(bloque, tope));
    }
  }
  return paginas.map((t, i) => ({ pagina: i + 1, texto: t }));
}
