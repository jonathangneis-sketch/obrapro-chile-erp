/**
 * Revisión eléctrica (Oleada 3, punto 0.B): caída de tensión acumulada,
 * excepción de tierra de servicio y criterios de memoria obligatoria.
 *
 * Caso manual trazable de la maqueta del dueño: vivienda 72 m², monofásica
 * 220 V, cuatro circuitos — alumbrado 800 W/18 m, enchufes 1750 W/16 m,
 * enchufes cocina 1500 W/10 m y bomba de agua 1500 W/14 m.
 *
 * Las caídas de cada circuito las calcula el motor del cuadro de cargas
 * (`ElectricalEngine.auditTablero`) con ΔV = 2·L·I·ρ/S, ρ = 0,021 Ω·mm²/m
 * (constante del motor, fuente por verificar) y fp 0,93 alumbrado / 0,90 resto.
 */

import { describe, expect, it } from "vitest";
import { ElectricalEngine, type RICCircuitInput } from "@/lib/engines/electric";
import {
  detalleCaidaTotal,
  LIMITE_CAIDA_TOTAL_PCT,
  LIMITE_CAIDA_TRAMO_PCT,
  verificarCaidaAcumulada,
} from "@/lib/electrico/pliegos/caidaTension";
import { evaluarTierraServicio } from "@/lib/electrico/pliegos/tierra";
import {
  criteriosMemoriaExplicativa,
  exigeMemoriaExplicativa,
  verificarProyectoRIC,
  type ProyectoRIC,
} from "@/lib/electrico/pliegos/verificador";
import { INICIAL } from "@/lib/electrico/estadoVerificacionRIC";
import {
  construirDatosRealesRIC,
  sembrarProyectoRIC,
} from "@/lib/electrico/semillaVerificacion";

const circuito = (
  id: string,
  type: RICCircuitInput["type"],
  powerWatts: number,
  lengthMeters: number,
): RICCircuitInput => ({
  id,
  name: id,
  type,
  powerWatts,
  lengthMeters,
  cantidadCentros: 1,
  location: "INTERIOR",
  phases: 1,
});

const MAQUETA = [
  circuito("Alumbrado", "ALUMBRADO", 800, 18),
  circuito("Enchufes", "ENCHUFES", 1750, 16),
  circuito("Enchufes cocina", "ENCHUFES", 1500, 10),
  circuito("Bomba de agua", "INDUSTRIAL", 1500, 14),
];

const auditMaqueta = () =>
  ElectricalEngine.auditTablero({
    id: "tda",
    name: "T.D.A.",
    phases: 1,
    circuits: MAQUETA,
  });

