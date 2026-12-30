/**
 * Importador de presupuesto — lectura del archivo (dic-2026).
 *
 *  · CSV guardado por Excel en Windows-1252: las tildes y la «ñ» llegaban
 *    rotas («Hormig�n») y el encabezado «Descripción» no se reconocía.
 *  · Excel (.xlsx): las celdas numéricas no pueden pasar por texto, porque
 *    «1.234» (decimal) se leería como 1234.
 *  · Plantilla descargable: `;`, BOM y cifras en formato chileno; al subirla,
 *    las cinco columnas se mapean solas.
 */

import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { decodificarTexto } from "@/lib/import/decodificarTexto";
import {
  ENCABEZADOS_PLANTILLA,
  generarPlantillaPresupuestoCsv,
} from "@/lib/import/plantillaPresupuesto";
import {
  ErrorArchivoPresupuesto,
  filasDesdeMatriz,
  leerArchivoPresupuesto,
  parsearCsvPresupuesto,
  valorCeldaExcel,
  type ArchivoEntrada,
} from "@/lib/import/leerArchivoPresupuesto";
import {
  detectarMapeoPresupuesto,
  planearImportacion,
} from "@/lib/import/planPresupuesto";

/** «Hormigón año» en Windows-1252: ó = 0xF3, ñ = 0xF1. */
const HORMIGON_ANO_1252 = new Uint8Array([
  0x48, 0x6f, 0x72, 0x6d, 0x69, 0x67, 0xf3, 0x6e, 0x20, 0x61, 0xf1, 0x6f,
]);

function archivo(nombre: string, bytes: Uint8Array | ArrayBuffer): ArchivoEntrada {
  const buffer =
    bytes instanceof Uint8Array
      ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      : bytes;
  return {
    name: nombre,
    size: buffer.byteLength,
    arrayBuffer: async () => buffer as ArrayBuffer,
  };
}

function concatenar(...partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const salida = new Uint8Array(total);
  let i = 0;
  for (const p of partes) {
    salida.set(p, i);
    i += p.length;
  }
  return salida;
}

const ascii = (t: string) => new TextEncoder().encode(t);

describe("decodificarTexto", () => {
  it("UTF-8 con BOM: quita el BOM y conserva las tildes", () => {
    const bytes = concatenar(
      new Uint8Array([0xef, 0xbb, 0xbf]),
      new TextEncoder().encode("Código;Descripción\r\n1.1;Hormigón año"),
    );
    const r = decodificarTexto(bytes);
    expect(r.codificacion).toBe("utf-8");
    expect(r.texto.charCodeAt(0)).not.toBe(0xfeff);
    expect(r.texto).toBe("Código;Descripción\r\n1.1;Hormigón año");
  });

  it("UTF-8 sin BOM", () => {
    const r = decodificarTexto(new TextEncoder().encode("Hormigón año m³"));
    expect(r).toEqual({ texto: "Hormigón año m³", codificacion: "utf-8" });
  });

  it("acepta un ArrayBuffer además de un Uint8Array", () => {
    const r = decodificarTexto(new TextEncoder().encode("año").buffer as ArrayBuffer);
    expect(r.texto).toBe("año");
  });

  it("Windows-1252 (CSV de Excel en Chile): «Hormigón año» se decodifica bien", () => {
    const r = decodificarTexto(HORMIGON_ANO_1252);
    expect(r.codificacion).toBe("windows-1252");
    expect(r.texto).toBe("Hormigón año");
    expect(r.texto).not.toContain("\uFFFD");
  });

  it("ASCII puro se trata como UTF-8", () => {
    expect(decodificarTexto(ascii("Codigo;Cantidad")).codificacion).toBe("utf-8");
  });
});

