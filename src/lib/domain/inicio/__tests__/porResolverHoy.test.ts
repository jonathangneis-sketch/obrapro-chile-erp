import { describe, expect, it } from "vitest";
import { CARGANDO, ERROR_LECTURA, leido, lineaPendientes } from "../porResolverHoy";

const f = (lectura: Parameters<typeof lineaPendientes>[0][number]["lectura"], s = "cobro", p = "cobros") => ({
  lectura,
  nombre: [s, p] as const,
});

describe("lineaPendientes", () => {
  it("nombra lo pendiente en singular y plural, y resume desde el cuarto", () => {
    expect(lineaPendientes([f(leido(1)), f(leido(2), "compra", "compras"), f(leido(0))])).toBe("Hoy: 1 cobro · 2 compras.");
    expect(lineaPendientes([f(leido(1)), f(leido(1)), f(leido(1)), f(leido(1)), f(leido(1))])).toMatch(/ y 2 más\.$/);
  });
  it("solo dice «sin pendientes» si todo se leyó", () => {
    expect(lineaPendientes([f(leido(0))])).toBe("Sin pendientes registrados para hoy.");
    expect(lineaPendientes([f(leido(0)), f(ERROR_LECTURA)])).toMatch(/No se pudieron revisar/);
    expect(lineaPendientes([f(leido(0))], { incompleto: true })).toMatch(/No se pudieron revisar/);
    expect(lineaPendientes([f(leido(0)), f(CARGANDO)])).toMatch(/Revisando/);
  });
});
