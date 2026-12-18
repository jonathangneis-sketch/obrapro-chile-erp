import { describe, it, expect } from "vitest";
import { puedeAbrirObra } from "../accesoObra";

describe("puedeAbrirObra", () => {
  it("obra de la misma organización: sí", () => {
    expect(puedeAbrirObra({ organizationId: "o1" }, "o1", "u1")).toBe(true);
  });
  it("obra de otra empresa: no", () => {
    expect(puedeAbrirObra({ organizationId: "o2", userId: "u1" }, "o1", "u1")).toBe(false);
  });
  it("obra inexistente: no", () => {
    expect(puedeAbrirObra(null, "o1", "u1")).toBe(false);
    expect(puedeAbrirObra(undefined, "o1", "u1")).toBe(false);
  });
  it("documento antiguo sin organización: solo quien lo creó", () => {
    expect(puedeAbrirObra({ userId: "u1" }, "o1", "u1")).toBe(true);
    expect(puedeAbrirObra({ userId: "u2" }, "o1", "u1")).toBe(false);
  });
  it("sin organización en sesión no abre obras con organización vacía", () => {
    expect(puedeAbrirObra({ organizationId: "o1" }, undefined, "u1")).toBe(false);
  });
});
