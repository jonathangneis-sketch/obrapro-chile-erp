/**
 * Decodifica los bytes de un archivo de texto (CSV) detectando la codificación.
 *
 * ── Por qué existe (dic-2026) ─────────────────────────────────────────────────
 *
 * Excel en Windows, con la configuración regional de Chile, guarda «CSV
 * (delimitado por comas)» en Windows-1252, no en UTF-8. Papa.parse(file) lee
 * el archivo como UTF-8, así que «Hormigón» llegaba como «Hormig�n», la «ñ»
 * se perdía y el encabezado «Descripción» dejaba de reconocerse en el mapeo.
 *
 * La regla es la de los navegadores y las hojas de cálculo:
 *   1. Se intenta UTF-8 estricto (`fatal: true`). Un texto Windows-1252 con
 *      tildes casi nunca es UTF-8 válido, porque sus bytes altos sueltos no
 *      forman secuencias multibyte correctas; así que si decodifica sin
 *      errores, era UTF-8 (o ASCII puro, que es lo mismo).
 *   2. Si falla, se decodifica como Windows-1252, que acepta cualquier byte.
 *
 * El BOM de UTF-8 se quita siempre: Excel lo agrega al guardar «CSV UTF-8» y,
 * si quedara, el primer encabezado sería «\uFEFFCódigo» y no se detectaría.
 *
 * Función pura: no lee archivos ni toca el DOM; recibe bytes.
 */

export type CodificacionTexto = "utf-8" | "windows-1252";

export interface TextoDecodificado {
  texto: string;
  codificacion: CodificacionTexto;
}

const BOM = /^\uFEFF/;

export function decodificarTexto(
  bytes: ArrayBuffer | Uint8Array,
): TextoDecodificado {
  const vista = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  try {
    const texto = new TextDecoder("utf-8", { fatal: true }).decode(vista);
    return { texto: texto.replace(BOM, ""), codificacion: "utf-8" };
  } catch {
    const texto = new TextDecoder("windows-1252").decode(vista);
    return { texto: texto.replace(BOM, ""), codificacion: "windows-1252" };
  }
}
