import { describe, it, expect } from "vitest";
import { SewerEngine, type CamaraSewer } from "@/lib/engines/sewer";
import { PEND_MAX, distanciaMaxCamarasM } from "@/lib/sanitario/ridaa";

/**
 * Cadena de cámaras de inspección (SewerEngine.auditChamberChain).
 * Reglas del motor: salto de 2 cm dentro de cada cámara (CRS = CRE − 0,02),
 * caída del tramo = L·i/100 hasta la cámara siguiente, altura = cota tapa − CRS.
 */

const cam = (p: Partial<CamaraSewer> & Pick<CamaraSewer, "id">): CamaraSewer => ({
  nombre: p.id,
  longitudM: 10,
  pendientePercent: 3,
  cotaTerreno: 100,
  diametroMm: 110,
  ...p,
});

const cadena: CamaraSewer[] = [
  cam({ id: "CI-1", longitudM: 12, pendientePercent: 3, cotaTerreno: 100 }),
  cam({ id: "CI-2", longitudM: 8, pendientePercent: 4, cotaTerreno: 99.8 }),
  cam({ id: "CI-3", longitudM: 6, pendientePercent: 3, cotaTerreno: 99.5 }),
];

describe("SewerEngine.auditChamberChain — aguas abajo", () => {
  it("lista vacía devuelve lista vacía", () => {
    expect(SewerEngine.auditChamberChain([])).toEqual([]);
  });

  it("aplica salto de 2 cm y la caída de cada tramo (cálculo manual)", () => {
    const r = SewerEngine.auditChamberChain(cadena, 99.0);
    // CI-1: CRE 99,000 → CRS 98,980; caída 12·3% = 0,36
    expect(r[0].cotaRadierEntrada).toBeCloseTo(99.0, 3);
    expect(r[0].cotaRadierSalida).toBeCloseTo(98.98, 3);
    // CI-2: CRE 98,620 → CRS 98,600; caída 8·4% = 0,32
    expect(r[1].cotaRadierEntrada).toBeCloseTo(98.62, 3);
    expect(r[1].cotaRadierSalida).toBeCloseTo(98.6, 3);
    // CI-3: CRE 98,280 → CRS 98,260
    expect(r[2].cotaRadierEntrada).toBeCloseTo(98.28, 3);
    expect(r[2].cotaRadierSalida).toBeCloseTo(98.26, 3);
  });

  it("altura de cámara = cota de tapa − radier de salida (en mm)", () => {
    const r = SewerEngine.auditChamberChain(cadena, 99.0);
    expect(r[0].alturaMm).toBe(1020); // 100 − 98,98
    expect(r[2].alturaMm).toBe(1240); // 99,5 − 98,26
  });

  it("las cotas de radier nunca suben aguas abajo (invariante)", () => {
    const r = SewerEngine.auditChamberChain(cadena, 99.0);
    for (let i = 1; i < r.length; i++) {
      expect(r[i].cotaRadierEntrada).toBeLessThan(r[i - 1].cotaRadierSalida);
    }
  });

  it("altura bajo 0,60 m queda como observación", () => {
    const [r] = SewerEngine.auditChamberChain([cam({ id: "CI-1", cotaTerreno: 99.5 })], 99.0);
    expect(r.alturaMm).toBe(520);
    expect(r.isValid).toBe(false);
    expect(r.warnings.join(" ")).toMatch(/ALTURA_MINIMA/);
  });

  it("pendiente entre 1 % y 3 % pide justificación pero no invalida", () => {
    const [r] = SewerEngine.auditChamberChain([cam({ id: "CI-1", pendientePercent: 2 })], 99.0);
    expect(r.warnings.some((w) => w.startsWith("JUSTIFICAR_PENDIENTE"))).toBe(true);
    expect(r.isValid).toBe(true);
  });

  it("pendiente bajo 1 % o sobre el máximo invalida el tramo", () => {
    const [baja] = SewerEngine.auditChamberChain([cam({ id: "CI-1", pendientePercent: 0.5 })], 99.0);
    const [alta] = SewerEngine.auditChamberChain([cam({ id: "CI-1", pendientePercent: PEND_MAX + 1 })], 99.0);
    expect(baja.warnings.join(" ")).toMatch(/PENDIENTE_BAJA/);
    expect(alta.warnings.join(" ")).toMatch(/PENDIENTE_ALTA/);
    expect(baja.isValid).toBe(false);
    expect(alta.isValid).toBe(false);
  });

  it("distancia entre cámaras sobre el máximo del diámetro queda observada", () => {
    const largo = distanciaMaxCamarasM(110) + 1;
    const [r] = SewerEngine.auditChamberChain([cam({ id: "CI-1", longitudM: largo })], 99.0);
    expect(r.warnings.join(" ")).toMatch(/DISTANCIA_CAMARAS/);
  });

  it("colector de 75 mm con inodoro conectado es diámetro insuficiente", () => {
    const [r] = SewerEngine.auditChamberChain(
      [cam({ id: "CI-1", diametroMm: 75 })],
      99.0,
      "downstream",
      0,
      undefined,
      ["wc"],
    );
    expect(r.warnings.join(" ")).toMatch(/DIAMETRO_INSUFICIENTE/);
  });
});

describe("SewerEngine.auditChamberChain — aguas arriba", () => {
  it("reconstruye desde la descarga las mismas cotas del cálculo aguas abajo", () => {
    const abajo = SewerEngine.auditChamberChain(cadena, 99.0, "downstream");
    const arriba = SewerEngine.auditChamberChain(
      cadena,
      abajo[abajo.length - 1].cotaRadierSalida,
      "upstream",
    );
    arriba.forEach((r, i) => {
      expect(r.cotaRadierEntrada).toBeCloseTo(abajo[i].cotaRadierEntrada, 3);
      expect(r.cotaRadierSalida).toBeCloseTo(abajo[i].cotaRadierSalida, 3);
      expect(r.alturaMm).toBe(abajo[i].alturaMm);
    });
  });
});

describe("SewerEngine — utilidades", () => {
  it("la clase de alcantarillado no mayora la carga (RIDAA Anexo 5 ya la incluye)", () => {
    expect(SewerEngine.getSewerClassFactor("Clase 3")).toBe(1);
  });

  it("la convergencia toma la cota de entrada más baja", () => {
    expect(SewerEngine.algoritmoConvergencia([98.4, 98.1, 98.3])).toBe(98.1);
    expect(SewerEngine.algoritmoConvergencia([])).toBe(0);
  });
});
