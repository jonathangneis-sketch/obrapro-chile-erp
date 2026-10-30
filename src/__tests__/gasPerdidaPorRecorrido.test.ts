/**
 * Pérdida de presión por recorrido en una red ramificada (punto 0.C, Gas).
 *
 * Red de la maqueta de referencia (gascalc.html, tramos por defecto):
 *   1→2 (0,74 m), 2→3 (1,20), 2→4 (0,74), 4→5 (1,00), 4→6 (6,05), 6→7 (0,30).
 * Las ramas 2→3, 4→5 y 4→6→7 están en paralelo: la maqueta (y el motor hasta
 * 0.C) sumaba los seis tramos. Lo correcto es acumular desde el punto de
 * abastecimiento (nodo 1) hasta cada artefacto y controlar el más desfavorable.
 *
 * Para que la cuenta se pueda seguir a mano se usa una pérdida unitaria
 * supuesta de 10 Pa/m en todos los tramos (sólo para trazar la suma; no es
 * un criterio de diseño ni un valor del DS 66):
 *   ΔP: 7,4 / 12,0 / 7,4 / 10,0 / 60,5 / 3,0 Pa  → suma de todos = 100,3 Pa
 *   1→2→3       = 7,4 + 12,0               = 19,4 Pa
 *   1→2→4→5     = 7,4 + 7,4 + 10,0         = 24,8 Pa
 *   1→2→4→6→7   = 7,4 + 7,4 + 60,5 + 3,0   = 78,3 Pa  ← recorrido crítico
 */
import { describe, expect, it } from "vitest";
import {
  perdidaPorRecorrido,
  type TramoRecorridoEntrada,
} from "@/lib/gas/perdidaPorRecorrido";
import { auditGasNetwork } from "@/lib/domain/gas/validators";
import type { GasTramoDomainInput } from "@/lib/domain/gas/types";

const RED_MAQUETA: [string, string, string, number][] = [
  ["1", "1", "2", 0.74],
  ["2", "2", "3", 1.2],
  ["3", "2", "4", 0.74],
  ["4", "4", "5", 1.0],
  ["5", "4", "6", 6.05],
  ["6", "6", "7", 0.3],
];

const PA_POR_M = 10;
const tramosMaqueta: TramoRecorridoEntrada[] = RED_MAQUETA.map(
  ([id, desde, hasta, largoM]) => ({
    id,
    desde,
    hasta,
    largoM,
    deltaPPa: largoM * PA_POR_M,
  }),
);

