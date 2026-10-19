/**
 * Lectura de un archivo de nómina y detección de columnas.
 *
 * ── Por qué esto vive separado de la pantalla ───────────────────────────────
 *
 * La parte frágil de una carga masiva no es el `<input type="file">`: es
 * decidir que la columna «Remuneración base» del archivo es el `sueldoBase`
 * del sistema. Si esa detección se equivoca, la importación no falla — entra
 * con los datos en la columna equivocada y nadie lo nota hasta la primera
 * liquidación.
 *
 * Por eso el mapeo es una función pura y testeable, y la pantalla siempre
 * muestra qué columna quedó asociada a qué campo antes de importar.
 */

import Papa from "papaparse";
import type { MapeoNómina } from "@/lib/rrhh/planNomina";

export interface ArchivoNomina {
  encabezados: string[];
  filas: Array<Record<string, unknown>>;
}

/** Campos que la importación necesita sí o sí. */
export const CAMPOS_OBLIGATORIOS: Array<keyof MapeoNómina> = [
  "rut",
  "nombres",
  "apellidos",
  "sueldoBase",
];

/** Etiqueta humana de cada campo, para la pantalla. */
export const ETIQUETAS_CAMPO: Record<keyof MapeoNómina, string> = {
  rut: "RUT",
  nombres: "Nombres",
  apellidos: "Apellidos",
  cargo: "Cargo",
  tipoContrato: "Tipo de contrato",
  fechaIngreso: "Fecha de ingreso",
  sueldoBase: "Sueldo base",
  afp: "AFP",
  prevision: "Previsión de salud",
  mutual: "Mutualidad",
};

/**
 * Sinónimos por campo. Se comparan sobre el encabezado **normalizado**
 * (minúsculas, sin tildes, sin signos). El orden importa: gana el primero.
 */
const SINONIMOS: Record<keyof MapeoNómina, string[]> = {
  rut: ["rut", "run", "rut trabajador", "rut del trabajador", "rut empleado"],
  nombres: ["nombres", "nombre", "nombres trabajador", "primer nombre"],
  apellidos: [
    "apellidos",
    "apellido",
    "apellido paterno",
    "apellidos paterno materno",
    "apellidos trabajador",
  ],
  cargo: ["cargo", "puesto", "cargo actual", "funcion", "oficio"],
  tipoContrato: [
    "tipo contrato",
    "tipo de contrato",
    "contrato",
    "modalidad contractual",
  ],
  fechaIngreso: [
    "fecha ingreso",
    "fecha de ingreso",
    "ingreso",
    "fecha contratacion",
    "fecha de contratacion",
    "fecha inicio contrato",
  ],
  sueldoBase: [
    "sueldo base",
    "sueldo",
    "sueldo bruto",
    "remuneracion base",
    "remuneracion",
    "renta",
    "renta bruta",
  ],
  afp: ["afp", "administradora de fondos", "administradora de pensiones"],
  prevision: [
    "prevision",
    "prevision de salud",
    "salud",
    "sistema de salud",
    "isapre fonasa",
    "fonasa isapre",
  ],
  mutual: ["mutual", "mutualidad", "organismo administrador", "ley 16744"],
};

/** Encabezados que nunca corresponden al trabajador (son de la empresa). */
const ENCABEZADOS_EXCLUIDOS = /(empresa|razon social|proveedor|contratista)/;

