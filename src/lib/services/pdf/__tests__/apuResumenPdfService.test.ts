import { describe, expect, it, vi } from "vitest";
import type { APUDetallado } from "@/lib/engines/apuEngine";
import {
  exportarApuResumenPdf,
  generarApuResumenPdf,
} from "../apuResumenPdfService";

const PARTIDA_BASE: APUDetallado = {
  id: "item_1",
  codigo: "1.1",
  descripcion: "Hormigón de fundaciones G25",
  unidad: "m3",
  cantidad: 12,
  materiales: [
    {
      id: "m1",
      descripcion: "Hormigón premezclado G25",
      unidad: "m3",
      precioComercial: 95000,
      consumo: 1.05,
    },
  ],
  manoObra: [
    {
      id: "mo1",
      cargo: "Maestro albañil",
      sueldoDiarioCLP: 45000,
      rendimientoHD: 0.25,
    },
  ],
  herramientas: [
    {
      id: "h1",
      descripcion: "Vibrador de inmersión",
      precioHerramienta: 180000,
      factorDesgaste: 0.02,
    },
  ],
};

describe("apuResumenPdfService", () => {
  it("genera un documento jsPDF válido con al menos una página", () => {
    const doc = generarApuResumenPdf({
      partidas: [PARTIDA_BASE],
      leyesPct: 0.65,
      costoDirecto: 1450000,
    });

    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    const bytes = doc.output("arraybuffer");
    expect(bytes.byteLength).toBeGreaterThan(500);
  });

  it("maneja múltiples partidas con salto de página y delega el guardado en exportarApuResumenPdf", () => {
    const partidas: APUDetallado[] = Array.from({ length: 8 }, (_, idx) => ({
      ...PARTIDA_BASE,
      id: `item_${idx + 1}`,
      codigo: `1.${idx + 1}`,
      descripcion: `Partida ${idx + 1}`,
    }));

    const doc = generarApuResumenPdf({
      partidas,
      leyesPct: 0.7,
      costoDirecto: 9800000,
    });
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);

    const guardar = vi.fn();
    exportarApuResumenPdf(
      { partidas: [PARTIDA_BASE], leyesPct: 0.65, costoDirecto: 1450000 },
      "APU_Test.pdf",
      guardar,
    );
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(guardar).toHaveBeenCalledWith(expect.any(Object), "APU_Test.pdf");
  });
});