describe("Caso maqueta — vivienda 72 m², 4 circuitos", () => {
  const audit = auditMaqueta();
  const caida = (id: string) =>
    audit.circuitResults.find((r) => r.circuitId === id)!.voltageDropPercent;

  it("caídas por circuito coinciden con el cálculo a mano", () => {
    // Alumbrado: I = 800/(220·0,93) = 3,9101 A; ΔV = 2·18·3,9101·0,021/1,5 = 1,9707 V → 0,8958 %
    expect(caida("Alumbrado")).toBeCloseTo(0.8958, 3);
    // Enchufes: I = 1750/(220·0,9) = 8,8384 A; ΔV = 2·16·8,8384·0,021/2,5 = 2,3758 V → 1,0799 %
    expect(caida("Enchufes")).toBeCloseTo(1.0799, 3);
    // Cocina: I = 7,5758 A; ΔV = 2·10·7,5758·0,021/2,5 = 1,2727 V → 0,5785 %
    expect(caida("Enchufes cocina")).toBeCloseTo(0.5785, 3);
    // Bomba: ΔV = 2·14·7,5758·0,021/2,5 = 1,7818 V → 0,8099 %
    expect(caida("Bomba de agua")).toBeCloseTo(0.8099, 3);
    expect(audit.potenciaTotalWatts).toBe(5550);
  });

  it("acumulada con alimentador de 1,2 %: punto más desfavorable = enchufes, 2,28 % ≤ 5 %", () => {
    const r = verificarCaidaAcumulada({
      caidaAlimentadorPct: 1.2,
      circuitos: MAQUETA.map((c) => ({ id: c.id, caidaPct: caida(c.id) })),
    });
    expect(r.peor?.id).toBe("Enchufes");
    expect(r.peor?.totalPct).toBeCloseTo(2.2799, 3);
    expect(r.estadoTotal).toBe("cumple");
    expect(r.estadoTramos).toBe("cumple");
    expect(r.alimentador.estado).toBe("cumple");
  });

  it("sin caída del alimentador el total queda «verificar», no «cumple»", () => {
    const r = verificarCaidaAcumulada({
      circuitos: MAQUETA.map((c) => ({ id: c.id, caidaPct: caida(c.id) })),
    });
    expect(r.estadoTotal).toBe("verificar");
    expect(r.estadoTramos).toBe("cumple");
    expect(detalleCaidaTotal(r)).toContain("Falta la caída del alimentador");
  });

  it("memoria no obligatoria: 5,55 kW, vivienda, empalme BT (RIC N°18 6.2.1.1–6.2.1.4)", () => {
    const p: ProyectoRIC = {
      ...INICIAL,
      potenciaInstaladaKw: 5.55,
      superficieM2: 72,
    };
    const criterios = criteriosMemoriaExplicativa(p);
    expect(criterios.map((c) => c.numeral)).toEqual([
      "6.2.1.1",
      "6.2.1.2",
      "6.2.1.3",
      "6.2.1.4",
    ]);
    expect(criterios.every((c) => !c.aplica)).toBe(true);
    expect(exigeMemoriaExplicativa(p).exige).toBe(false);
  });

  it("verificación sembrada desde el cuadro lleva las caídas al hallazgo de 3 %", () => {
    const reales = construirDatosRealesRIC({
      plantillaId: "vivienda-nueva",
      superficieM2: 72,
      potenciaKw: 5.55,
      circuitos: MAQUETA.map((c) => ({
        id: c.id,
        nombre: c.id,
        tipo: c.type === "ALUMBRADO" ? "Iluminación" : "Enchufes Normales",
        completo: true,
        breakerAmperes: 10,
        sectionMm2: c.type === "ALUMBRADO" ? 1.5 : 2.5,
        diferencialLabel: "2x40A, 30mA",
        caidaPct: caida(c.id),
      })),
    });
    expect(reales.circuitos[1].caidaTensionPct).toBe(1.08);
    const hs = verificarProyectoRIC(sembrarProyectoRIC(INICIAL, reales));
    expect(hs.find((h) => h.id === "N10-5.1.5.2")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N03-5.1.3-total")?.estado).toBe(
      "verificar",
    );
    expect(hs.find((h) => h.id === "N06-6.1")?.estado).toBe("verificar");
    expect(hs.find((h) => h.id === "N10-5.2-circuitos")?.estado).toBe("cumple");
  });
});

describe("RIC N°03 5.1.3 — caída acumulada sobre 5 %", () => {
  it("cada tramo cumple 3 % pero la suma 2,9 + 2,5 = 5,4 % no cumple", () => {
    const r = verificarCaidaAcumulada({
      caidaAlimentadorPct: 2.9,
      circuitos: [
        { id: "C1", caidaPct: 1.0 },
        { id: "C2", caidaPct: 2.5 },
      ],
    });
    expect(r.alimentador.estado).toBe("cumple");
    expect(r.estadoTramos).toBe("cumple");
    expect(r.estadoTotal).toBe("incumple");
    expect(r.peor?.id).toBe("C2");
    expect(r.peor?.totalPct).toBeCloseTo(5.4, 6);
    expect(r.circuitos[0].estadoTotal).toBe("cumple");
  });

  it("en el verificador el hallazgo N03-5.1.3-total incumple", () => {
    const p: ProyectoRIC = {
      ...INICIAL,
      caidaAlimentadorPct: 2.9,
      circuitos: INICIAL.circuitos.map((c, i) => ({
        ...c,
        caidaTensionPct: i === 1 ? 2.5 : 1,
      })),
    };
    const h = verificarProyectoRIC(p).find((x) => x.id === "N03-5.1.3-total");
    expect(h?.estado).toBe("incumple");
    expect(h?.numeral).toBe("5.1.3");
    expect(h?.detalle).toContain("C2");
  });

  it("límites exactos 3 % y 5 % cumplen; un circuito solo sobre 5 % incumple sin alimentador", () => {
    expect(
      verificarCaidaAcumulada({
        caidaAlimentadorPct: 2,
        circuitos: [{ id: "C", caidaPct: LIMITE_CAIDA_TRAMO_PCT }],
      }).estadoTotal,
    ).toBe("cumple");
    expect(LIMITE_CAIDA_TOTAL_PCT).toBe(5);
    const solo = verificarCaidaAcumulada({
      circuitos: [{ id: "C", caidaPct: 5.2 }],
    });
    expect(solo.estadoTotal).toBe("incumple");
    expect(solo.estadoTramos).toBe("incumple");
  });

  it("datos inválidos o ausentes quedan «verificar»", () => {
    const r = verificarCaidaAcumulada({
      caidaAlimentadorPct: Number.NaN,
      circuitos: [
        { id: "A", caidaPct: -1 },
        { id: "B", caidaPct: null },
      ],
    });
    expect(r.alimentador.estado).toBe("verificar");
    expect(r.estadoTotal).toBe("verificar");
    expect(r.estadoTramos).toBe("verificar");
    expect(r.peor).toBeNull();
    expect(verificarCaidaAcumulada({ circuitos: [] }).estadoTotal).toBe(
      "verificar",
    );
  });

  it("monotonía: subir la caída del alimentador nunca mejora el estado total", () => {
    const orden = { cumple: 0, verificar: 1, incumple: 2 } as const;
    let previo = 0;
    for (let a = 0; a <= 4; a += 0.25) {
      const e = verificarCaidaAcumulada({
        caidaAlimentadorPct: a,
        circuitos: [{ id: "C", caidaPct: 2 }],
      }).estadoTotal;
      expect(orden[e]).toBeGreaterThanOrEqual(previo);
      previo = orden[e];
    }
  });
});

