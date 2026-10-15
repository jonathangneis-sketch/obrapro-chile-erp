import { describe, expect, it } from "vitest";
import { ORGANISMOS_LEY_16744 } from "@/lib/domain/hr/parametrosLiquidacion";
import { LISTA_ORGANISMOS, ORGANISMOS, claveOrganismo, organismoDeLaEmpresa } from "./organismos";

describe("organismos de la Ley 16.744", () => {
  it("tiene exactamente los organismos que la empresa puede elegir en su perfil", () => {
    expect(LISTA_ORGANISMOS.map((o) => o.clave).sort()).toEqual(ORGANISMOS_LEY_16744.map((o) => o.valor).sort());
  });

  it("cada organismo enlaza a su sitio oficial por https y trae teléfonos coherentes", () => {
    for (const o of LISTA_ORGANISMOS) {
      expect(o.urlQueHacer).toMatch(/^https:\/\//);
      expect(o.telefonos.length).toBeGreaterThan(0);
      for (const t of o.telefonos) {
        // `marcar` es el número sin espacios ni guiones, listo para `tel:`.
        expect(t.marcar).toMatch(/^\d{3,12}$/);
        expect(t.numero.replace(/\D/g, "")).toBe(t.marcar);
      }
    }
  });

  it("los dominios son los oficiales de cada organismo", () => {
    expect(new URL(ORGANISMOS.achs.urlQueHacer).hostname).toMatch(/(^|\.)achs\.cl$/);
    expect(new URL(ORGANISMOS.museg.urlQueHacer).hostname).toMatch(/(^|\.)mutual\.cl$/);
    expect(new URL(ORGANISMOS.ist.urlQueHacer).hostname).toMatch(/(^|\.)ist\.cl$/);
    expect(new URL(ORGANISMOS.isl.urlQueHacer).hostname).toMatch(/(^|\.)isl\.gob\.cl$/);
  });

  it("el ISL no ofrece su teléfono como ambulancia", () => {
    expect(ORGANISMOS.isl.telefonos[0].etiqueta).toMatch(/no es ambulancia/i);
  });
});

describe("claveOrganismo", () => {
  it("normaliza mayúsculas y espacios", () => {
    expect(claveOrganismo(" ACHS ")).toBe("achs");
    expect(claveOrganismo("museg")).toBe("museg");
  });
  it("rechaza lo desconocido, vacío o no texto", () => {
    expect(claveOrganismo("")).toBeNull();
    expect(claveOrganismo("otra")).toBeNull();
    expect(claveOrganismo(undefined)).toBeNull();
    expect(claveOrganismo(5)).toBeNull();
    // `in` sobre un objeto no debe dejar pasar propiedades heredadas.
    expect(claveOrganismo("constructor")).toBeNull();
  });
});

describe("organismoDeLaEmpresa", () => {
  it("manda el de la empresa, aunque la ficha diga otro", () => {
    expect(organismoDeLaEmpresa("ist", "achs")).toEqual({ clave: "ist", origen: "empresa" });
  });
  it("sin dato de empresa usa la ficha, marcada como tal", () => {
    expect(organismoDeLaEmpresa(undefined, "achs")).toEqual({ clave: "achs", origen: "ficha" });
    expect(organismoDeLaEmpresa("", "museg")).toEqual({ clave: "museg", origen: "ficha" });
  });
  it("sin ningún dato devuelve null: no se adivina", () => {
    expect(organismoDeLaEmpresa(undefined, undefined)).toBeNull();
    expect(organismoDeLaEmpresa("xx", "yy")).toBeNull();
  });
});
