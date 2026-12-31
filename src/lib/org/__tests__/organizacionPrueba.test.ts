import { describe, expect, it } from "vitest";
import { esOrganizacionDePrueba } from "../organizacionPrueba";

describe("esOrganizacionDePrueba", () => {
  it("reconoce las empresas de prueba conocidas y las marcadas con esPrueba", () => {
    expect(esOrganizacionDePrueba("demo-org-001")).toBe(true);
    expect(esOrganizacionDePrueba("org_KjZc0NEu1wOaFNkvr9bcC5qVMH52", {})).toBe(true);
    expect(esOrganizacionDePrueba("org_cualquiera", { esPrueba: true })).toBe(true);
  });

  it("una empresa real no es de prueba (un esPrueba que no es true no cuenta)", () => {
    expect(esOrganizacionDePrueba("org_real")).toBe(false);
    expect(esOrganizacionDePrueba("org_real", { esPrueba: "true" })).toBe(false);
    expect(esOrganizacionDePrueba("org_real", null)).toBe(false);
  });
});
