import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/repositories/AsistenciaRepository", () => ({
  AsistenciaRepository: class {
    getResumenesPorMes = async () => [{ trabajadorId: "qr", horasExtra: 2 }, { trabajadorId: "no", horasExtra: 0 }];
  },
}));
vi.mock("@/lib/repositories/HRRepository", () => ({
  HRRepository: class {
    getAsistenciaPorTrabajadorYPeriodo = async (id: string) => (id === "capataz" ? [{ horasExtras: 3 }] : [{ horasExtras: 0 }]);
  },
}));

import { trabajadoresConHorasExtra } from "../horasExtraPeriodoService";

describe("trabajadoresConHorasExtra", () => {
  it("junta QR y asistencia diaria, solo entre los pendientes", async () => {
    const lista = ["qr", "capataz", "no"].map((id) => ({ id, nombre: id.toUpperCase() }));
    expect(await trabajadoresConHorasExtra("org", "2026-12", lista)).toEqual(["QR", "CAPATAZ"]);
  });
});
