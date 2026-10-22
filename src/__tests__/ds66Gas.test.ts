import { describe, it, expect } from "vitest";
import {
  clasePresion,
  verificarMaterialPorPresion,
  verificarReguladorSalida,
  verificarVelocidadAltaPresion,
  volumenTuberiaM3,
  planPruebaHermeticidad,
  resultadoHermeticidad,
  cantidadCilindrosGLP,
  superficiePatioGLPMinM2,
  verificarRecintoInteriorGLP,
  volumenBrutoRecintoM3,
  verificarPatioVentilacion,
  recintoAdmiteArtefacto,
  nivelMinimoPermitido,
} from "@/lib/gas/ds66";
import { calculateQMS } from "@/lib/domain/gas/validators";

describe("DS 66 — presión y materiales", () => {
  it("clasifica BPS/MPS/APS", () => {
    expect(clasePresion(2.7)).toBe("BPS");
    expect(clasePresion(5)).toBe("MPS");
    expect(clasePresion(600)).toBe("MPS");
    expect(clasePresion(601)).toBe("APS");
  });
  it("cobre L no admitido sobre 140 kPa", () => {
    expect(verificarMaterialPorPresion({ material: "COBRE_L", presionInicialKPa: 140 }).ok).toBe(true);
    expect(verificarMaterialPorPresion({ material: "COBRE_L", presionInicialKPa: 200 }).ok).toBe(false);
    expect(verificarMaterialPorPresion({ material: "COBRE_K", presionInicialKPa: 200 }).ok).toBe(true);
  });
  it("prohíbe cobre con H2S > 7 y polietileno en interior", () => {
    expect(verificarMaterialPorPresion({ material: "COBRE_K", presionInicialKPa: 10, h2sMgM3S: 8 }).ok).toBe(false);
    expect(verificarMaterialPorPresion({ material: "POLIETILENO", presionInicialKPa: 10, interiorEdificio: true }).ok).toBe(false);
    expect(verificarMaterialPorPresion({ material: "POLIETILENO", presionInicialKPa: 10, enterrada: true }).ok).toBe(true);
  });
  it("regulador y velocidad", () => {
    expect(verificarReguladorSalida("SEGUNDA_O_UNICA", 5).ok).toBe(true);
    expect(verificarReguladorSalida("SEGUNDA_O_UNICA", 5.1).ok).toBe(false);
    expect(verificarReguladorSalida("PRIMERA", 100).ok).toBe(true);
    expect(verificarVelocidadAltaPresion(150, 5, 40).ok).toBe(false);
    expect(verificarVelocidadAltaPresion(150, 5, 39).ok).toBe(true);
    expect(verificarVelocidadAltaPresion(3, 5, 80).ok).toBe(true);
  });
});

describe("DS 66 — hermeticidad 78.3.5", () => {
  it("volumen de tubería Ø20 mm × 100 m", () => {
    expect(volumenTuberiaM3(20, 100)).toBeCloseTo(0.031416, 5);
  });
  it("presión 3× y duración acotada 15–60 min", () => {
    const chico = planPruebaHermeticidad({ volumenM3: 0.01, presionServicioKPa: 2.7 });
    expect(chico.presionPruebaKPa).toBeCloseTo(8.1, 6);
    expect(chico.duracionMin).toBe(15);
    expect(chico.estabilizacionMin).toBe(15);
    const medio = planPruebaHermeticidad({ volumenM3: 0.2, presionServicioKPa: 2.7 });
    expect(medio.duracionMin).toBeCloseTo(42.8, 6);
    expect(planPruebaHermeticidad({ volumenM3: 5, presionServicioKPa: 2.7 }).duracionMin).toBe(60);
  });
  it("resultado según resolución del manómetro", () => {
    expect(resultadoHermeticidad(0, 0.1).ok).toBe(true);
    expect(resultadoHermeticidad(0.3, 0.1).ok).toBe(false);
  });
});

