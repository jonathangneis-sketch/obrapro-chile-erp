import { describe, expect, it } from "vitest";
import { calcularLiquidacionCompleta } from "../liquidacionEngine";
import { getTasaAFP } from "../previredIndicadores";
import {
  ID_ITEM_SEMANA_CORRIDA,
  prepararVariablesLiquidacion,
  type InputVariablesLiquidacion,
  type RegistroProduccionTrabajador,
} from "../variablesLiquidacion";

const reg = (p: Partial<RegistroProduccionTrabajador> = {}): RegistroProduccionTrabajador => ({
  id: "r1",
  trabajadorId: "w1",
  periodo: "2026-10",
  concepto: "Trato — 03.02 Hormigón",
  montoGanado: 600_000,
  validado: true,
  ...p,
});

const entrada = (p: Partial<InputVariablesLiquidacion> = {}): InputVariablesLiquidacion => ({
  trabajadorId: "w1",
  periodo: "2026-10",
  regimen: "mensual_con_variable",
  diasLaborablesSemana: 6,
  festivos: ["2026-10-12", "2026-10-31"],
  calendarioConfirmado: true,
  registros: [reg(), reg({ id: "r2", concepto: "Trato — 04.01 Moldaje", montoGanado: 400_000 })],
  ...p,
});

describe("prepararVariablesLiquidacion", () => {
  it("convierte los tratos validados en haberes imponibles y agrega la semana corrida", () => {
    const r = prepararVariablesLiquidacion(entrada());
    // Tratos: 600.000 + 400.000 = 1.000.000 → semana corrida 240.000 (ver semanaCorrida.test).
    expect(r.items.map((i) => i.monto)).toEqual([600_000, 400_000, 240_000]);
    expect(r.items.every((i) => i.tipo === "haber_imponible")).toBe(true);
    expect(r.items.at(-1)?.id).toBe(ID_ITEM_SEMANA_CORRIDA);
    expect(r.registrosIncluidos).toEqual(["r1", "r2"]);
  });

  it("no cuenta dos veces: repetidos, ya liquidados, sin validar, otro período u otro trabajador", () => {
    const r = prepararVariablesLiquidacion(
      entrada({
        registros: [
          reg(),
          reg(), // duplicado exacto
          reg({ id: "r3", liquidacionId: "liq-9" }),
          reg({ id: "r4", validado: false }),
          reg({ id: "r5", periodo: "2026-09" }),
          reg({ id: "r6", trabajadorId: "w2" }),
          reg({ id: "r7", montoGanado: 0 }),
        ],
      }),
    );
    expect(r.registrosIncluidos).toEqual(["r1"]);
    expect(r.registrosOmitidos.map((o) => o.motivo)).toEqual([
      "ya liquidada",
      "producción sin validar",
      "es de otro período",
      "es de otro trabajador",
      "sin monto ganado",
    ]);
  });

  it("recalcular no duplica la semana corrida ni los tratos de una pasada anterior", () => {
    const primera = prepararVariablesLiquidacion(entrada());
    const segunda = prepararVariablesLiquidacion(entrada({ itemsBase: primera.items }));
    expect(segunda.items.map((i) => [i.id, i.monto])).toEqual(
      primera.items.map((i) => [i.id, i.monto]),
    );
  });

  it("mensual fijo sin tratos: no agrega líneas", () => {
    const r = prepararVariablesLiquidacion(entrada({ regimen: "mensual_fijo", registros: [] }));
    expect(r.items).toEqual([]);
    expect(r.semanaCorrida.estado).toBe("sin_derecho");
  });

  it("un bono manual dudoso no entra a la base pero se informa", () => {
    const r = prepararVariablesLiquidacion(
      entrada({
        itemsBase: [
          { id: "b1", concepto: "Bono puntualidad", tipo: "haber_imponible", monto: 250_000 },
          { id: "b2", concepto: "Gratificación convenida", tipo: "haber_imponible", monto: 300_000 },
        ],
      }),
    );
    expect(r.semanaCorrida.monto).toBe(240_000);
    expect(r.semanaCorrida.conceptosAVerificar).toEqual(["Bono puntualidad"]);
    expect(r.semanaCorrida.conceptosExcluidos).toEqual(["Gratificación convenida"]);
    expect(r.items.filter((i) => i.origen === "semana_corrida")).toHaveLength(1);
  });
});

describe("integración con calcularLiquidacionCompleta", () => {
  const liquidar = (items: ReturnType<typeof prepararVariablesLiquidacion>["items"]) =>
    calcularLiquidacionCompleta({
      sueldoBase: 800_000,
      diasTrabajados: 30,
      horasExtras: 0,
      tasaAFP: getTasaAFP("Habitat")!,
      tipoContrato: "indefinido",
      valorUF: 38_000,
      utmVigente: 71_721,
      periodo: "2026-10",
      jornadaSemanalHoras: 42,
      itemsHaberesImponibles: items,
    });

  it("el trato y la semana corrida son imponibles y tributables, y suben el líquido", () => {
    const sin = liquidar([]);
    const { items } = prepararVariablesLiquidacion(entrada());
    const con = liquidar(items);
    expect(con.totalItemsImponibles).toBe(1_240_000); // 1.000.000 de tratos + 240.000
    expect(con.totalImponible).toBeGreaterThan(sin.totalImponible + 1_240_000 - 1); // + gratificación sobre ellos
    expect(con.baseCotizableAFP).toBeGreaterThan(sin.baseCotizableAFP);
    expect(con.baseTributable).toBeGreaterThan(sin.baseTributable);
    expect(con.alcanceLiquido).toBeGreaterThan(sin.alcanceLiquido);
  });

  it("sin doble conteo: el sueldo base no cambia y cada monto entra una sola vez", () => {
    const { items } = prepararVariablesLiquidacion(entrada());
    const con = liquidar(items);
    expect(con.sueldoBaseEfectivo).toBe(800_000);
    expect(con.totalItemsImponibles).toBe(items.reduce((a, i) => a + i.monto, 0));
  });
});
