/**
 * Tests — electricUnified (Motor Unificado de la Planilla Eléctrica SEC, Fase 2)
 *
 * No revalida los límites normativos del motor (ya cubiertos por
 * electric.test.ts) — verifica que la orquestación traduce correctamente
 * TableroSEC/CircuitoSEC/AlimentadorSEC hacia y desde ElectricalEngine, y
 * que los campos que en Fase 1 quedaron en 0/null se llenan de verdad.
 */

import { describe, it, expect } from "vitest";
import {
  auditarTablero,
  auditarAlimentador,
  auditarPlanillaCompleta,
} from "../lib/domain/electric/electricUnified";
import {
  crearHeaderVacio,
  crearTierraVacia,
  type TableroSEC,
  type CircuitoSEC,
  type AlimentadorSEC,
  type PlanillaElectricaSEC,
} from "../lib/domain/electric/secPlanillaTypes";

function circuitoBase(over: Partial<CircuitoSEC> = {}): CircuitoSEC {
  return {
    _lid: "lid-1",
    id: "c1",
    nombre: "Alumbrado 1000W",
    tipoCircuito: "ALUMBRADO",
    potenciaWatts: 1000,
    cantidadCentros: 1,
    ubicacion: "INTERIOR",
    fases: 1,
    longitudTrayectoM: 10,
    seccionConductorMm2: 0,
    tipoConductor: "",
    disyuntorAmp: 0,
    canalizacionId: "",
    diametroDuctoNominal: "",
    ocupacionDuctoPct: 0,
    conductorTierraMm2: 0,
    caidaTensionPct: 0,
    caidaTensionCumple: false,
    auditResult: null,
    ...over,
  };
}

function tableroBase(over: Partial<TableroSEC> = {}): TableroSEC {
  return {
    id: "t1",
    nombre: "Tablero Principal",
    ubicacion: "Piso 1",
    tipoTablero: "general",
    fases: 1,
    tensionNominal: 220,
    ipRating: "IP44",
    circuitos: [],
    potenciaTotalWatts: 0,
    potenciaDemandadaWatts: 0,
    corrienteDisenoAmp: 0,
    disyuntorGeneralAmp: 0,
    canalizacionAlimentador: "",
    areaDuctoMm2: 0,
    diferenciales: [],
    auditResult: null,
    ...over,
  };
}

function alimentadorBase(over: Partial<AlimentadorSEC> = {}): AlimentadorSEC {
  return {
    id: "a1",
    nombre: "Ali-1 (Medidor → TD-1)",
    origen: "Medidor",
    destino: "TD-1",
    longitudM: 20,
    fases: 1,
    tensionNominal: 220,
    temperaturaAmbC: 25,
    numCondDucto: 2,
    potenciaTotalW: 8000,
    factorDemanda: 1,
    potenciaDemandadaW: 0,
    corrienteDisenoAmp: 0,
    seccionConductorMm2: 0,
    tipoConductor: "",
    disyuntorAmp: 0,
    canalizacionTipo: "",
    caidaTensionPct: 0,
    caidaTensionCumple: false,
    factorTemperatura: 1,
    factorAgrupamiento: 1,
    izCorregidaA: 0,
    auditResult: null,
    ...over,
  };
}

