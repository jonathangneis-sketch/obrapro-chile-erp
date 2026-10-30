import { describe, expect, it } from "vitest";
import type { EntradaUnilineal } from "@/lib/electrico/unilineal";
import { unilinealADxf } from "@/lib/electrico/unilinealDxf";
import { normalizarProteccion } from "@/lib/electrico/protecciones";

const P = normalizarProteccion(undefined, false);

const base: EntradaUnilineal = {
  tablero: "T.D.A.",
  fases: 1,
  generalAmperes: 25,
  alimentadorSeccionMm2: 4,
  alimentadorLargoM: 8,
  proteccionGeneral: P,
  esquemaTierra: "TN-S",
  resistenciaTierraOhm: 12.2,
  diferenciales: [{ id: "d1", amperes: 40, sensibilidadMa: 30, circuitos: ["c1", "c2"] }],
  circuitos: [
    { id: "c1", nombre: "Alumbrado", polos: 1, amperes: 10, seccionMm2: 1.5, peMm2: 1.5, ductoMm: 16, largoM: 18, potenciaW: 800, proteccion: P },
    { id: "c2", nombre: "Enchufes", polos: 1, amperes: 16, seccionMm2: 2.5, peMm2: 2.5, ductoMm: 16, largoM: 16, potenciaW: 1750, proteccion: P },
  ],
};

const cuenta = (s: string, ent: string) => s.split(`\n0\n${ent}\n`).length - 1;

describe("unilineal DXF (RIC 18 6.3.15)", () => {
  it("estructura DXF R12: secciones, EOF y cantidad de entidades para 2 circuitos", () => {
    const { dxf } = unilinealADxf(base);
    expect(dxf.startsWith("0\nSECTION\n2\nHEADER")).toBe(true);
    expect(dxf.endsWith("0\nENDSEC\n0\nEOF\n")).toBe(true);
    // Por circuito: 2 círculos (disyuntor y n°) + 1 de tierra + 1 del IG => 2*2+2 = 6
    expect(cuenta(dxf, "CIRCLE")).toBe(6);
    // Por circuito 9 líneas (bajada, 4 del diferencial, bajada, 2 del disyuntor, bajada); fijas: título 1 + alimentador 1 + IG 3 + caja 4 + barra 1 + tierra 5 = 15; cajetín 7 (4 horizontales + 3 verticales)
    expect(cuenta(dxf, "LINE")).toBe(2 * 9 + 15 + 7);
  });

  it("rotula con los valores recibidos: IG 2x25A, alimentador 4 mm2, 1x16A, 2.5 mm2 D16", () => {
    const { dxf } = unilinealADxf(base);
    expect(dxf).toContain("\n1\n2x25A\n");
    expect(dxf).toContain("Cu 4 mm2 F+N");
    expect(dxf).toContain("\n1\n1x16A\n");
    expect(dxf).toContain("2.5 mm2 D16");
    expect(dxf).toContain("DIF 40A/30mA");
    expect(dxf).toContain("Rpt=12.2 Ohm - TN-S");
  });

  it("es ASCII puro y determinista", () => {
    const e = { ...base, circuitos: [{ ...base.circuitos[0], nombre: "Iluminación ñandú" }] };
    const a = unilinealADxf(e).dxf;
    expect(/^[\x09\x0a\x20-\x7e]*$/.test(a)).toBe(true);
    expect(a).toContain("Iluminacion nand");
    expect(unilinealADxf(e).dxf).toBe(a);
  });

  it("trifásico rotula 3x y 3F+N", () => {
    const { dxf } = unilinealADxf({ ...base, fases: 3 });
    expect(dxf).toContain("\n1\n3x25A\n");
    expect(dxf).toContain("3F+N");
  });

  it("no inventa datos: sin declarar queda «por declarar/por medir» y en pendientes", () => {
    const { dxf, pendientes } = unilinealADxf({
      ...base,
      generalAmperes: null,
      alimentadorSeccionMm2: undefined,
      esquemaTierra: undefined,
      resistenciaTierraOhm: undefined,
      diferenciales: [],
    });
    expect(dxf).toContain("IG por declarar");
    expect(dxf).toContain("Cu por declarar");
    expect(dxf).toContain("Rpt=por medir - esquema por declarar");
    expect(dxf).toContain("DIF por declarar");
    expect(pendientes).toEqual(
      expect.arrayContaining(["interruptor general", "sección del alimentador", "esquema de tierra", "resistencia de puesta a tierra", "diferencial del circuito 1"]),
    );
  });

  it("sin circuitos igual produce un DXF válido (no revienta)", () => {
    const { dxf } = unilinealADxf({ ...base, circuitos: [], diferenciales: [] });
    expect(dxf.endsWith("0\nEOF\n")).toBe(true);
  });
});
