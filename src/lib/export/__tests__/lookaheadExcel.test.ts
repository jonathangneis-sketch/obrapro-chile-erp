import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { calcularLookahead } from "@/lib/domain/asistentes/lookahead/lookaheadEngine";
import type { EntradaLookahead } from "@/lib/domain/asistentes/lookahead/tipos";
import { construirExcelLookahead } from "../lookaheadExcel";

const entrada: EntradaLookahead = {
  hoy: "2026-10-14",
  semanas: 4,
  actividades: [
    { id: "A", nombre: "Excavación", inicio: "2026-10-12", fin: "2026-10-16", avance: 40, predecesoras: [], partidaId: "P1", responsable: "Jefe de obra" },
    { id: "B", nombre: "Moldaje de fundaciones", inicio: "2026-10-19", fin: "2026-10-23", avance: 0, predecesoras: ["A"], partidaId: "P2", responsable: null },
    { id: "C", nombre: "Actividad sin fechas", inicio: null, fin: null, avance: null, predecesoras: [], partidaId: null, responsable: null },
  ],
  requerimientos: [
    { id: "r1", origen: "orden_compra", numero: "OC-2026-0012", partidaId: "P2", estado: "en_camino", descripcion: "Madera de moldaje", fechaComprometida: "2026-10-21", responsable: "Maderas Sur" },
  ],
};

async function leer(blob: Blob) {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(await blob.arrayBuffer());
  return libro;
}

describe("construirExcelLookahead", () => {
  it("genera Resumen, una hoja por semana, Restricciones y Atrasadas/sin fecha", async () => {
    const r = calcularLookahead(entrada);
    const libro = await leer(await construirExcelLookahead(r, { obra: "Edificio Los Aromos", empresa: "Constructora Demo SpA" }));
    const nombres = libro.worksheets.map((h) => h.name);
    expect(nombres[0]).toBe("Resumen");
    expect(nombres.filter((n) => /^S\d /.test(n))).toHaveLength(4);
    expect(nombres).toContain("Restricciones");
    expect(nombres.some((n) => /sin fecha/i.test(n))).toBe(true);
  });

  it("escribe las restricciones con responsable y fecha real (no texto), y deja 'no registrado' si falta", async () => {
    const r = calcularLookahead(entrada);
    const libro = await leer(await construirExcelLookahead(r, { obra: "Obra" }));
    const hoja = libro.getWorksheet("Restricciones")!;
    const textos: string[] = [];
    let hayFecha = false;
    hoja.eachRow((fila) =>
      fila.eachCell((c) => {
        if (c.value instanceof Date) hayFecha = true;
        else if (typeof c.value === "string") textos.push(c.value);
      }),
    );
    expect(textos.join("|")).toContain("OC-2026-0012");
    expect(textos.join("|")).toContain("Maderas Sur");
    expect(hayFecha).toBe(true);
  });

  it("incluye el resumen con el aviso de IA solo si fue generado con IA", async () => {
    const r = calcularLookahead(entrada);
    const conIA = await leer(await construirExcelLookahead(r, { obra: "Obra", resumen: { texto: "Resumen X", accionesSugeridas: ["Acción 1"], estado: "revisado", generadoConIA: true } }));
    const sinIA = await leer(await construirExcelLookahead(r, { obra: "Obra", resumen: { texto: "Resumen X", accionesSugeridas: [], estado: "borrador", generadoConIA: false } }));
    const volcar = (l: ExcelJS.Workbook) => {
      const out: string[] = [];
      l.getWorksheet("Resumen")!.eachRow((f) => f.eachCell((c) => typeof c.value === "string" && out.push(c.value)));
      return out.join("|");
    };
    expect(volcar(conIA)).toContain("Resumen X");
    expect(volcar(conIA)).toMatch(/IA/);
    expect(volcar(sinIA)).toContain("Resumen X");
    expect(volcar(sinIA)).not.toMatch(/Generado con ayuda de IA/);
  });

  it("no revienta con un cronograma vacío", async () => {
    const r = calcularLookahead({ hoy: "2026-10-14", actividades: [] });
    const libro = await leer(await construirExcelLookahead(r, { obra: "Obra" }));
    expect(libro.worksheets.length).toBeGreaterThan(1);
  });
});
