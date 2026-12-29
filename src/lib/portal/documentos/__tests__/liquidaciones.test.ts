import { describe, expect, it } from "vitest";
import { agruparPorAnio, esperaFirma, filasDescuentos, filasHaberes, mesTitulo, type LiquidacionPortal } from "../liquidaciones";

const base: LiquidacionPortal = {
  id: "t_2026-09",
  periodo: "2026-09",
  estado: "emitida",
  alcanceLiquido: 800000,
  totalHaberes: 1000000,
  totalDescuentos: 200000,
  sueldoBase: 900000,
  horasExtrasMonto: 0,
  gratificacionLegal: 100000,
  asignacionMovilizacion: 0,
  asignacionColacion: 0,
  viaticos: 0,
  descuentoAFP: { porcentaje: 11.44, monto: 100000, institucion: "Habitat" },
  descuentoSalud: { porcentaje: 7, monto: 70000, institucion: null },
  descuentoSeguroCesantia: 6000,
  impuestoUnico: 0,
  otrosDescuentos: 24000,
  emitidaEn: "2026-10-01T12:00:00.000Z",
  firmadaEn: null,
  tienePdf: true,
  contenidoHash: null,
};

describe("filas de la liquidación", () => {
  it("muestra solo los conceptos con monto", () => {
    expect(filasHaberes(base).map((f) => f.etiqueta)).toEqual(["Sueldo base", "Gratificación"]);
    expect(filasDescuentos(base).map((f) => f.etiqueta)).toEqual(["AFP (Habitat)", "Salud", "Seguro de cesantía", "Otros descuentos"]);
  });
});

describe("el detalle cuadra con los totales guardados", () => {
  const suma = (f: { monto: number }[]) => f.reduce((a, x) => a + x.monto, 0);

  it("muestra bonos, no imponibles y descuentos con su nombre, sin duplicar los campos antiguos", () => {
    const liq: LiquidacionPortal = {
      ...base,
      asignacionColacion: 40000,
      itemsHaberesImponibles: [{ concepto: "Bono término de obra", monto: 150000 }],
      itemsHaberesNoImponibles: [{ concepto: "Asignación de Colación", monto: 40000 }],
      itemsDescuentosAdicionales: [{ concepto: "Anticipo", monto: 24000 }],
      totalHaberes: 1190000,
    };
    expect(filasHaberes(liq).map((f) => f.etiqueta)).toEqual(["Sueldo base", "Gratificación", "Bono término de obra", "Asignación de Colación"]);
    expect(suma(filasHaberes(liq))).toBe(1190000);
    expect(filasDescuentos(liq).map((f) => f.etiqueta)).toContain("Anticipo");
    expect(suma(filasDescuentos(liq))).toBe(liq.totalDescuentos);
  });

  it("lo que sobra se ve como una línea con nombre", () => {
    const liq = { ...base, totalHaberes: 1050000 };
    expect(filasHaberes(liq).at(-1)).toEqual({ etiqueta: "Otros haberes", monto: 50000 });
  });
});

describe("esperaFirma", () => {
  it("es lo mismo que cuenta el inicio: con PDF y sin firma", () => {
    expect(esperaFirma(base)).toBe(true);
    expect(esperaFirma({ ...base, firmadaEn: "2026-10-02T12:00:00.000Z" })).toBe(false);
    expect(esperaFirma({ ...base, tienePdf: false })).toBe(false);
  });
});

describe("agruparPorAnio", () => {
  it("agrupa por año, del más reciente al más antiguo, y cada año del mes más nuevo al más viejo", () => {
    const grupos = agruparPorAnio([
      { ...base, id: "a", periodo: "2025-12" },
      { ...base, id: "b", periodo: "2026-01" },
      { ...base, id: "c", periodo: "2026-09" },
    ]);
    expect(grupos.map((g) => g.anio)).toEqual(["2026", "2025"]);
    expect(grupos[0].liquidaciones.map((l) => l.id)).toEqual(["c", "b"]);
  });

  it("una lista vacía no da grupos y un periodo raro no rompe", () => {
    expect(agruparPorAnio([])).toEqual([]);
    expect(agruparPorAnio([{ ...base, periodo: "raro" }])[0].anio).toBe("Otras");
  });
});

describe("mesTitulo", () => {
  it("pone la primera letra en mayúscula", () => {
    expect(mesTitulo("septiembre de 2026")).toBe("Septiembre de 2026");
    expect(mesTitulo("")).toBe("");
  });
});
