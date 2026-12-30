/**
 * Lectura del archivo del presupuesto (CSV o Excel .xlsx) → filas con
 * encabezado, en el mismo formato que entregaba `Papa.parse(file, { header:
 * true })`: un objeto por fila, con el texto del encabezado como clave.
 *
 * Así el asistente de mapeo, la previsualización y `planearImportacion`
 * siguen funcionando sin cambios, venga el archivo de donde venga.
 *
 * ── CSV ──────────────────────────────────────────────────────────────────────
 * Se leen los bytes y se decodifican con `decodificarTexto` (UTF-8 estricto y,
 * si falla, Windows-1252, que es como guarda Excel en Chile). Papa recibe el
 * texto ya decodificado y detecta solo el separador (`;` o `,`).
 *
 * ── Excel (.xlsx) ────────────────────────────────────────────────────────────
 * Primera hoja; la fila 1 son los encabezados. `exceljs` se carga bajo demanda
 * (`await import`) para no sumar su peso a la carga inicial del panel.
 * Las celdas numéricas se entregan como `number`, NO como texto: el texto de
 * una celda 1,234 (decimal) sería «1.234», y `parseNumeroChileno` lo leería
 * como mil doscientos treinta y cuatro. Con el número, `parseNumeroChileno` lo
 * devuelve tal cual (0.125 sigue siendo 0.125).
 */

import Papa from "papaparse";
import type ExcelJS from "exceljs";
import { decodificarTexto } from "@/lib/import/decodificarTexto";
import type { FilaCruda } from "@/lib/import/planPresupuesto";

/** Mismo tope que los otros importadores de Excel del panel. */
export const MAX_BYTES_PRESUPUESTO = 10 * 1024 * 1024;

export type FormatoArchivoPresupuesto = "csv" | "xlsx";

export interface ArchivoPresupuestoLeido {
  formato: FormatoArchivoPresupuesto;
  encabezados: string[];
  filas: FilaCruda[];
}

/** Error con un mensaje escrito para el usuario (se puede mostrar tal cual). */
export class ErrorArchivoPresupuesto extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorArchivoPresupuesto";
  }
}

/** Lo mínimo que se necesita de un `File` (permite probar sin DOM). */
export interface ArchivoEntrada {
  name: string;
  size?: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export function formatoArchivoPresupuesto(
  nombre: string,
): FormatoArchivoPresupuesto | null {
  if (/\.xlsx$/i.test(nombre)) return "xlsx";
  if (/\.csv$/i.test(nombre)) return "csv";
  return null;
}

/**
 * Valor de una celda de exceljs como valor simple:
 *   · número → número (sin pasar por texto);
 *   · fecha → «AAAA-MM-DD» (exceljs entrega medianoche UTC);
 *   · fórmula → su resultado calculado (el guardado en el archivo);
 *   · texto enriquecido / hipervínculo → su texto;
 *   · error de fórmula o vacío → "".
 */
export function valorCeldaExcel(v: ExcelJS.CellValue | undefined): unknown {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10);
  }
  if (typeof v === "number") return Number.isFinite(v) ? v : "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "boolean") return v ? "VERDADERO" : "FALSO";
  if (typeof v === "object") {
    const o = v as {
      error?: string;
      result?: ExcelJS.CellValue;
      formula?: string;
      sharedFormula?: string;
      richText?: Array<{ text: string }>;
      text?: unknown;
    };
    if (o.error) return "";
    if ("formula" in o || "sharedFormula" in o || "result" in o) {
      return valorCeldaExcel(o.result);
    }
    if (Array.isArray(o.richText)) {
      return o.richText.map((r) => r.text).join("").trim();
    }
    if (typeof o.text === "string") return o.text.trim();
    // Hipervínculo cuyo texto es a su vez texto enriquecido.
    if (o.text && typeof o.text === "object") {
      return valorCeldaExcel(o.text as ExcelJS.CellValue);
    }
  }
  return "";
}

function estaVacio(v: unknown): boolean {
  return v === null || v === undefined || String(v).trim() === "";
}

/**
 * Convierte una matriz (fila 0 = encabezados) en filas con encabezado, igual
 * que Papa con `header: true` y `skipEmptyLines: true`:
 *   · las columnas sin encabezado se descartan;
 *   · un encabezado repetido se renombra «Nombre_1», «Nombre_2» (como Papa);
 *   · las filas completamente vacías se omiten.
 */