describe("auditarTablero", () => {
  it("un tablero sin circuitos vuelve tal cual (nada que auditar)", () => {
    const tablero = tableroBase();
    const resultado = auditarTablero(tablero);
    expect(resultado).toEqual(tablero);
    expect(resultado.auditResult).toBeNull();
  });

  it("calcula potencia total, sección de conductor y ΔV de un circuito real (1000W/10m)", () => {
    const tablero = tableroBase({ circuitos: [circuitoBase()] });
    const resultado = auditarTablero(tablero);

    expect(resultado.potenciaTotalWatts).toBe(1000);
    expect(resultado.auditResult).not.toBeNull();
    expect(resultado.disyuntorGeneralAmp).toBeGreaterThan(0);

    const circuito = resultado.circuitos[0];
    expect(circuito.seccionConductorMm2).toBeGreaterThan(0);
    expect(circuito.disyuntorAmp).toBeGreaterThan(0);
    expect(circuito.caidaTensionPct).toBeLessThanOrEqual(3.0); // RIC N°3 Art. 5.1.3
    expect(circuito.caidaTensionCumple).toBe(true);
    expect(circuito.auditResult?.circuitId).toBe("c1");
    expect(circuito.diametroDuctoNominal).not.toBe(""); // resuelto vía CANALIZACIONES_RIC
  });

  it("mapea cada resultado al circuito correcto cuando hay varios (no se cruzan)", () => {
    const tablero = tableroBase({
      circuitos: [
        circuitoBase({ _lid: "l1", id: "c1", nombre: "Alumbrado", potenciaWatts: 800 }),
        circuitoBase({
          _lid: "l2",
          id: "c2",
          nombre: "Enchufes",
          tipoCircuito: "ENCHUFES",
          potenciaWatts: 2000,
          longitudTrayectoM: 20,
        }),
      ],
    });
    const resultado = auditarTablero(tablero);
    const [c1, c2] = resultado.circuitos;

    expect(c1.id).toBe("c1");
    expect(c2.id).toBe("c2");
    // Enchufes (2000W) exige más corriente que Alumbrado (800W) → sección ≥
    expect(c2.seccionConductorMm2).toBeGreaterThanOrEqual(c1.seccionConductorMm2);
  });
});

describe("auditarAlimentador", () => {
  it("VIVIENDA 8000W/20m aplica el factor de demanda RIC N°3 Tabla 3.1 (no 1:1)", () => {
    const alimentador = alimentadorBase();
    const resultado = auditarAlimentador(alimentador, "VIVIENDA");

    expect(resultado.auditResult).not.toBeNull();
    expect(resultado.factorDemanda).toBeGreaterThan(0);
    expect(resultado.factorDemanda).toBeLessThanOrEqual(1);
    expect(resultado.potenciaDemandadaW).toBeLessThanOrEqual(8000);
    expect(resultado.seccionConductorMm2).toBeGreaterThan(0);
    expect(resultado.corrienteDisenoAmp).toBeGreaterThan(0);
  });

  it("LUGAR_REUNION exige conductor libre de halógenos — el warning queda en auditResult", () => {
    const alimentador = alimentadorBase({ potenciaTotalW: 15000 });
    const resultado = auditarAlimentador(alimentador, "LUGAR_REUNION");
    expect(
      resultado.auditResult?.warnings.some((w) => w.includes("Libre de Halógenos")),
    ).toBe(true);
  });
});

describe("auditarPlanillaCompleta", () => {
  function planillaBase(): PlanillaElectricaSEC {
    return {
      id: "planilla_test",
      proyectoId: "proy1",
      organizationId: "org1",
      header: { ...crearHeaderVacio(), tipoEdificio: "VIVIENDA" },
      licenseType: "TE1",
      version: 1,
      tableros: [tableroBase({ circuitos: [circuitoBase()] })],
      alimentadores: [alimentadorBase()],
      tierra: crearTierraVacia(),
      cargasEspeciales: [],
      documentos: [],
      createdAt: "2026-08-06T00:00:00.000Z",
      updatedAt: "2026-08-06T00:00:00.000Z",
      createdBy: "user1",
      estado: "borrador",
    };
  }

  it("recalcula header.potenciaInstaladaKw/potenciaDemandadaKw desde los tableros (no los alimentadores)", () => {
    const resultado = auditarPlanillaCompleta(planillaBase());
    expect(resultado.header.potenciaInstaladaKw).toBeCloseTo(1, 5); // 1000W del único circuito
    expect(resultado.header.potenciaDemandadaKw).toBeCloseTo(1, 5); // bajo el umbral de reducción
  });

  it("audita todos los tableros y alimentadores, no solo el primero", () => {
    const planilla = planillaBase();
    planilla.tableros.push(
      tableroBase({ id: "t2", circuitos: [circuitoBase({ _lid: "l3", id: "c3" })] }),
    );
    planilla.alimentadores.push(alimentadorBase({ id: "a2" }));

    const resultado = auditarPlanillaCompleta(planilla);
    expect(resultado.tableros.every((t) => t.auditResult !== null)).toBe(true);
    expect(resultado.alimentadores.every((a) => a.auditResult !== null)).toBe(true);
  });

  it("no muta la planilla original (funciones puras)", () => {
    const planilla = planillaBase();
    const original = JSON.parse(JSON.stringify(planilla));
    auditarPlanillaCompleta(planilla);
    expect(planilla).toEqual(original);
  });
});
