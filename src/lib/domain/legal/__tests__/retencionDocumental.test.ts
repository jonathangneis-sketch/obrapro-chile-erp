import { describe, it, expect } from "vitest";
import {
  RETENCION_LEGAL,
  separarPorRetencionLegal,
  tieneRetencionLegal,
  explicarRetencion,
} from "../retencionDocumental";

describe("tieneRetencionLegal", () => {
  it.each([
    "liquidaciones_sueldo",
    "contratos_trabajo",
    "finiquitos",
    "asistencia_diaria",
    "finanzas_facturacion",
    "cuentas_por_cobrar",
    "audit_logs",
  ])("retiene %s", (coleccion) => {
    expect(tieneRetencionLegal(coleccion)).toBe(true);
  });

  it.each(["crm_clientes", "apus", "presupuestos", "quality_checklists", "rdis"])(
    "no retiene %s (dato operativo, sin obligación legal de conservación)",
    (coleccion) => {
      expect(tieneRetencionLegal(coleccion)).toBe(false);
    },
  );

  it("no confunde propiedades heredadas de Object con colecciones retenidas", () => {
    // `"constructor" in obj` daría true por la cadena de prototipos y
    // convertiría una colección inexistente en "retenida".
    expect(tieneRetencionLegal("constructor")).toBe(false);
    expect(tieneRetencionLegal("toString")).toBe(false);
    expect(tieneRetencionLegal("__proto__")).toBe(false);
  });
});

describe("separarPorRetencionLegal", () => {
  it("separa purgables de retenidas", () => {
    const { purgables, retenidas } = separarPorRetencionLegal([
      "crm_clientes",
      "liquidaciones_sueldo",
      "apus",
      "finiquitos",
    ]);
    expect(purgables).toEqual(["crm_clientes", "apus"]);
    expect(retenidas.map((r) => r.coleccion)).toEqual(["liquidaciones_sueldo", "finiquitos"]);
  });

  it("acompaña cada retención con su fundamento legal", () => {
    const { retenidas } = separarPorRetencionLegal(["finiquitos"]);
    expect(retenidas[0].fundamento).toMatch(/Art\. 177/);
    expect(retenidas[0].fundamento.length).toBeGreaterThan(20);
  });

  it("conserva el orden recibido en ambas listas", () => {
    const entrada = ["z_operativa", "liquidaciones_sueldo", "a_operativa", "audit_logs"];
    const { purgables, retenidas } = separarPorRetencionLegal(entrada);
    expect(purgables).toEqual(["z_operativa", "a_operativa"]);
    expect(retenidas.map((r) => r.coleccion)).toEqual(["liquidaciones_sueldo", "audit_logs"]);
  });

  it("con lista vacía no purga ni retiene nada", () => {
    expect(separarPorRetencionLegal([])).toEqual({ purgables: [], retenidas: [] });
  });

  it("nunca deja pasar a purgables una colección con retención", () => {
    // Invariante central: cualquier lista que se le pase, ninguna retenida
    // puede terminar en purgables.
    const todas = [...Object.keys(RETENCION_LEGAL), "operativa_1", "operativa_2"];
    const { purgables } = separarPorRetencionLegal(todas);
    for (const coleccion of Object.keys(RETENCION_LEGAL)) {
      expect(purgables).not.toContain(coleccion);
    }
    expect(purgables).toEqual(["operativa_1", "operativa_2"]);
  });

  it("cada fundamento cita una norma concreta", () => {
    // Un fundamento genérico ('por motivos legales') no le sirve a nadie que
    // tenga que responderle a un fiscalizador o al titular de los datos.
    for (const [coleccion, fundamento] of Object.entries(RETENCION_LEGAL)) {
      expect(fundamento, coleccion).toMatch(/Art\.|Res\. Ex\.|auditoría/i);
    }
  });
});

describe("explicarRetencion", () => {
  it("no dice nada cuando no se retuvo nada", () => {
    expect(explicarRetencion([])).toBeNull();
  });

  it("nombra las colecciones conservadas y la norma que lo permite", () => {
    const mensaje = explicarRetencion([
      { coleccion: "liquidaciones_sueldo", fundamento: "..." },
      { coleccion: "finiquitos", fundamento: "..." },
    ]);
    expect(mensaje).toContain("liquidaciones_sueldo");
    expect(mensaje).toContain("finiquitos");
    expect(mensaje).toMatch(/21\.719/);
  });
});