describe("DS 66 — cilindros GLP (Art. 62-64)", () => {
  it("duplica por reposición y respeta mínimo 2", () => {
    const r = cantidadCilindrosGLP({ potenciaTotalKw: 10, razonVaporizacionKwH: 12 });
    expect(r.cilindrosEnServicio).toBe(1);
    expect(r.cilindrosTotales).toBe(2);
  });
  it("adopta el mayor entre vaporización y consumo", () => {
    const r = cantidadCilindrosGLP({ potenciaTotalKw: 30, razonVaporizacionKwH: 10, cilindrosPorConsumo: 4 });
    expect(r.porVaporizacion).toBe(3);
    expect(r.cilindrosEnServicio).toBe(4);
    expect(r.cilindrosTotales).toBe(8);
    expect(r.errores).toHaveLength(0);
  });
  it("error si excede 12 cilindros y tipo 15 > 2 simultáneos", () => {
    expect(cantidadCilindrosGLP({ potenciaTotalKw: 70, razonVaporizacionKwH: 10 }).errores.length).toBe(1);
    expect(cantidadCilindrosGLP({ potenciaTotalKw: 30, razonVaporizacionKwH: 10, tipo: "15" }).errores.length).toBe(1);
  });
  it("patio 6 m² + 4 m² por par adicional", () => {
    expect(superficiePatioGLPMinM2(2)).toBe(6);
    expect(superficiePatioGLPMinM2(4)).toBe(10);
    expect(superficiePatioGLPMinM2(12)).toBe(26);
  });
  it("recinto interior", () => {
    expect(verificarRecintoInteriorGLP({ cilindros: 2, volumenM3: 1200, superficieM2: 160, areaVentilacionM2: 11 }).ok).toBe(true);
    expect(verificarRecintoInteriorGLP({ cilindros: 4, volumenM3: 900, superficieM2: 100, areaVentilacionM2: 1 }).errores.length).toBe(4);
  });
});

describe("DS 66 — recintos (Art. 70)", () => {
  it("altura de cálculo tope 2,4 m", () => {
    expect(volumenBrutoRecintoM3(4, 3, 3)).toBeCloseTo(28.8, 6);
    expect(volumenBrutoRecintoM3(4, 3, 2.2)).toBeCloseTo(26.4, 6);
  });
  it("patio de ventilación", () => {
    expect(verificarPatioVentilacion({ superficieM2: 3, ladoMinimoM: 1 }).ok).toBe(true);
    expect(verificarPatioVentilacion({ superficieM2: 3, ladoMinimoM: 0.8 }).ok).toBe(false);
    expect(verificarPatioVentilacion({ superficieM2: 2, ladoMinimoM: 1, aberturaCm2: 250 }).ok).toBe(false);
  });
  it("tipo A/B prohibidos en dormitorio y baño", () => {
    expect(recintoAdmiteArtefacto("DORMITORIO", "A")).toBe(false);
    expect(recintoAdmiteArtefacto("BANO", "B")).toBe(false);
    expect(recintoAdmiteArtefacto("BANO", "C")).toBe(true);
    expect(recintoAdmiteArtefacto("COCINA", "A")).toBe(true);
  });
  it("nivel mínimo por gas", () => {
    expect(nivelMinimoPermitido("GLP")).toBe("SOBRE_NIVEL_DE_TERRENO");
    expect(nivelMinimoPermitido("GN")).toBe("PRIMER_SUBTERRANEO_O_ZOCALO");
  });
});

describe("calculateQMS — simultaneidad 1,0 por defecto", () => {
  const arts = [
    { id: "a", nombre: "Cocina", potenciaKw: 10 },
    { id: "b", nombre: "Calefón", potenciaKw: 20 },
    { id: "c", nombre: "Estufa", potenciaKw: 5 },
  ];
  it("suma todos los caudales", () => {
    const r = calculateQMS(arts, "GN");
    const suma = r.artefactosOrdenados.reduce((s, a) => s + (a.caudalM3h ?? 0), 0);
    expect(r.caudalSimultaneoM3h).toBeCloseTo(suma, 3);
  });
  it("factor explícito < 1 reduce", () => {
    const base = calculateQMS(arts, "GN").caudalSimultaneoM3h;
    expect(calculateQMS(arts, "GN", 0.5).caudalSimultaneoM3h).toBeCloseTo(base / 2, 3);
  });
});
