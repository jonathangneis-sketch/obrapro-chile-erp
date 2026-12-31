/** Humo de jsPDF + autotable: tras actualizar la librería, el PDF sigue saliendo. */
import { describe, expect, it } from "vitest";
import { APUEngine, type APUDetallado } from "@/lib/engines/apuEngine";
import { generarApuResumenPdf } from "@/lib/services/pdf/apuResumenPdfService";

const partida: APUDetallado = {
  id: "p1",
  codigo: "01.01",
  descripcion: "Radier de prueba",
  unidad: "m2",
  cantidad: 10,
  precioUnitario: 0,
  materiales: [],
  manoObra: [],
  herramientas: [],
  subcontratos: [],
};

describe("PDF con jsPDF", () => {
  it("genera el APU con tabla, membrete y pie", () => {
    const calculada = APUEngine.calcularAPUDetallado(partida);
    const doc = generarApuResumenPdf({
      partidas: Array.from({ length: 12 }, () => calculada),
      leyesPct: 0.3,
      costoDirecto: 123456,
    });
    const bytes = Buffer.from(doc.output("arraybuffer"));

    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(2000);
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(doc.output()).toContain("Radier de prueba");
  });
});
