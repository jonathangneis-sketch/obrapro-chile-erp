import { describe, expect, it } from "vitest";
import { aRegistroVariable, crearRegistroProduccion, idRegistroProduccion } from "../registroProduccion";
import { prepararVariablesLiquidacion } from "../variablesLiquidacion";

const base = {
  trabajadorId: "t1",
  concepto: "Trato — 03.02 Hormigón de losa",
  fecha: "2026-10-12",
  unidad: "m3",
  cantidad: 12.5,
  precioUnitario: 8000,
};

describe("registro de producción por trabajador", () => {
  it("el monto lo calcula el código: cantidad × precio, entero", () => {
    const r = crearRegistroProduccion(base, "2026-10-30");
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.registro.montoGanado).toBe(100000);
      expect(r.registro.periodo).toBe("2026-10");
    }
    const redondeo = crearRegistroProduccion({ ...base, cantidad: 3.333, precioUnitario: 1000 }, "2026-10-30");
    expect(redondeo.ok && redondeo.registro.montoGanado).toBe(3333);
  });

  it("rechaza datos inválidos y fechas futuras", () => {
    const r = crearRegistroProduccion({ ...base, cantidad: 0, precioUnitario: -1, fecha: "2026-13-40", concepto: "a" }, "2026-10-30");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.length).toBeGreaterThanOrEqual(4);
    const futuro = crearRegistroProduccion({ ...base, fecha: "2026-11-01" }, "2026-10-30");
    expect(futuro.ok).toBe(false);
  });

  it("id determinístico: el mismo día y partida no duplica", () => {
    const a = idRegistroProduccion("t1", "2026-10-12", "Hormigón de losa");
    expect(a).toBe(idRegistroProduccion("t1", "2026-10-12", "hormigon  de losa"));
    expect(a).not.toBe(idRegistroProduccion("t1", "2026-10-13", "Hormigón de losa"));
  });

  it("solo entra a la liquidación lo validado y no liquidado, sin pagar dos veces", () => {
    const r = crearRegistroProduccion(base, "2026-10-30");
    if (!r.ok) throw new Error("x");
    const pendiente = aRegistroVariable({ ...r.registro, validado: false });
    const validado = aRegistroVariable({ ...r.registro, validado: true });
    const liquidado = aRegistroVariable({ ...r.registro, validado: true, liquidacionId: "liq-1" });
    const entrada = (registros: ReturnType<typeof aRegistroVariable>[]) =>
      prepararVariablesLiquidacion({
        trabajadorId: "t1",
        periodo: "2026-10",
        regimen: "solo_dia",
        diasLaborablesSemana: 6,
        festivos: [],
        calendarioConfirmado: false,
        registros,
      });
    expect(entrada([pendiente]).registrosIncluidos).toEqual([]);
    expect(entrada([liquidado]).registrosIncluidos).toEqual([]);
    expect(entrada([validado]).registrosIncluidos).toEqual([r.registro.id]);
    expect(entrada([validado, validado]).registrosIncluidos).toHaveLength(1);
  });
});