export function filasDesdeMatriz(matriz: unknown[][]): {
  encabezados: string[];
  filas: FilaCruda[];
} {
  const [cabecera = [], ...resto] = matriz;
  const usados = new Map<string, number>();
  const columnas: Array<{ indice: number; nombre: string }> = [];

  cabecera.forEach((celda, indice) => {
    const base = String(celda ?? "")
      .replace(/^\uFEFF/, "")
      .trim();
    if (!base) return;
    const repeticiones = usados.get(base) ?? 0;
    usados.set(base, repeticiones + 1);
    columnas.push({
      indice,
      nombre: repeticiones === 0 ? base : `${base}_${repeticiones}`,
    });
  });

  const filas: FilaCruda[] = [];
  for (const fila of resto) {
    if (columnas.every((c) => estaVacio(fila[c.indice]))) continue;
    const registro: FilaCruda = {};
    for (const c of columnas) {
      const v = fila[c.indice];
      registro[c.nombre] = v === null || v === undefined ? "" : v;
    }
    filas.push(registro);
  }

  return { encabezados: columnas.map((c) => c.nombre), filas };
}

/** CSV ya decodificado → filas (Papa detecta el separador). */
export function parsearCsvPresupuesto(texto: string): {
  encabezados: string[];
  filas: FilaCruda[];
} {
  let encabezados: string[] = [];
  let filas: FilaCruda[] = [];
  Papa.parse<FilaCruda>(texto, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h: string) => h.replace(/^\uFEFF/, "").trim(),
    complete: (resultados) => {
      encabezados = (resultados.meta.fields ?? []).filter(
        (h) => h.trim().length > 0,
      );
      filas = resultados.data;
    },
  });
  return { encabezados, filas };
}

async function leerMatrizXlsx(buffer: ArrayBuffer): Promise<unknown[][]> {
  const ExcelJSModulo = (await import("exceljs")).default;
  const libro = new ExcelJSModulo.Workbook();
  try {
    await libro.xlsx.load(buffer);
  } catch {
    throw new ErrorArchivoPresupuesto(
      "No se pudo leer el archivo: no parece un Excel (.xlsx) válido o está dañado.",
    );
  }
  const hoja = libro.worksheets[0];
  if (!hoja) {
    throw new ErrorArchivoPresupuesto("El archivo Excel no tiene hojas.");
  }
  const matriz: unknown[][] = [];
  hoja.eachRow({ includeEmpty: true }, (fila, numero) => {
    // `fila.values` parte en el índice 1 (columna A); se corre a base 0.
    const valores = (fila.values as ExcelJS.CellValue[]).slice(1);
    // Los arreglos de exceljs pueden traer huecos: se recorren por índice.
    const celdas: unknown[] = [];
    for (let i = 0; i < valores.length; i++) {
      celdas.push(valorCeldaExcel(valores[i]));
    }
    matriz[numero - 1] = celdas;
  });
  // Filas intermedias que exceljs no entregó quedan como vacías.
  for (let i = 0; i < matriz.length; i++) matriz[i] = matriz[i] ?? [];
  return matriz;
}

/**
 * Lee el archivo completo (CSV o .xlsx) y devuelve encabezados y filas.
 * Lanza `ErrorArchivoPresupuesto` con un mensaje para el usuario si el
 * archivo no sirve.
 */
export async function leerArchivoPresupuesto(
  archivo: ArchivoEntrada,
): Promise<ArchivoPresupuestoLeido> {
  const formato = formatoArchivoPresupuesto(archivo.name);
  if (!formato) {
    throw new ErrorArchivoPresupuesto(
      /\.xls$/i.test(archivo.name)
        ? "El formato .xls (Excel 97-2003) no se puede leer. Ábrelo en Excel y guárdalo como .xlsx o como CSV."
        : "Formato no admitido. Sube un Excel (.xlsx) o un CSV.",
    );
  }
  if (typeof archivo.size === "number" && archivo.size > MAX_BYTES_PRESUPUESTO) {
    throw new ErrorArchivoPresupuesto(
      `El archivo supera el límite de 10 MB (${(archivo.size / 1024 / 1024).toFixed(1)} MB).`,
    );
  }

  const buffer = await archivo.arrayBuffer();

  const { encabezados, filas } =
    formato === "xlsx"
      ? filasDesdeMatriz(await leerMatrizXlsx(buffer))
      : parsearCsvPresupuesto(decodificarTexto(buffer).texto);

  if (encabezados.length === 0) {
    throw new ErrorArchivoPresupuesto(
      "El archivo no tiene una fila de encabezados reconocible. La primera fila debe nombrar las columnas (Código, Descripción, Unidad, Cantidad, Precio unitario).",
    );
  }

  return { formato, encabezados, filas };
}
