/**
 * Humo de ExcelJS con `unzipper` y `uuid` forzados desde `package.json`
 * (overrides): escribir, releer y leer por flujo (la vía que usa `unzipper`).
 */
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";

async function libroDePrueba(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const hoja = wb.addWorksheet("Presupuesto");
  hoja.addRow(["Partida", "Total"]);
  hoja.addRow(["Radier", 1500]);
  // La barra de datos es la que pide un identificador a `uuid`.
  hoja.addConditionalFormatting({
    ref: "B2:B2",
    rules: [{ type: "dataBar", priority: 1, cfvo: [{ type: "min" }, { type: "max" }] } as never],
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe("ExcelJS", () => {
  it("escribe y vuelve a leer el libro", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await libroDePrueba()) as never);
    expect(wb.getWorksheet("Presupuesto")?.getCell("A2").value).toBe("Radier");
  });

  it("lee por flujo (unzipper)", async () => {
    const lector = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from(await libroDePrueba()), {
      sharedStrings: "cache",
      worksheets: "emit",
    });
    const filas: unknown[] = [];
    for await (const hoja of lector) {
      for await (const fila of hoja) filas.push(fila.values);
    }
    expect(filas).toEqual([
      [undefined, "Partida", "Total"],
      [undefined, "Radier", 1500],
    ]);
  });
});