describe("plantilla descargable", () => {
  const texto = generarPlantillaPresupuestoCsv();

  it("empieza con BOM, usa ; y CRLF, y trae encabezado + ejemplos", () => {
    expect(texto.charCodeAt(0)).toBe(0xfeff);
    const lineas = texto.slice(1).split("\r\n").filter(Boolean);
    expect(lineas[0]).toBe(ENCABEZADOS_PLANTILLA.join(";"));
    expect(lineas.length).toBeGreaterThanOrEqual(3);
    expect(lineas.length).toBeLessThanOrEqual(4);
    expect(lineas[1]).toContain("Hormigón");
    expect(lineas[1]).toContain("m³");
    expect(lineas[1]).toContain(";0,125;12.500");
  });

  it("sus encabezados se mapean solos en el importador", () => {
    expect(detectarMapeoPresupuesto([...ENCABEZADOS_PLANTILLA])).toEqual({
      codigo: "Código",
      descripcion: "Descripción",
      unidad: "Unidad",
      cantidad: "Cantidad",
      precioUnitario: "Precio unitario",
    });
  });

  it("subida tal cual (bytes UTF-8 con BOM) se importa con las cifras correctas", async () => {
    const leido = await leerArchivoPresupuesto(
      archivo("plantilla.csv", new TextEncoder().encode(texto)),
    );
    expect(leido.formato).toBe("csv");
    expect(leido.encabezados).toEqual([...ENCABEZADOS_PLANTILLA]);
    const plan = planearImportacion(
      leido.filas,
      detectarMapeoPresupuesto(leido.encabezados),
      [],
    );
    expect(plan.errores).toEqual([]);
    expect(plan.aCrear.map((p) => [p.codigo, p.unidad, p.cantidad, p.precioUnitario])).toEqual([
      ["1.1", "m³", 0.125, 12500],
      ["1.2", "m²", 24.5, 8900],
      ["2.1", "kg", 1250, 1150],
    ]);
  });
});

describe("leerArchivoPresupuesto — CSV", () => {
  it("CSV en Windows-1252 con ;: encabezados y textos con tildes intactos", async () => {
    const bytes = concatenar(
      ascii("C"),
      new Uint8Array([0xf3]), // ó
      ascii("digo;Descripci"),
      new Uint8Array([0xf3]),
      ascii("n;Unidad;Cantidad;Precio unitario\r\n1.1;"),
      HORMIGON_ANO_1252,
      ascii(";m3;0,125;12.500\r\n"),
    );
    const leido = await leerArchivoPresupuesto(archivo("ppto.csv", bytes));
    expect(leido.encabezados).toEqual([
      "Código",
      "Descripción",
      "Unidad",
      "Cantidad",
      "Precio unitario",
    ]);
    expect(leido.filas).toHaveLength(1);
    expect(leido.filas[0]["Descripción"]).toBe("Hormigón año");
    const mapeo = detectarMapeoPresupuesto(leido.encabezados);
    expect(mapeo.descripcion).toBe("Descripción");
    const plan = planearImportacion(leido.filas, mapeo, []);
    expect(plan.aCrear[0]).toMatchObject({ cantidad: 0.125, precioUnitario: 12500 });
  });

  it("CSV con comas (export de sistemas) también se lee", () => {
    const r = parsearCsvPresupuesto("Codigo,Descripcion,Cantidad,Precio\n1,Radier,10,5000\n\n");
    expect(r.encabezados).toEqual(["Codigo", "Descripcion", "Cantidad", "Precio"]);
    expect(r.filas).toEqual([{ Codigo: "1", Descripcion: "Radier", Cantidad: "10", Precio: "5000" }]);
  });

  it("rechaza .xls antiguo y formatos desconocidos con un mensaje claro", async () => {
    await expect(leerArchivoPresupuesto(archivo("viejo.xls", ascii("x")))).rejects.toThrow(/\.xlsx/);
    await expect(leerArchivoPresupuesto(archivo("foto.png", ascii("x")))).rejects.toBeInstanceOf(
      ErrorArchivoPresupuesto,
    );
  });

  it("rechaza un archivo sin encabezados", async () => {
    await expect(leerArchivoPresupuesto(archivo("vacio.csv", ascii("")))).rejects.toBeInstanceOf(
      ErrorArchivoPresupuesto,
    );
  });
});

