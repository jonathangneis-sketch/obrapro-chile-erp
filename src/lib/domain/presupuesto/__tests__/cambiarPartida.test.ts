import { describe, expect, it } from "vitest";
import { cambiarPartida, type PartidaEditable } from "../cambiarPartida";

const apu: PartidaEditable = { codigo: "APU-1", descripcion: "Radier", unidad: "m3", cantidad: 100, precioUnitario: 26_500, itemId: "apu1" };

describe("cambiarPartida", () => {
  it("corrige la cantidad de una partida con APU sin tocar su unidad ni su precio", () => {
    expect(cambiarPartida(apu, { cantidad: 120, precioUnitario: 1, unidad: "kg" })).toEqual({
      ok: true, aviso: null, cambios: { cantidad: 120, subtotal: 3_180_000 }, // 120 × 26.500
    });
  });
  it("sin APU también cambian el precio y la unidad", () => {
    expect(cambiarPartida({ ...apu, itemId: "" }, { cantidad: 10, precioUnitario: 1_000, unidad: "m2" })).toMatchObject({
      cambios: { cantidad: 10, precioUnitario: 1_000, unidad: "m2", subtotal: 10_000 },
    });
  });
  it("recalcula el avance con lo ejecutado: 50 de 100 es 50 %; 50 de 200, 25 %", () => {
    expect(cambiarPartida({ ...apu, cantidadEjecutada: 50 }, { cantidad: 200 })).toMatchObject({ cambios: { avancePct: 25 } });
    // Sin partes diarios no se toca un avance puesto a mano; sin cambiar la cantidad, tampoco.
    expect(cambiarPartida(apu, { cantidad: 200 })).not.toHaveProperty("cambios.avancePct");
    expect(cambiarPartida({ ...apu, cantidadEjecutada: 50 }, { descripcion: "x" })).not.toHaveProperty("cambios.avancePct");
  });
  it("no baja de lo ya cobrado en estados de pago", () => {
    const p = { ...apu, cantidadEjecutada: 60, cantidadFacturada: 60 };
    expect(cambiarPartida(p, { cantidad: 59 })).toEqual({
      ok: false, error: "Ya se cobraron 60 m3 en estados de pago aprobados: la cantidad no puede ser menor.",
    });
    expect(cambiarPartida(p, { cantidad: 60 })).toMatchObject({ ok: true, cambios: { avancePct: 100 } });
  });
  it("avisa si queda bajo lo ejecutado y rechaza números inválidos", () => {
    const r = cambiarPartida({ ...apu, cantidadEjecutada: 80 }, { cantidad: 50 });
    expect(r).toMatchObject({ ok: true, cambios: { avancePct: 100 }, aviso: expect.stringContaining("80 m3") });
    expect(cambiarPartida(apu, { cantidad: -1 }).ok).toBe(false);
    expect(cambiarPartida(apu, { cantidad: Number.NaN }).ok).toBe(false);
  });
});
