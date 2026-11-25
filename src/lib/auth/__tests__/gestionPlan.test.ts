import { describe, expect, it } from "vitest";
import { puedeGestionarPlan } from "../gestionPlan";

describe("puedeGestionarPlan", () => {
  it("el dueño puede aunque no tenga rol de aplicación (cuentas antiguas)", () => {
    expect(puedeGestionarPlan({ role: "owner", rolAplicacion: "" })).toBe(true);
  });
  it("SUPER_ADMIN y ADMIN pueden", () => {
    expect(puedeGestionarPlan({ role: "editor", rolAplicacion: "SUPER_ADMIN" })).toBe(true);
    expect(puedeGestionarPlan({ role: "editor", rolAplicacion: "ADMIN" })).toBe(true);
  });
  it.each(["RRHH", "CONTADOR", "BODEGUERO", "JEFE_TERRENO", "ITO", "CLIENTE", ""])(
    "%s no puede",
    (rol) => {
      expect(puedeGestionarPlan({ role: "editor", rolAplicacion: rol })).toBe(false);
    },
  );
  it("un lector no puede aunque su rol de aplicación sea raro", () => {
    expect(puedeGestionarPlan({ role: "lector", rolAplicacion: "" })).toBe(false);
  });
});
