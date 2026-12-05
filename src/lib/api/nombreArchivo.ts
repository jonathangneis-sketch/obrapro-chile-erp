/**
 * Nombres de archivo seguros para el encabezado `Content-Disposition`.
 *
 * Todo texto que viene de datos del usuario (nombre de obra, título, fecha de
 * la URL) se reduce a [A-Za-z0-9._-]: sin comillas, saltos de línea ni
 * separadores de ruta que permitan inyectar encabezados o engañar al
 * navegador con el nombre descargado.
 */
export function nombreArchivoSeguro(valor: string, porDefecto = "archivo"): string {
  const limpio = String(valor)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^[_.]+|[_]+$/g, "");
  return limpio || porDefecto;
}
