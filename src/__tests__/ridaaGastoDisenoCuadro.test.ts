/**
 * RIDAA — gasto de diseño (Art. 52 b.d), presión mínima sin fuente (Art. 52 d.a)
 * y cuadro por tramos (Art. 52 b.e). Casos manuales trazables al reglamento.
 */
import { describe, expect, it } from "vitest";
import {
  FACTOR_SUPERFICIE_ANEXO_10B,
  cuadroTramosAgua,
  presionMinArtefactoMca,
  presionMinNormativaArtefactoMca,
  presionMaxNormativaArtefactoMca,
  qmpRIDAA,
  verificarProyectoRIDAA,
  type TramoAguaCuadro,
} from "@/lib/sanitario/ridaa";
import { SanitaryEngine } from "@/lib/engines/sanitary";

describe("Gasto de diseño vs QMP (Art. 52 b.b / b.d)", () => {
  it("casa tipo clase 1: QI = 10+8+10+12+15 = 55 → QMP 27,52 = gasto de diseño, sin pendientes", () => {
    const q = qmpRIDAA([10, 8, 10, 12, 15]);
    expect(q.qi).toBe(55);
    // 1,7391 · 55^0,6891 = 27,5175 (a mano)
    expect(q.qmpFormula).toBeCloseTo(27.5175, 3);
    expect(q.gastoDiseno).toBeCloseTo(27.5175, 3);
    expect(q.qmp).toBe(q.gastoDiseno);
    expect(q.baseDiseno).toBe("FORMULA");
    expect(q.difiereDelQMP).toBe(false);
    expect(q.pendientes).toEqual([]);
  });

  it("2 artefactos: gasto de diseño = gasto instalado ≠ QMP → pendiente de aceptación del prestador", () => {
    const q = qmpRIDAA([10, 8]);
    expect(q.gastoDiseno).toBe(18);
    expect(q.qmpFormula).toBeCloseTo(1.7391 * Math.pow(18, 0.6891), 6); // 12,7…
    expect(q.qmpFormula).toBeLessThan(18);
    expect(q.baseDiseno).toBe("GASTO_INSTALADO");
    expect(q.difiereDelQMP).toBe(true);
    expect(q.pendientes.join(" ")).toMatch(/aceptaci[óo]n expresa del prestador/i);
    expect(q.pendientes.join(" ")).toMatch(/Art\. 52 b\.d/);
  });

  it("3 artefactos de 5 L/min: la fórmula (11,24) queda bajo el instalado (15)", () => {
    const q = qmpRIDAA([5, 5, 5]);
    expect(q.qmpFormula).toBeCloseTo(1.7391 * Math.pow(15, 0.6891), 6);
    expect(q.qmpFormula).toBeLessThan(q.qi);
    expect(q.gastoDiseno).toBeLessThanOrEqual(q.qi);
  });

  it("3 artefactos muy chicos: la fórmula supera el instalado → tope en el gasto instalado (máximo de b.d)", () => {
    // QI = 3; fórmula = 1,7391·3^0,6891 ≈ 3,71 > 3
    const q = qmpRIDAA([1, 1, 1]);
    expect(q.qmpFormula).toBeGreaterThan(q.qi);
    expect(q.gastoDiseno).toBe(q.qi);
    expect(q.baseDiseno).toBe("GASTO_INSTALADO");
  });

  it("3 artefactos: el piso de los dos mayores se rotula como tal, no como QMP", () => {
    // QI = 20+3+3 = 26; fórmula = 1,7391·26^0,6891 = 16,3; piso = 23 → gasto de diseño 23
    const q = qmpRIDAA([20, 3, 3]);
    expect(q.qmpFormula).toBeCloseTo(1.7391 * Math.pow(26, 0.6891), 6);
    expect(q.gastoDiseno).toBe(23);
    expect(q.baseDiseno).toBe("PISO_DOS_MAYORES");
    expect(q.difiereDelQMP).toBe(true);
  });

  it("sin artefactos: todo en cero y sin pendientes", () => {
    const q = qmpRIDAA([]);
    expect(q).toMatchObject({ qi: 0, qmp: 0, qmpFormula: 0, gastoDiseno: 0, difiereDelQMP: false, pendientes: [] });
  });

  it("el verificador muestra QMP y gasto de diseño por separado y avisa la aceptación del prestador", () => {
    const r = verificarProyectoRIDAA({
      artefactos: [
        { id: "inodoro", cantidad: 1 },
        { id: "lavatorio", cantidad: 1 },
      ],
      clase: 1,
      abastecimiento: "MATRIZ",
      pisos: 1,
    } as never);
    const qmp = r.find((c) => c.id === "qmp");
    expect(qmp?.detalle).toMatch(/QMP \(fórmula\)/);
    expect(qmp?.detalle).toMatch(/gasto de diseño/);
    const acept = r.find((c) => c.id === "gasto_diseno_aceptacion");
    expect(acept?.estado).toBe("ADVERTENCIA");
  });
});