describe("perdidaPorRecorrido — red ramificada de la maqueta", () => {
  const r = perdidaPorRecorrido(tramosMaqueta);

  it("acumula por recorrido y no suma las ramas en paralelo", () => {
    expect(r.valido).toBe(true);
    expect(r.nodoOrigen).toBe("1");
    expect(r.recorridos.map((x) => x.nodoTerminal)).toEqual(["3", "5", "7"]);
    const porTerminal = Object.fromEntries(
      r.recorridos.map((x) => [x.nodoTerminal, x.deltaPPa]),
    );
    expect(porTerminal["3"]).toBeCloseTo(19.4, 9);
    expect(porTerminal["5"]).toBeCloseTo(24.8, 9);
    expect(porTerminal["7"]).toBeCloseTo(78.3, 9);
    expect(r.sumaTodosLosTramosPa).toBeCloseTo(100.3, 9);
    // El error de la maqueta: 100,3 Pa no es la pérdida de ningún recorrido.
    expect(r.critico!.deltaPPa).toBeLessThan(r.sumaTodosLosTramosPa);
  });

  it("identifica el recorrido crítico 1→2→4→6→7 con sus tramos y su longitud", () => {
    expect(r.critico?.nodoTerminal).toBe("7");
    expect(r.critico?.nodos).toEqual(["1", "2", "4", "6", "7"]);
    expect(r.critico?.tramoIds).toEqual(["1", "3", "5", "6"]);
    expect(r.critico?.longitudM).toBeCloseTo(0.74 + 0.74 + 6.05 + 0.3, 9);
  });

  it("la ΔP acumulada de cada tramo es la del recorrido hasta su nodo «hasta»", () => {
    const a = r.acumuladoPorTramoPa;
    expect(a["1"]).toBeCloseTo(7.4, 9);
    expect(a["2"]).toBeCloseTo(19.4, 9);
    expect(a["3"]).toBeCloseTo(14.8, 9);
    expect(a["4"]).toBeCloseTo(24.8, 9);
    expect(a["5"]).toBeCloseTo(75.3, 9);
    expect(a["6"]).toBeCloseTo(78.3, 9);
  });

  it("no depende del orden de la tabla (invariante)", () => {
    const revuelta = perdidaPorRecorrido([...tramosMaqueta].reverse());
    expect(revuelta.critico?.tramoIds).toEqual(["1", "3", "5", "6"]);
    expect(revuelta.critico?.deltaPPa).toBeCloseTo(78.3, 9);
    expect(revuelta.acumuladoPorTramoPa).toEqual(r.acumuladoPorTramoPa);
  });

  it("la ΔP acumulada nunca baja aguas abajo (monotonía)", () => {
    for (const rec of r.recorridos) {
      const acumulados = rec.tramoIds.map((id) => r.acumuladoPorTramoPa[id]);
      for (let i = 1; i < acumulados.length; i++)
        expect(acumulados[i]).toBeGreaterThanOrEqual(acumulados[i - 1]);
    }
  });

  it("aumentar una rama que no es crítica no cambia el crítico mientras no lo supere", () => {
    const x = perdidaPorRecorrido(
      tramosMaqueta.map((t) =>
        t.id === "2" ? { ...t, deltaPPa: t.deltaPPa + 50 } : t,
      ),
    );
    expect(x.critico?.nodoTerminal).toBe("7");
    const y = perdidaPorRecorrido(
      tramosMaqueta.map((t) =>
        t.id === "2" ? { ...t, deltaPPa: t.deltaPPa + 60 } : t,
      ),
    );
    // 7,4 + 72 = 79,4 > 78,3: ahora el crítico es 1→2→3.
    expect(y.critico?.nodoTerminal).toBe("3");
    expect(y.critico?.deltaPPa).toBeCloseTo(79.4, 9);
  });
});

