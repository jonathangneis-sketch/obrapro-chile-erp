import { describe, expect, it } from "vitest";
import {
  esCuotaAsistentes,
  nombreMes,
  porcentajeUsado,
  textoDisponible,
  textoUsoMes,
} from "./cuota";

describe("cuota mensual del hub", () => {
  it("porcentaje usado acotado y sin barra cuando no hay tope", () => {
    expect(porcentajeUsado({ usado: 50, limite: 200 })).toBe(25);
    expect(porcentajeUsado({ usado: 250, limite: 200 })).toBe(100);
    expect(porcentajeUsado({ usado: 0, limite: 200 })).toBe(0);
    expect(porcentajeUsado({ usado: 10, limite: null })).toBeNull();
    expect(porcentajeUsado({ usado: 10, limite: 0 })).toBeNull();
  });

  it("textos de uso y disponibilidad", () => {
    expect(textoUsoMes({ usado: 12, limite: 300 })).toMatch(/^12 de 300 consultas este mes$/);
    expect(textoUsoMes({ usado: 12, limite: null })).toBe("12 consultas este mes");
    expect(textoDisponible({ restante: 288, limite: 300 })).toMatch(/disponibles$/);
    expect(textoDisponible({ restante: null, limite: null })).toBe("Sin tope en tu plan");
    expect(textoDisponible({ restante: 0, limite: 300 })).toMatch(/agotada/);
  });

  it("nombre del mes en español", () => {
    expect(nombreMes("2026-10")).toBe("octubre de 2026");
    expect(nombreMes("2026-01")).toBe("enero de 2026");
    expect(nombreMes("2026-13")).toBeNull();
    expect(nombreMes(null)).toBeNull();
  });

  it("valida la respuesta de la API", () => {
    const ok = { plan: "pro", mes: "2026-10", usado: 3, limite: null, restante: null, incluyeIA: true };
    expect(esCuotaAsistentes(ok)).toBe(true);
    expect(esCuotaAsistentes({ ...ok, usado: "3" })).toBe(false);
    expect(esCuotaAsistentes({ ...ok, incluyeIA: undefined })).toBe(false);
    expect(esCuotaAsistentes(null)).toBe(false);
    expect(esCuotaAsistentes({ error: "x" })).toBe(false);
  });
});
