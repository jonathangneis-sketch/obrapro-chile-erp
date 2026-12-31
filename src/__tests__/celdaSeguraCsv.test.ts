/** Inyección de fórmulas en los archivos que se abren con Excel. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { neutralizarFormula } from "@/lib/export/celdaSegura";
import { libroToCsv } from "@/lib/domain/finanzas/libroCsv";
import type { LibroResumen } from "@/types/finanzas";

describe("neutralizarFormula", () => {
  it.each(["=HYPERLINK(\"http://x\")", "+cmd|' /C calc'!A0", "-2+3", "@SUM(A1)", "\t=1", "\r=1"])(
    "antepone apóstrofo a %j",
    (v) => expect(neutralizarFormula(v)).toBe(`'${v}`),
  );

  it.each([-1500, "-1500", "-1.234.567,89", "-$ 1.500", "+56912345678", "-12,5%", "-", "Hormigón G25", "", null])(
    "no toca %j",
    (v) => expect(neutralizarFormula(v)).toBe(v),
  );
});

describe("exportadores", () => {
  it("el libro de compras neutraliza la razón social y conserva los montos negativos", () => {
    const csv = libroToCsv({
      lineas: [
        {
          tipoDocumento: "nota_credito", folio: 1, fechaEmision: "2026-12-01", rutContraparte: "1-9",
          razonSocial: "=1+1", montoExento: 0, montoNeto: 1000, montoIva: 190, montoTotal: 1190, esAnulacion: true,
        },
      ],
      cantidadDocumentos: 1, totalExento: 0, totalNeto: -1000, totalIva: -190, totalGeneral: -1190,
    } as unknown as LibroResumen);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain(";-1190");
    expect(csv).not.toContain("'-1190");
  });

  it.each([
    "src/app/dashboard/abastecimiento/guias/page.tsx",
    "src/app/dashboard/abastecimiento/reportes/page.tsx",
    "src/app/dashboard/abastecimiento/bodega-central/page.tsx",
    "src/app/dashboard/abastecimiento/valorizado/page.tsx",
    "src/app/dashboard/perfil/page.tsx",
    "src/components/rrhh/asistencia/TabReporteGlobal.tsx",
    "src/lib/shared/trabajador.ts",
    "src/lib/domain/legal/rat.ts",
    "src/lib/domain/hr/dj1887.ts",
    "src/lib/domain/hr/lreArchivo.ts",
    "src/lib/domain/hr/previredArchivo.ts",
    "src/lib/services/PreviredService.ts",
    "src/lib/services/lreService.ts",
  ])("%s usa la función común", (ruta) => {
    expect(readFileSync(ruta, "utf8")).toMatch(/neutralizarFormula[()]/);
  });

  it("en .xlsx un texto con «=» queda como texto, no como fórmula", async () => {
    const libro = new ExcelJS.Workbook();
    libro.addWorksheet("x").addRow(["=1+1"]);
    const leido = new ExcelJS.Workbook();
    await leido.xlsx.load(await libro.xlsx.writeBuffer());
    const celda = leido.worksheets[0].getCell("A1");
    expect(celda.type).toBe(ExcelJS.ValueType.String);
    expect(celda.formula).toBeFalsy();
  });
});
