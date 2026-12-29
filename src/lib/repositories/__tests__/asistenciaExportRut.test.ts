import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {} }));

import { AsistenciaRepository } from "../AsistenciaRepository";

describe("generarExportDT", () => {
  it("imprime el RUT de la ficha, nunca el id interno", async () => {
    const repo = new AsistenciaRepository();
    vi.spyOn(repo, "getMarcajesPorFecha").mockResolvedValue(
      ["idInterno1", "12345678-5", "idInterno2"].map((trabajadorId) => ({
        trabajadorId,
        trabajadorNombre: "X",
        tipo: "entrada",
        dentroGeocerca: null,
        hash: "0".repeat(64),
        fechaISO: "2026-12-01",
        metodo: "qr",
      })) as never,
    );
    const filas = await repo.generarExportDT("org", "2026-12-01", "2026-12-01", [], undefined, new Map([["idInterno1", "7.654.321-6"]]));
    expect(filas.map((f) => f.RUT)).toEqual(["7.654.321-6", "12345678-5", ""]);
  });
});