describe("valorCeldaExcel / filasDesdeMatriz", () => {
  it("resuelve números, fechas, fórmulas, texto enriquecido, hipervínculos y errores", () => {
    expect(valorCeldaExcel(0.125)).toBe(0.125);
    expect(valorCeldaExcel("  m³ ")).toBe("m³");
    expect(valorCeldaExcel(new Date(Date.UTC(2026, 11, 30)))).toBe("2026-12-30");
    expect(valorCeldaExcel({ formula: "D2*E2", result: 1562.5, date1904: false })).toBe(1562.5);
    expect(
      valorCeldaExcel({ richText: [{ text: "Hormigón " }, { text: "G25" }] }),
    ).toBe("Hormigón G25");
    expect(valorCeldaExcel({ text: "Ver ficha", hyperlink: "https://example.com" })).toBe("Ver ficha");
    expect(valorCeldaExcel({ error: "#DIV/0!" })).toBe("");
    expect(valorCeldaExcel(null)).toBe("");
    expect(valorCeldaExcel(undefined)).toBe("");
  });

  it("arma filas como Papa: descarta columnas sin encabezado, renombra repetidos y omite filas vacías", () => {
    const r = filasDesdeMatriz([
      ["\uFEFFCódigo", "", "Cantidad", "Cantidad"],
      ["1.1", "x", 2, 3],
      [null, "", "", undefined],
      ["1.2", "", 0.5],
    ]);
    expect(r.encabezados).toEqual(["Código", "Cantidad", "Cantidad_1"]);
    expect(r.filas).toEqual([
      { Código: "1.1", Cantidad: 2, Cantidad_1: 3 },
      { Código: "1.2", Cantidad: 0.5, Cantidad_1: "" },
    ]);
  });
});

describe("leerArchivoPresupuesto — Excel (.xlsx real)", () => {
  async function xlsx(filas: unknown[][]): Promise<ArchivoEntrada> {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("Presupuesto");
    filas.forEach((f) => hoja.addRow(f));
    libro.addWorksheet("Otra hoja").addRow(["No", "se", "lee"]);
    const buf = await libro.xlsx.writeBuffer();
    return archivo("presupuesto.xlsx", new Uint8Array(buf as ArrayBuffer));
  }

  it("lee la primera hoja con la fila 1 como encabezados y conserva los números", async () => {
    const f = await xlsx([
      ["Código", "Descripción", "Unidad", "Cantidad", "Precio unitario", "Total"],
      ["1.1", "Hormigón G25 en fundaciones", "m³", 0.125, 12500, { formula: "D2*E2", result: 1562.5 }],
      ["1.2", { richText: [{ text: "Moldaje " }, { text: "madera" }] }, "m²", 1.234, 8900, { formula: "D3*E3", result: 10982.6 }],
      [],
      ["2.1", "Acero A630-420H", "kg", 1250, 1150.5, null],
    ]);
    const leido = await leerArchivoPresupuesto(f);
    expect(leido.formato).toBe("xlsx");
    expect(leido.encabezados).toEqual([
      "Código",
      "Descripción",
      "Unidad",
      "Cantidad",
      "Precio unitario",
      "Total",
    ]);
    expect(leido.filas).toHaveLength(3);
    expect(leido.filas[0]).toMatchObject({ Cantidad: 0.125, "Precio unitario": 12500, Total: 1562.5 });
    expect(leido.filas[1]["Descripción"]).toBe("Moldaje madera");

    const plan = planearImportacion(
      leido.filas,
      detectarMapeoPresupuesto(leido.encabezados),
      [],
    );
    expect(plan.errores).toEqual([]);
    // 1,234 (decimal en Excel) NO puede convertirse en 1234.
    expect(plan.aCrear.map((p) => [p.codigo, p.cantidad, p.precioUnitario])).toEqual([
      ["1.1", 0.125, 12500],
      ["1.2", 1.234, 8900],
      ["2.1", 1250, 1150.5],
    ]);
  });

  it("un archivo .xlsx dañado da un mensaje claro", async () => {
    await expect(
      leerArchivoPresupuesto(archivo("malo.xlsx", ascii("no es un excel"))),
    ).rejects.toThrow(/no parece un Excel/);
  });
});
