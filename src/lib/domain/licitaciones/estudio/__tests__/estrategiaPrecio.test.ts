import { describe, expect, it } from "vitest";
import type { Pauta } from "../pauta";
import {
  barridoPrecio, crearAleatorio, evaluarPrecio, simularProbabilidadGanar, ventanaGanadora, type EntradaEstrategia,
} from "../estrategiaPrecio";

const pauta: Pauta = {
  criterios: [
    { id: "precio", nombre: "Precio", ponderacion: 70, formula: "PROPORCIONAL", sentido: "MENOR_ES_MEJOR", notaMaxima: 100, esPrecio: true },
    { id: "tec", nombre: "Técnico", ponderacion: 30, formula: "MANUAL", notaMaxima: 100 },
  ],
};
const base: EntradaEstrategia = {
  pauta, criterioPrecioId: "precio", nuestrosValoresNoPrecio: { tec: 80 },
  costoPropio: 800, margenMinimoPct: 10, presupuestoOficial: 1100, precioTope: 1100,
  rivales: [{ id: "r1", valores: { precio: 950, tec: 80 } }, { id: "r2", valores: { precio: 1000, tec: 70 } }],
};

describe("evaluarPrecio", () => {
  it("calcula margen y lugar", () => {
    const e = evaluarPrecio(base, 900);
    expect(e.margenMonto).toBe(100);
    expect(e.margenPct).toBeCloseTo(11.111, 2);
    expect(e.gana).toBe(true);
  });
  it("sobre el tope no es admisible ni gana", () => {
    const e = evaluarPrecio(base, 1200);
    expect(e.admisible).toBe(false);
    expect(e.gana).toBe(false);
    expect(e.motivos[0]).toContain("máximo");
  });
  it("bajo el piso de oferta anormalmente baja no es admisible", () => {
    const e = evaluarPrecio({ ...base, precioPisoAdmisible: 850 }, 800);
    expect(e.admisible).toBe(false);
  });
  it("un empate no se cuenta como victoria", () => {
    const e = evaluarPrecio({ ...base, rivales: [{ id: "x", valores: { precio: 900, tec: 80 } }] }, 900);
    expect(e.gana).toBe(false);
  });
});

describe("ventanaGanadora", () => {
  it("encuentra precio mínimo rentable y máximo ganador", () => {
    const v = ventanaGanadora(base);
    expect(v.precioMinimoRentable).toBeCloseTo(888.89, 1);
    expect(v.hayVentana).toBe(true);
    expect(v.precioMaximoGanador!).toBeGreaterThanOrEqual(v.precioMinimoRentable);
    expect(v.precioMaximoGanador!).toBeLessThan(1100);
  });
  it("sin ventana si ganar exige bajar del margen mínimo", () => {
    const v = ventanaGanadora({ ...base, margenMinimoPct: 30, rivales: [{ id: "r", valores: { precio: 820, tec: 100 } }] });
    expect(v.hayVentana).toBe(false);
  });
});

describe("barridoPrecio", () => {
  it("devuelve la cantidad de pasos pedidos con extremos exactos", () => {
    const g = barridoPrecio(base, 800, 1000, 5);
    expect(g).toHaveLength(5);
    expect(g[0].precio).toBe(800);
    expect(g[4].precio).toBe(1000);
  });
});

describe("simularProbabilidadGanar", () => {
  const hist = { razonesPrecio: [0.85, 0.9, 0.92, 0.95, 0.97, 1], nOferentes: [3, 4, 5, 6] };
  it("es determinista y baja la probabilidad al subir el precio", () => {
    const a = simularProbabilidadGanar({ ...base, rivales: [] }, hist, { ensayos: 500, pasos: 12 });
    const b = simularProbabilidadGanar({ ...base, rivales: [] }, hist, { ensayos: 500, pasos: 12 });
    expect(a).toEqual(b);
    const adm = a.puntos.filter((p) => p.admisible);
    expect(adm[0].probabilidadGanar).toBeGreaterThanOrEqual(adm[adm.length - 1].probabilidadGanar);
  });
  it("elige un precio que respeta el margen mínimo", () => {
    const r = simularProbabilidadGanar({ ...base, rivales: [] }, hist, { ensayos: 500, pasos: 30 });
    expect(r.mejor).not.toBeNull();
    expect(r.mejor!.respetaMargenMinimo).toBe(true);
    expect(r.mejor!.margenMonto).toBeGreaterThan(0);
  });
  it("declara supuestos y exige datos", () => {
    const r = simularProbabilidadGanar({ ...base, rivales: [] }, hist, { ensayos: 100 });
    expect(r.supuestos.join(" ")).toContain("iguales a los tuyos");
    expect(simularProbabilidadGanar({ ...base, presupuestoOficial: undefined }, hist).puntos).toEqual([]);
    expect(simularProbabilidadGanar(base, { razonesPrecio: [], nOferentes: [] }).mejor).toBeNull();
  });
});

describe("crearAleatorio", () => {
  it("misma semilla, misma secuencia", () => {
    const a = crearAleatorio(1); const b = crearAleatorio(1);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
