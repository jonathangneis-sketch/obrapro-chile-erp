import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { ErrorLecturaExcel, leerFilasExcel } from "../importacionExcel";
import { aNodosGantt, construirPrevia } from "../importacion";

async function archivo(filas: unknown[][], nombre = "cronograma.xlsx"): Promise<File> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Cronograma");
  filas.forEach((f) => hoja.addRow(f));
  const buf = await libro.xlsx.writeBuffer();
  return new File([buf], nombre);
}

describe("leerFilasExcel + construirPrevia (extremo a extremo con un .xlsx real)", () => {
  it("lee un export estilo MS Project con fechas reales y predecesoras", async () => {
    const f = await archivo([
      ["Cronograma de obra"],
      ["Id", "Nombre de tarea", "Duración", "Comienzo", "Fin", "Predecesoras", "% completado"],
      [1, "Excavación", "5 días", new Date(Date.UTC(2026, 9, 12)), new Date(Date.UTC(2026, 9, 16)), "", 0.4],
      [2, "Moldaje", "5 días", new Date(Date.UTC(2026, 9, 19)), new Date(Date.UTC(2026, 9, 23)), "1", 0],
      [3, "Hormigón", "3 días", new Date(Date.UTC(2026, 9, 26)), new Date(Date.UTC(2026, 9, 28)), "2FS+1 día", 0],
    ]);
    const previa = construirPrevia(await leerFilasExcel(f));
    expect(previa.puedeImportar).toBe(true);
    expect(previa.validas).toHaveLength(3);
    expect(previa.validas[0]).toMatchObject({ id: "1", nombre: "Excavación", inicio: "2026-10-12", fin: "2026-10-16", avance: 40 });
    expect(previa.validas[2].predecesoras).toEqual(["2"]);
    const nodos = aNodosGantt(previa.validas);
    expect(nodos.map((n) => n.tareaId)).toEqual(["1", "2", "3"]);
    expect(nodos[1].predecesoras).toEqual(["1"]);
  });

  it("bloquea la importación si hay un ciclo de predecesoras", async () => {
    const f = await archivo([
      ["Id", "Nombre", "Inicio", "Fin", "Predecesoras"],
      ["A", "Uno", "12-10-2026", "16-10-2026", "B"],
      ["B", "Dos", "19-10-2026", "23-10-2026", "A"],
    ]);
    const previa = construirPrevia(await leerFilasExcel(f));
    expect(previa.puedeImportar).toBe(false);
    expect(previa.errores.length).toBeGreaterThan(0);
  });

  it("rechaza archivos que no son .xlsx o están dañados, con un mensaje claro", async () => {
    await expect(leerFilasExcel(new File(["a,b"], "datos.csv"))).rejects.toBeInstanceOf(ErrorLecturaExcel);
    await expect(leerFilasExcel(new File(["no es un excel"], "falso.xlsx"))).rejects.toThrow(/no parece un Excel/);
  });
});