/** Minúsculas, sin tildes, sin puntuación y con espacios colapsados. */
export function normalizarEncabezado(valor: string): string {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Decide qué columna del archivo alimenta cada campo del sistema.
 *
 * Devuelve `""` cuando no encuentra una columna para el campo. La pantalla
 * pide completarlo a mano; no se adivina.
 */
export function detectarMapeo(encabezados: string[]): MapeoNómina {
  const disponibles = encabezados
    .map((original) => ({ original, normal: normalizarEncabezado(original) }))
    .filter(
      (h) => h.normal.length > 0 && !ENCABEZADOS_EXCLUIDOS.test(h.normal),
    );

  const usados = new Set<string>();
  const mapeo = {} as MapeoNómina;

  // Paso 1: coincidencias exactas, probando los sinónimos en su orden de
  // prioridad. Se resuelven todas antes de pasar a las parciales para que un
  // `includes` codicioso no se lleve la columna que otro campo necesita.
  for (const campo of Object.keys(SINONIMOS) as Array<keyof MapeoNómina>) {
    let encontrado: { original: string } | undefined;
    for (const sinonimo of SINONIMOS[campo]) {
      encontrado = disponibles.find(
        (h) => !usados.has(h.original) && h.normal === sinonimo,
      );
      if (encontrado) break;
    }
    if (encontrado) {
      mapeo[campo] = encontrado.original;
      usados.add(encontrado.original);
    } else {
      mapeo[campo] = "";
    }
  }

  // Paso 2: coincidencias parciales para lo que quedó vacío. Se prueban los
  // sinónimos más largos primero: con el orden natural, «sueldo» capturaría
  // antes «sueldo base», y «fecha ingreso» antes «fecha de ingreso».
  for (const campo of Object.keys(SINONIMOS) as Array<keyof MapeoNómina>) {
    if (mapeo[campo]) continue;
    const sinonimos = [...SINONIMOS[campo]].sort((a, b) => b.length - a.length);
    const encontrado = disponibles.find(
      (h) =>
        !usados.has(h.original) && sinonimos.some((s) => h.normal.includes(s)),
    );
    if (encontrado) {
      mapeo[campo] = encontrado.original;
      usados.add(encontrado.original);
    }
  }

  return mapeo;
}

/** Columnas obligatorias que quedaron sin asignar. */
export function columnasFaltantes(mapeo: MapeoNómina): string[] {
  return CAMPOS_OBLIGATORIOS.filter((c) => !mapeo[c]).map(
    (c) => ETIQUETAS_CAMPO[c],
  );
}

/**
 * Parsea un CSV de nómina.
 *
 * `delimiter` se deja sin definir a propósito: Papaparse lo detecta, y así
 * funciona tanto el CSV con coma (export de sistemas) como el que Excel en
 * español guarda con punto y coma.
 */
export function parsearNominaCsv(texto: string): ArchivoNomina {
  const resultado = Papa.parse<Record<string, unknown>>(texto, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.replace(/^\uFEFF/, "").trim(),
  });

  const encabezados = (resultado.meta.fields ?? []).filter(
    (h) => h.trim().length > 0,
  );
  if (encabezados.length === 0) {
    throw new Error(
      "El archivo no tiene una fila de encabezados reconocible. La primera fila debe nombrar las columnas (RUT, Nombres, Apellidos, Sueldo base…).",
    );
  }

  // Filas completamente vacías ya las descarta `skipEmptyLines`; las que solo
  // traen espacios se filtran acá para no contarlas como trabajadores.
  const filas = resultado.data.filter((f) =>
    Object.values(f).some((v) => String(v ?? "").trim().length > 0),
  );

  return { encabezados, filas };
}

/**
 * Convierte la primera hoja de un `.xlsx` en el mismo formato que el CSV.
 *
 * `exceljs` se carga dinámicamente: una constructora que sube CSV no paga el
 * peso de la librería en el bundle inicial.
 */
export async function parsearNominaXlsx(
  buffer: ArrayBuffer,
): Promise<ArchivoNomina> {
  const ExcelJS = (await import("exceljs")).default;
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(buffer);

  const hoja = libro.worksheets[0];
  if (!hoja) throw new Error("El archivo no tiene hojas.");

  const filaEncabezado = hoja.getRow(1);
  const encabezados: string[] = [];
  filaEncabezado.eachCell({ includeEmpty: false }, (celda, col) => {
    const texto = String(celda.text ?? "")
      .replace(/^\uFEFF/, "")
      .trim();
    if (texto) encabezados[col] = texto;
  });

  if (encabezados.filter(Boolean).length === 0) {
    throw new Error(
      "La primera hoja no tiene encabezados. La fila 1 debe nombrar las columnas.",
    );
  }

  const filas: Array<Record<string, unknown>> = [];
  hoja.eachRow({ includeEmpty: false }, (fila, numero) => {
    if (numero === 1) return;
    const registro: Record<string, unknown> = {};
    let tieneDatos = false;
    encabezados.forEach((encabezado, col) => {
      if (!encabezado) return;
      const celda = fila.getCell(col);
      const valor =
        celda.value instanceof Date
          ? celda.value.toISOString().slice(0, 10)
          : (celda.text ?? "").trim();
      registro[encabezado] = valor;
      if (String(valor).trim().length > 0) tieneDatos = true;
    });
    if (tieneDatos) filas.push(registro);
  });

  return { encabezados: encabezados.filter(Boolean), filas };
}

/**
 * Plantilla descargable, con una fila de ejemplo.
 *
 * Se entrega con `;` y BOM porque el usuario la va a abrir en Excel en
 * español: con coma, Excel mete todo en una sola columna y la plantilla
 * enseña a hacerlo mal.
 */
export function plantillaNominaCsv(): string {
  const encabezados = Object.values(ETIQUETAS_CAMPO).join(";");
  const ejemplo = [
    "12.345.678-5",
    "Juan",
    "Pérez",
    "Maestro",
    "indefinido",
    "2024-01-15",
    "850.000",
    "AFP Habitat",
    "fonasa",
    "achs",
  ].join(";");
  return `\uFEFF${encabezados}\n${ejemplo}\n`;
}