describe("RIC N°06 6.1 / 6.2.1 — excepción de tierra de servicio ≤ 10 kW", () => {
  const todas = {
    esquemaNeutralizacion: true,
    generalCorteOmnipolar: true,
    diferencialAlimentadores300mA: true,
    diferencialCircuitos30mA: true,
  };

  it("45 Ω, 5,55 kW y las cuatro condiciones de 6.2.1 → cumple con límite 80 Ω", () => {
    const r = evaluarTierraServicio({
      resistenciaOhm: 45,
      potenciaInstaladaKw: 5.55,
      condiciones: todas,
    });
    expect(r).toMatchObject({
      estado: "cumple",
      limiteOhm: 80,
      numeral: "6.2.1",
    });
  });

  it("sin esquema de neutralización (TT) la excepción no se acepta → incumple 20 Ω", () => {
    const r = evaluarTierraServicio({
      resistenciaOhm: 45,
      potenciaInstaladaKw: 5.55,
      condiciones: { ...todas, esquemaNeutralizacion: false },
    });
    expect(r).toMatchObject({
      estado: "incumple",
      limiteOhm: 20,
      numeral: "6.1",
    });
    expect(r.detalle).toContain("neutralización");
  });

  it("sin general omnipolar con neutro → incumple", () => {
    expect(
      evaluarTierraServicio({
        resistenciaOhm: 45,
        potenciaInstaladaKw: 5.55,
        condiciones: { ...todas, generalCorteOmnipolar: false },
      }).estado,
    ).toBe("incumple");
  });

  it("neutralización u omnipolar sin declarar → «verificar», nunca «cumple»", () => {
    const r = evaluarTierraServicio({
      resistenciaOhm: 45,
      potenciaInstaladaKw: 5.55,
      condiciones: { ...todas, esquemaNeutralizacion: undefined },
    });
    expect(r.estado).toBe("verificar");
    expect(r.pendientes).toContain("esquema de neutralización (TN)");
  });

  it("≤ 20 Ω cumple 6.1 sin condiciones; > 80 Ω incumple siempre; sin medición → verificar", () => {
    expect(
      evaluarTierraServicio({
        resistenciaOhm: 20,
        potenciaInstaladaKw: 30,
        condiciones: {},
      }),
    ).toMatchObject({ estado: "cumple", numeral: "6.1" });
    expect(
      evaluarTierraServicio({
        resistenciaOhm: 80.1,
        potenciaInstaladaKw: 5,
        condiciones: todas,
      }).estado,
    ).toBe("incumple");
    expect(
      evaluarTierraServicio({ potenciaInstaladaKw: 5, condiciones: todas })
        .estado,
    ).toBe("verificar");
  });

  it("sobre 10 kW la 6.2.1 no aplica: queda solo 6.2.2 (sobretensión)", () => {
    const sinDeclarar = evaluarTierraServicio({
      resistenciaOhm: 45,
      potenciaInstaladaKw: 12,
      condiciones: todas,
    });
    expect(sinDeclarar.estado).toBe("verificar");
    expect(sinDeclarar.numeral).toBe("6.2.2");
    const conSobretension = evaluarTierraServicio({
      resistenciaOhm: 45,
      potenciaInstaladaKw: 12,
      condiciones: { ...todas, proteccionSobretension: true },
    });
    expect(conSobretension).toMatchObject({
      estado: "cumple",
      numeral: "6.2.2",
    });
    expect(
      evaluarTierraServicio({
        resistenciaOhm: 45,
        potenciaInstaladaKw: 12,
        condiciones: { ...todas, proteccionSobretension: false },
      }).estado,
    ).toBe("incumple");
  });

  it("en el verificador: TT descarta la excepción aunque se marque neutralización", () => {
    const base: ProyectoRIC = {
      ...INICIAL,
      potenciaInstaladaKw: 5.55,
      resistenciaTierraServicioOhm: 45,
      tierraServicio: {
        esquemaNeutralizacion: true,
        generalCorteOmnipolar: true,
        diferencialAlimentadores300mA: true,
      },
    };
    expect(
      verificarProyectoRIC(base).find((h) => h.id === "N06-6.1")?.estado,
    ).toBe("cumple");
    const tt = { ...base, esquemaTierra: "TT" as const };
    expect(
      verificarProyectoRIC(tt).find((h) => h.id === "N06-6.1")?.estado,
    ).toBe("incumple");
    const sin300 = {
      ...base,
      tierraServicio: {
        ...base.tierraServicio,
        diferencialAlimentadores300mA: undefined,
      },
    };
    expect(
      verificarProyectoRIC(sin300).find((h) => h.id === "N06-6.1")?.estado,
    ).toBe("verificar");
  });
});

