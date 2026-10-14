/**
 * Lectura del archivo Excel (.xlsx) del cronograma → filas para `construirPrevia`.
 *
 * Se usa en el navegador (exceljs se carga bajo demanda). Devuelve la primera
 * hoja con datos como matriz; no interpreta nada: eso lo hace `importacion.ts`.
 */

import type ExcelJS from "exceljs";

export const MAX_BYTES_EXCEL = 10 * 1024 * 1024; // 10 MB — mismo tope que el importador de recursos

export class ErrorLecturaExcel extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorLecturaExcel";
  }
}

/** Valor de una celda de exceljs como valor simple (Date | número | texto). */
function valorCelda(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === "object") {
    const o = v as { result?: ExcelJS.CellValue; richText?: { text: string }[]; text?: string; hyperlink?: string; error?: string };
    if (o.error) return null;
    if (o.result !== undefined) return valorCelda(o.result);
    if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join("");
    if (typeof o.text === "string") return o.text;
    return null;
  }
  return v;
}

export async function leerFilasExcel(archivo: File): Promise<unknown[][]> {
  if (archivo.size > MAX_BYTES_EXCEL) {
    throw new ErrorLecturaExcel(`El archivo supera el límite de 10 MB (${(archivo.size / 1024 / 1024).toFixed(1)} MB).`);
  }
  if (!/\.xlsx$/i.test(archivo.name)) {
    throw new ErrorLecturaExcel("Solo se puede leer Excel moderno (.xlsx). Si tu archivo es .xls o .csv, guárdalo como .xlsx desde Excel.");
  }
  const ExcelJSModulo = (await import("exceljs")).default;
  const libro = new ExcelJSModulo.Workbook();
  try {
    await libro.xlsx.load(await archivo.arrayBuffer());
  } catch {
    throw new ErrorLecturaExcel("No se pudo leer el archivo: no parece un Excel (.xlsx) válido o está dañado.");
  }
  const hoja = libro.worksheets.find((h) => h.rowCount > 0);
  if (!hoja) throw new ErrorLecturaExcel("El archivo no contiene hojas con datos.");
  const filas: unknown[][] = [];
  hoja.eachRow({ includeEmpty: true }, (fila) => {
    filas.push((fila.values as ExcelJS.CellValue[]).slice(1).map(valorCelda));
  });
  return filas;
}