describe("Presión en el artefacto: Art. 52 d.a + NCh 2485.Of2000 §5.6", () => {
  it("medios mecánicos: 7 m.c.a. sí está en el reglamento", () => {
    expect(presionMinNormativaArtefactoMca("MECANICO")).toBe(7);
  });

  it("desde la matriz: 4 m.c.a. (NCh 2485 §5.6.1; el RIDAA deja la cifra en blanco y remite a ella)", () => {
    expect(presionMinNormativaArtefactoMca("MATRIZ")).toBe(4);
    expect(presionMinArtefactoMca("MATRIZ")).toBe(4);
  });

  it("máximo: 50 m.c.a. solo con elevación mecánica (§5.6.2); desde la matriz la norma no fija cifra", () => {
    expect(presionMaxNormativaArtefactoMca("MECANICO")).toBe(50);
    expect(presionMaxNormativaArtefactoMca("MATRIZ")).toBeNull();
  });

  it("el verificador informa los límites de presión citando la NCh 2485", () => {
    const r = verificarProyectoRIDAA({
      artefactos: [{ id: "inodoro", cantidad: 1 }],
      clase: 1,
      abastecimiento: "MATRIZ",
      pisos: 1,
    } as never);
    const p = r.find((c) => c.id === "p_art");
    expect(p?.estado).toBe("INFO");
    expect(p?.detalle).toMatch(/Mínimo 4 m\.c\.a\./);
    expect(p?.referencia).toMatch(/NCh 2485 §5\.6\.1/);
  });

  it("motor: presión bajo 4 m.c.a. desde la matriz invalida la red (NCh 2485 §5.6.1)", () => {
    const r = SanitaryEngine.auditNetwork(
      "AGUA_FRIA",
      [
        { id: "t1", artefactoId: "lavamanos", cantidad: 1, longitudCm: 500, material: "Cobre L", diametroNominalMm: 13 } as never,
      ],
      { presionRedMca: 3, abastecimiento: "MATRIZ" },
    );
    const seg = r.segmentsAudit[0];
    expect(seg.isValid).toBe(false);
    expect(seg.warnings.join(" ")).toMatch(/Mínimo exigido 4 m\.c\.a\. \(NCh 2485 §5\.6\.1\)/);
  });

  it("motor: con elevación mecánica, sobre 50 m.c.a. invalida (NCh 2485 §5.6.2); desde la matriz no", () => {
    const seg = [
      { id: "t1", artefactoId: "lavamanos", cantidad: 1, longitudCm: 500, material: "Cobre L", diametroNominalMm: 13 } as never,
    ];
    const mec = SanitaryEngine.auditNetwork("AGUA_FRIA", seg, { presionRedMca: 60, abastecimiento: "MECANICO" });
    expect(mec.segmentsAudit[0].isValid).toBe(false);
    expect(mec.segmentsAudit[0].warnings.join(" ")).toMatch(/NCh 2485 §5\.6\.2/);
    const mat = SanitaryEngine.auditNetwork("AGUA_FRIA", seg, { presionRedMca: 60, abastecimiento: "MATRIZ" });
    expect(mat.segmentsAudit[0].warnings.join(" ")).not.toMatch(/Presión excesiva/);
  });

  it("motor: con medios mecánicos, bajo 7 m.c.a. sí invalida", () => {
    const r = SanitaryEngine.auditNetwork(
      "AGUA_FRIA",
      [
        { id: "t1", artefactoId: "lavamanos", cantidad: 1, longitudCm: 500, material: "Cobre L", diametroNominalMm: 13 } as never,
      ],
      { presionRedMca: 5, abastecimiento: "MECANICO" },
    );
    expect(r.segmentsAudit[0].isValid).toBe(false);
    expect(r.segmentsAudit[0].warnings.join(" ")).toMatch(/Mínimo exigido 7 m\.c\.a\./);
  });
});

