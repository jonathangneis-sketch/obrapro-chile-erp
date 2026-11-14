import { describe, it, expect } from "vitest";
import { imputacionSalidaConTraslado, registrarImputadoEnPartida } from "../recepcionOC";

const base = { costoUnitario: 1_000 };

describe("imputacionSalidaConTraslado", () => {
  it("salida a la misma partida donde se recibió: no imputa ni traslada", () => {
    const r = imputacionSalidaConTraslado({
      ...base,
      cantidad: 10,
      partidaDestinoId: "X",
      stockImputado: 10,
      imputadoPorPartida: { X: { cantidad: 10, monto: 9_500 } },
    });
    expect(r).toMatchObject({ cantidadAImputar: 0, monto: 0, reasignaciones: [], stockImputadoResultante: 0 });
    expect(r.imputadoPorPartidaResultante).toEqual({});
  });

  it("recibido para X y consumido en Y: el costo de lo recibido pasa de X a Y al costo de la recepción", () => {
    const r = imputacionSalidaConTraslado({
      ...base,
      cantidad: 4,
      partidaDestinoId: "Y",
      stockImputado: 10,
      imputadoPorPartida: { X: { cantidad: 10, monto: 9_500 } },
    });
    expect(r.reasignaciones).toEqual([{ desdePartidaId: "X", cantidad: 4, monto: 3_800 }]);
    expect(r.cantidadAImputar).toBe(0);
    expect(r.stockImputadoResultante).toBe(6);
    expect(r.imputadoPorPartidaResultante).toEqual({ X: { cantidad: 6, monto: 5_700 } });
  });

  it("primero usa lo de la propia partida, luego lo antiguo sin partida, luego otras; el resto se imputa al PPM", () => {
    const r = imputacionSalidaConTraslado({
      ...base,
      cantidad: 12,
      partidaDestinoId: "Y",
      stockImputado: 9, // 2 Y + 3 Z + 1 X + 3 antiguos sin partida
      imputadoPorPartida: { Y: { cantidad: 2, monto: 2_000 }, Z: { cantidad: 3, monto: 3_300 }, X: { cantidad: 1, monto: 900 } },
    });
    expect(r.reasignaciones).toEqual([
      { desdePartidaId: "X", cantidad: 1, monto: 900 },
      { desdePartidaId: "Z", cantidad: 3, monto: 3_300 },
    ]);
    expect(r.cantidadAImputar).toBe(3);
    expect(r.monto).toBe(3_000);
    expect(r.stockImputadoResultante).toBe(0);
  });

  it("sin partida de destino (ajuste o merma) consume pero no traslada", () => {
    const r = imputacionSalidaConTraslado({
      ...base,
      cantidad: 3,
      partidaDestinoId: null,
      stockImputado: 5,
      imputadoPorPartida: { X: { cantidad: 5, monto: 5_000 } },
    });
    expect(r.reasignaciones).toEqual([]);
    expect(r.imputadoPorPartidaResultante).toEqual({ X: { cantidad: 2, monto: 2_000 } });
    expect(r.stockImputadoResultante).toBe(2);
  });

  it("fichas antiguas sin registro por partida se comportan como antes (sin traslado)", () => {
    const r = imputacionSalidaConTraslado({ ...base, cantidad: 5, partidaDestinoId: "Y", stockImputado: 3 });
    expect(r).toMatchObject({ cantidadAImputar: 2, monto: 2_000, reasignaciones: [], stockImputadoResultante: 0 });
  });

  it("datos inválidos no producen NaN ni montos negativos", () => {
    const r = imputacionSalidaConTraslado({
      cantidad: Number.NaN,
      partidaDestinoId: "Y",
      stockImputado: -4,
      imputadoPorPartida: { X: { cantidad: Number.NaN, monto: 10 } },
      costoUnitario: -1,
    });
    expect(r).toMatchObject({ cantidadAImputar: 0, monto: 0, reasignaciones: [], stockImputadoResultante: 0 });
  });
});

describe("registrarImputadoEnPartida", () => {
  it("acumula cantidad y monto por partida sin mutar el original", () => {
    const a = { X: { cantidad: 2, monto: 200 } };
    const b = registrarImputadoEnPartida(a, "X", 3, 330);
    expect(b).toEqual({ X: { cantidad: 5, monto: 530 } });
    expect(a).toEqual({ X: { cantidad: 2, monto: 200 } });
    expect(registrarImputadoEnPartida(undefined, "Y", 1, 10)).toEqual({ Y: { cantidad: 1, monto: 10 } });
  });
});