describe("perdidaPorRecorrido — bordes", () => {
  it("una red en serie es un solo recorrido y coincide con la suma (conservación)", () => {
    const serie = perdidaPorRecorrido([
      { id: "a", desde: "M", hasta: "1", largoM: 2, deltaPPa: 5 },
      { id: "b", desde: "1", hasta: "2", largoM: 3, deltaPPa: 7 },
    ]);
    expect(serie.recorridos).toHaveLength(1);
    expect(serie.critico?.deltaPPa).toBe(12);
    expect(serie.sumaTodosLosTramosPa).toBe(12);
  });

  it("empate de ΔP: decide el recorrido más largo", () => {
    const x = perdidaPorRecorrido([
      { id: "a", desde: "0", hasta: "1", largoM: 1, deltaPPa: 10 },
      { id: "b", desde: "0", hasta: "2", largoM: 4, deltaPPa: 10 },
    ]);
    expect(x.critico?.tramoIds).toEqual(["b"]);
  });

  it("los nodos se comparan sin espacios sobrantes", () => {
    const x = perdidaPorRecorrido([
      { id: "a", desde: " 1", hasta: "2 ", largoM: 1, deltaPPa: 1 },
      { id: "b", desde: "2", hasta: "3", largoM: 1, deltaPPa: 1 },
    ]);
    expect(x.valido).toBe(true);
    expect(x.critico?.nodos).toEqual(["1", "2", "3"]);
  });

  it("sin tramos: inválido", () => {
    const x = perdidaPorRecorrido([]);
    expect(x.valido).toBe(false);
    expect(x.critico).toBeNull();
  });

  it("malla (un nodo con dos tramos de llegada): no se calcula por recorrido", () => {
    const x = perdidaPorRecorrido([
      { id: "a", desde: "1", hasta: "2", largoM: 1, deltaPPa: 1 },
      { id: "b", desde: "1", hasta: "3", largoM: 1, deltaPPa: 1 },
      { id: "c", desde: "3", hasta: "2", largoM: 1, deltaPPa: 1 },
    ]);
    expect(x.valido).toBe(false);
    expect(x.errores.join(" ")).toContain("recibe dos tramos");
    expect(x.recorridos).toEqual([]);
  });

  it("dos puntos de abastecimiento o tramos sueltos: inválido", () => {
    const x = perdidaPorRecorrido([
      { id: "a", desde: "1", hasta: "2", largoM: 1, deltaPPa: 1 },
      { id: "b", desde: "8", hasta: "9", largoM: 1, deltaPPa: 1 },
    ]);
    expect(x.valido).toBe(false);
    expect(x.errores[0]).toContain("un solo punto de abastecimiento");
  });

  it("ciclo cerrado: inválido", () => {
    const sinOrigen = perdidaPorRecorrido([
      { id: "a", desde: "1", hasta: "2", largoM: 1, deltaPPa: 1 },
      { id: "b", desde: "2", hasta: "1", largoM: 1, deltaPPa: 1 },
    ]);
    expect(sinOrigen.valido).toBe(false);
    expect(sinOrigen.errores[0]).toContain("ciclo");
    const cicloAparte = perdidaPorRecorrido([
      { id: "a", desde: "0", hasta: "1", largoM: 1, deltaPPa: 1 },
      { id: "b", desde: "2", hasta: "3", largoM: 1, deltaPPa: 1 },
      { id: "c", desde: "3", hasta: "2", largoM: 1, deltaPPa: 1 },
    ]);
    expect(cicloAparte.valido).toBe(false);
    expect(cicloAparte.errores[0]).toContain("ciclo");
  });

  it("datos inválidos: nodo vacío, tramo que vuelve a su nodo, ΔP negativa, id repetido", () => {
    const casos: TramoRecorridoEntrada[][] = [
      [{ id: "a", desde: "", hasta: "2", largoM: 1, deltaPPa: 1 }],
      [{ id: "a", desde: "1", hasta: "1", largoM: 1, deltaPPa: 1 }],
      [{ id: "a", desde: "1", hasta: "2", largoM: 1, deltaPPa: -1 }],
      [{ id: "a", desde: "1", hasta: "2", largoM: Number.NaN, deltaPPa: 1 }],
      [
        { id: "a", desde: "1", hasta: "2", largoM: 1, deltaPPa: 1 },
        { id: "a", desde: "2", hasta: "3", largoM: 1, deltaPPa: 1 },
      ],
    ];
    for (const c of casos) {
      const x = perdidaPorRecorrido(c);
      expect(x.valido).toBe(false);
      expect(x.errores.length).toBeGreaterThan(0);
    }
  });
});