describe("Anexo 10-B: el factor 1,30 de Zona II es correcto", () => {
  it("valores del anexo oficial", () => {
    expect(FACTOR_SUPERFICIE_ANEXO_10B.techos_pavimento).toEqual({ I: 0.9, II: 1.3 });
    expect(FACTOR_SUPERFICIE_ANEXO_10B.terreno_natural).toEqual({ I: 0.3, II: 0.45 });
    expect(FACTOR_SUPERFICIE_ANEXO_10B.jardines_arboledas).toEqual({ I: 0.2, II: 0.3 });
  });

  it("ejemplo impreso en el anexo: 1.000 m² de jardín + 200 m² de techo → 380 m² (I) y 560 m² (II)", () => {
    const f = FACTOR_SUPERFICIE_ANEXO_10B;
    const eq = (z: "I" | "II") => 1000 * f.jardines_arboledas[z] + 200 * f.techos_pavimento[z];
    expect(eq("I")).toBeCloseTo(380, 9);
    expect(eq("II")).toBeCloseTo(560, 9);
  });
});

describe("Cuadro por tramos (Art. 52 b.e)", () => {
  // Hazen-Williams a mano: j = 10,67·Q^1,852 / (C^1,852·D^4,87), Q m³/s, D m.
  // Cobre (C=140), Q=27,5175 L/min, D=18,4 mm → j = 0,209359 m/m; V = 1,7248 m/s.
  const base: TramoAguaCuadro = {
    id: "T1",
    desde: "A",
    hasta: "B",
    longitudRealM: 10,
    longitudEquivalenteM: 2,
    gastoInstaladoLmin: 55,
    gastoDisenoLmin: 27.5175,
    diametroInteriorMm: 18.4,
    material: "Cobre L",
    esInterior: true,
    cotaTerrenoHastaM: 0,
    alturaArtefactoM: 0,
  };

  it("un tramo: pérdida 0,209359·12 = 2,5123 m.c.a., presión 20 − 2,5123 = 17,4877 y cumple 2,0 m/s", () => {
    const c = cuadroTramosAgua({
      origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 20 },
      tramos: [base],
      abastecimiento: "MECANICO",
    });
    expect(c.errores).toEqual([]);
    const f = c.filas[0];
    expect(f.longitudTotalM).toBe(12);
    expect(f.perdidaUnitaria).toBeCloseTo(0.209359, 5);
    expect(f.perdidaTramoMca).toBeCloseTo(2.512311, 4);
    expect(f.velocidadMs).toBeCloseTo(1.724774, 4);
    expect(f.estadoVelocidad).toBe("CUMPLE");
    expect(f.presionMca).toBeCloseTo(17.487689, 4);
    expect(c.resumen.estadoPresion).toBe("CUMPLE"); // ≥ 7 m.c.a. con medios mecánicos
    expect(c.resumen.estadoGeneral).toBe("CUMPLE");
  });

  it("desde la matriz decide con 4 m.c.a. (NCh 2485 §5.6.1) y deja pendiente el máximo", () => {
    const c = cuadroTramosAgua({
      origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 20 },
      tramos: [base],
      abastecimiento: "MATRIZ",
    });
    expect(c.resumen.presionMinNormativaMca).toBe(4);
    expect(c.resumen.estadoPresion).toBe("CUMPLE");
    expect(c.resumen.estadoGeneral).toBe("CUMPLE");
    expect(c.resumen.pendientes.join(" ")).toMatch(/NCh 2485 no fija cifra/);
    const baja = cuadroTramosAgua({
      origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 3 },
      tramos: [base],
      abastecimiento: "MATRIZ",
    });
    expect(baja.resumen.estadoPresion).toBe("NO_CUMPLE");
  });

  it("con elevación mecánica, sobre 50 m.c.a. en el artefacto no cumple (NCh 2485 §5.6.2)", () => {
    const c = cuadroTramosAgua({
      origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 60 },
      tramos: [base],
      abastecimiento: "MECANICO",
    });
    expect(c.resumen.estadoPresion).toBe("NO_CUMPLE");
    expect(c.resumen.pendientes.join(" ")).toMatch(/§5\.6\.2/);
  });

  it("velocidad sobre 2,0 m/s en red interior no cumple (Art. 52 d.a); en exterior el límite es 2,5", () => {
    // Q=20 L/min en D=14,4 mm (PVC C=150): V = 2,0467 m/s
    const t: TramoAguaCuadro = { ...base, gastoDisenoLmin: 20, diametroInteriorMm: 14.4, material: "PVC", longitudRealM: 5, longitudEquivalenteM: 0 };
    const interior = cuadroTramosAgua({ origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 20 }, tramos: [t], abastecimiento: "MECANICO" });
    expect(interior.filas[0].velocidadMs).toBeCloseTo(2.046746, 4);
    expect(interior.filas[0].estadoVelocidad).toBe("NO_CUMPLE");
    expect(interior.resumen.estadoGeneral).toBe("NO_CUMPLE");
    const exterior = cuadroTramosAgua({ origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 20 }, tramos: [{ ...t, esInterior: false }], abastecimiento: "MECANICO" });
    expect(exterior.filas[0].estadoVelocidad).toBe("CUMPLE");
  });

  it("la pérdida se acumula por recorrido: las ramas paralelas no se suman entre sí", () => {
    const rama = (id: string, hasta: string, L: number): TramoAguaCuadro => ({
      ...base, id, desde: "B", hasta, longitudRealM: L, longitudEquivalenteM: 0, gastoDisenoLmin: 10, diametroInteriorMm: 18.4,
    });
    const tronco: TramoAguaCuadro = { ...base, id: "T0", desde: "A", hasta: "B", longitudRealM: 10, longitudEquivalenteM: 0 };
    const c = cuadroTramosAgua({
      origen: { nodo: "A", cotaTerrenoM: 0, presionMca: 25 },
      tramos: [tronco, rama("R1", "C", 4), rama("R2", "D", 9)],
      abastecimiento: "MECANICO",
    });
    const [t0, r1, r2] = c.filas;
    expect(r1.perdidaAcumuladaMca).toBeCloseTo(t0.perdidaTramoMca + r1.perdidaTramoMca, 9);
    expect(r2.perdidaAcumuladaMca).toBeCloseTo(t0.perdidaTramoMca + r2.perdidaTramoMca, 9);
    expect(r2.perdidaAcumuladaMca).toBeLessThan(t0.perdidaTramoMca + r1.perdidaTramoMca + r2.perdidaTramoMca);
    expect(c.resumen.recorridoCritico).toEqual(["T0", "R2"]); // la rama más larga es la desfavorable
    expect(c.resumen.nodoCritico).toBe("D");
  });

  it("la cota de terreno y la altura del artefacto restan presión (cota piezométrica − cota − altura)", () => {
    const c = cuadroTramosAgua({
      origen: { nodo: "A", cotaTerrenoM: 100, presionMca: 20 },
      tramos: [{ ...base, longitudRealM: 0, longitudEquivalenteM: 0, cotaTerrenoHastaM: 103, alturaArtefactoM: 1 }],
      abastecimiento: "MECANICO",
    });
    // piezométrica 120; artefacto a 104 → 16 m.c.a.
    expect(c.filas[0].cotaPiezometricaM).toBeCloseTo(120, 9);
    expect(c.filas[0].presionMca).toBeCloseTo(16, 9);
  });

  it("rechaza mallas, ciclos, tramos desconectados y datos inválidos sin calcular", () => {
    const o = { nodo: "A", cotaTerrenoM: 0, presionMca: 20 };
    const malla = cuadroTramosAgua({
      origen: o,
      tramos: [base, { ...base, id: "T2", desde: "A", hasta: "B" }],
      abastecimiento: "MECANICO",
    });
    expect(malla.errores.join(" ")).toMatch(/malla/);
    expect(malla.filas).toEqual([]);

    const desconectado = cuadroTramosAgua({
      origen: o,
      tramos: [base, { ...base, id: "T9", desde: "X", hasta: "Y" }],
      abastecimiento: "MECANICO",
    });
    expect(desconectado.errores.join(" ")).toMatch(/desconectados/);

    const invalido = cuadroTramosAgua({ origen: o, tramos: [{ ...base, diametroInteriorMm: 0 }], abastecimiento: "MECANICO" });
    expect(invalido.errores.join(" ")).toMatch(/inválidos/);

    expect(cuadroTramosAgua({ origen: o, tramos: [], abastecimiento: "MECANICO" }).errores).toContain("No hay tramos.");
  });
});