describe("RIC N°18 6.2.1 — memoria obligatoria por los cuatro criterios", () => {
  const base: ProyectoRIC = { ...INICIAL, potenciaInstaladaKw: 4 };
  it.each([
    ["6.2.1.1", { potenciaInstaladaKw: 10.01 }],
    ["6.2.1.2", { tipo: "EDIFICIO_VIVIENDAS" as const }],
    ["6.2.1.2", { conjuntoHabitacional: true }],
    ["6.2.1.3", { tipo: "LOCAL_REUNION" as const }],
    ["6.2.1.3", { tipo: "AMBIENTE_EXPLOSIVO" as const }],
    ["6.2.1.4", { empalmeMT: true }],
  ])("%s exige memoria aunque la potencia sea baja", (numeral, cambio) => {
    const p = { ...base, ...cambio };
    const m = exigeMemoriaExplicativa(p);
    expect(m.exige).toBe(true);
    expect(m.motivos.some((x) => x.startsWith(numeral))).toBe(true);
  });

  it("exactamente 10 kW no la exige por potencia (6.2.1.1 dice «superior a 10 kW»)", () => {
    expect(
      exigeMemoriaExplicativa({ ...base, potenciaInstaladaKw: 10 }).exige,
    ).toBe(false);
  });
});

describe("RIC N°10 5.2 — citas corregidas (sin el «.1» de la maqueta)", () => {
  it("mínimo de circuitos cita 5.2 b) y cocina/lavadero cita 5.2 d)", () => {
    const hs = verificarProyectoRIC({ ...INICIAL, superficieM2: 72 });
    expect(hs.find((h) => h.id === "N10-5.2-circuitos")?.numeral).toBe(
      "5.2 b)",
    );
    expect(hs.find((h) => h.id === "N10-5.2-circuitos")?.exigencia).toContain(
      "Mínimo 3 circuitos (vivienda ≥ 30 m²)",
    );
    expect(hs.find((h) => h.id === "N10-5.2-cocina")?.numeral).toBe("5.2 d)");
    expect(
      hs.every((h) => !h.numeral.includes("5.2.1.") || h.pliego !== "RIC N°10"),
    ).toBe(true);
    const chica = verificarProyectoRIC({ ...INICIAL, superficieM2: 29 });
    expect(
      chica.find((h) => h.id === "N10-5.2-circuitos")?.exigencia,
    ).toContain("Mínimo 2");
  });
});
