/**
 * Plantilla descargable del importador de presupuesto.
 *
 * Es un CSV pensado para abrirse con doble clic en Excel con configuración
 * regional de Chile:
 *   · separador `;` (Excel en español usa la coma como decimal, así que un
 *     CSV con comas se abriría todo en una sola columna);
 *   · BOM de UTF-8 al inicio, para que Excel lea bien «Hormigón», «m³» o «ñ»;
 *   · fin de línea CRLF, el de Windows;
 *   · cifras en formato chileno: coma decimal («0,125») y punto de miles
 *     («12.500»), que `parseNumeroChileno` lee tal cual.
 *
 * Los encabezados calzan con `detectarMapeoPresupuesto`, de modo que al subir
 * la plantilla las cinco columnas quedan mapeadas solas.
 */

export const NOMBRE_ARCHIVO_PLANTILLA = "plantilla-presupuesto-obrapro.csv";

export const ENCABEZADOS_PLANTILLA = [
  "Código",
  "Descripción",
  "Unidad",
  "Cantidad",
  "Precio unitario",
] as const;

/** Filas de ejemplo, ya escritas como las vería el usuario en Excel. */
const FILAS_EJEMPLO: ReadonlyArray<readonly string[]> = [
  ["1.1", "Hormigón G25 en fundaciones", "m³", "0,125", "12.500"],
  ["1.2", "Moldaje de madera para fundaciones", "m²", "24,5", "8.900"],
  ["2.1", "Acero de refuerzo A630-420H", "kg", "1.250", "1.150"],
];

const SEPARADOR = ";";
const FIN_DE_LINEA = "\r\n";
const BOM = "\uFEFF";

/** Escapa un campo CSV solo si lo necesita (separador, comillas o salto). */
function campoCsv(valor: string): string {
  return /[";\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/** Texto completo de la plantilla, con BOM, listo para descargar. */
export function generarPlantillaPresupuestoCsv(): string {
  const lineas = [ENCABEZADOS_PLANTILLA, ...FILAS_EJEMPLO].map((fila) =>
    fila.map(campoCsv).join(SEPARADOR),
  );
  return BOM + lineas.join(FIN_DE_LINEA) + FIN_DE_LINEA;
}