describe("auditGasNetwork — Renouard por recorrido (error de motor corregido en 0.C)", () => {
  // Potencias de la maqueta en Mcal/h, pasadas a caudal de GLP: Q = P·1,163·3,6 / 93,1.
  const POT_MCAL_H = [36.8, 26.0, 10.8, 8.0, 2.8, 3.0];
  const tramos: GasTramoDomainInput[] = RED_MAQUETA.map(
    ([id, desde, hasta, largo], i) => ({
      id,
      nombre: `${desde}→${hasta}`,
      desde,
      hasta,
      longitudFisicaM: largo,
      diametroInteriorMm: 13.84,
      material: "Cobre Tipo L",
      caudalM3h: (POT_MCAL_H[i] * 1.163 * 3.6) / 93.1,
      fittings: {
        codos90: 0,
        codos45: 0,
        teesFlujoDirecto: 0,
        teesFlujoDerivado: 0,
        llavesPaso: 0,
      },
    }),
  );

  const quitarNodos = (t: GasTramoDomainInput): GasTramoDomainInput => ({
    ...t,
    desde: undefined,
    hasta: undefined,
  });

  it("con nodos, la ΔP total es la del recorrido crítico y no la suma de los seis tramos", () => {
    const r = auditGasNetwork(tramos, "GLP", 5, "TABLA_IX", []);
    expect(r.modoAcumulacion).toBe("recorrido");
    const dp = Object.fromEntries(
      r.tramoResults.map((t) => [t.tramo.id, t.deltaPPa]),
    );
    const rutas = {
      "3": dp["1"] + dp["2"],
      "5": dp["1"] + dp["3"] + dp["4"],
      "7": dp["1"] + dp["3"] + dp["5"] + dp["6"],
    };
    const maxRuta = Math.max(...Object.values(rutas));
    const terminal = Object.entries(rutas).find(([, v]) => v === maxRuta)![0];
    expect(r.recorridoCritico?.nodoTerminal).toBe(terminal);
    expect(r.deltaPTotalPa).toBeCloseTo(maxRuta, 1);
    const suma = Object.values(dp).reduce((s, v) => s + v, 0);
    expect(r.sumaTodosLosTramosPa).toBeCloseTo(suma, 1);
    expect(r.deltaPTotalPa).toBeLessThan(suma);
    // El crítico es el extremo del recorrido crítico, no el último de la tabla por defecto.
    expect(r.tramoCriticoId).toBe(r.recorridoCritico?.tramoIds.at(-1));
    const enCritico = r.tramoResults
      .filter((t) => t.enRecorridoCritico)
      .map((t) => t.tramo.id);
    expect(enCritico).toEqual(r.recorridoCritico?.tramoIds);
    expect(r.warnings.some((w) => w.startsWith("VERIFICAR_TOPOLOGIA"))).toBe(
      false,
    );
  });

  it("la ΔP acumulada de una rama no arrastra la de su rama hermana", () => {
    const r = auditGasNetwork(tramos, "GLP", 5, "TABLA_IX", []);
    const t = Object.fromEntries(r.tramoResults.map((x) => [x.tramo.id, x]));
    // 2→3 y 2→4 salen del mismo nodo: ambos parten de la ΔP de 1→2.
    expect(t["2"].deltaPAcumPa).toBeCloseTo(
      t["1"].deltaPPa + t["2"].deltaPPa,
      2,
    );
    expect(t["3"].deltaPAcumPa).toBeCloseTo(
      t["1"].deltaPPa + t["3"].deltaPPa,
      2,
    );
  });

  it("sin nodos: serie (como antes) y advertencia VERIFICAR_TOPOLOGIA, sin invalidar", () => {
    const r = auditGasNetwork(
      tramos.map(quitarNodos),
      "GLP",
      5,
      "TABLA_IX",
      [],
    );
    expect(r.modoAcumulacion).toBe("serie");
    expect(r.deltaPTotalPa).toBeCloseTo(r.sumaTodosLosTramosPa ?? 0, 2);
    expect(r.warnings.some((w) => w.startsWith("VERIFICAR_TOPOLOGIA"))).toBe(
      true,
    );
  });

  it("nodos que no forman árbol: serie conservadora y advertencia con el motivo", () => {
    const malla = tramos.map((t) => (t.id === "6" ? { ...t, hasta: "5" } : t));
    const r = auditGasNetwork(malla, "GLP", 5, "TABLA_IX", []);
    expect(r.modoAcumulacion).toBe("serie");
    expect(r.warnings.join(" ")).toContain("recibe dos tramos");
  });

  it("un solo tramo sin nodos no pide topología", () => {
    const r = auditGasNetwork(
      [quitarNodos(tramos[0])],
      "GLP",
      5,
      "TABLA_IX",
      [],
    );
    expect(r.warnings).toEqual([]);
  });
});
