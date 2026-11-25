import { describe, expect, it } from "vitest";
import type { LiquidacionSueldo } from "../remuneracionesTypes";
import { calcularDj1887, filasParaRevisionCsv } from "../dj1887";

const liq = (extra: Partial<LiquidacionSueldo> & Record<string, unknown> = {}): LiquidacionSueldo =>
  ({
    id: "l1",
    trabajadorId: "t1",
    trabajadorNombre: "Ana Pérez",
    trabajadorRut: "12345678-5",
    periodo: "2026-03",
    totalImponible: 1_000_000,
    totalNoImponible: 80_000,
    descuentoAFP: { porcentaje: 11.44, monto: 114_400 },
    descuentoSalud: { porcentaje: 7, monto: 70_000 },
    descuentoSeguroCesantia: 6_000,
    impuestoUnico: 12_000,
    estado: "emitida",
    ...extra,
  }) as unknown as LiquidacionSueldo;

describe("calcularDj1887", () => {
  it("renta neta = imponible menos AFP, salud y cesantía del trabajador", () => {
    const r = calcularDj1887([liq()], { anio: 2026 });
    expect(r.filas[0].rentaNetaSinActualizar).toBe(1_000_000 - 114_400 - 70_000 - 6_000);
  });

  it("suma IUSC y renta no gravada de todo el año por trabajador", () => {
    const r = calcularDj1887(
      [liq({ id: "a", periodo: "2026-01" }), liq({ id: "b", periodo: "2026-02", impuestoUnico: 8_000 })],
      { anio: 2026 },
    );
    expect(r.filas).toHaveLength(1);
    expect(r.filas[0].iuscRetenidoSinActualizar).toBe(20_000);
    expect(r.filas[0].rentaNoGravadaSinActualizar).toBe(160_000);
    expect(r.filas[0].meses.map((m) => m.mes)).toEqual([1, 2]);
  });

  it("separa trabajadores y ordena por RUT", () => {
    const r = calcularDj1887(
      [liq({ id: "a", trabajadorRut: "20000000-1" }), liq({ id: "b", trabajadorRut: "10000000-8" })],
      { anio: 2026 },
    );
    expect(r.filas.map((f) => f.rut)).toEqual(["10000000-8", "20000000-1"]);
    expect(r.totales.casos).toBe(2);
  });

  it("ignora borradores y otros años, y lo dice", () => {
    const r = calcularDj1887(
      [liq({ id: "a" }), liq({ id: "b", estado: "borrador" }), liq({ id: "c", periodo: "2025-12" }), liq({ id: "d", periodo: "malo" })],
      { anio: 2026 },
    );
    expect(r.filas[0].rentaNetaSinActualizar).toBe(809_600);
    expect(r.omitidas.map((o) => o.id).sort()).toEqual(["b", "c", "d"]);
  });

  it("incluye liquidaciones pagadas", () => {
    expect(calcularDj1887([liq({ estado: "pagada" })], { anio: 2026 }).totales.casos).toBe(1);
  });

  it("sin factores de actualización: actualizado=false, cifras iguales y con advertencia", () => {
    const r = calcularDj1887([liq()], { anio: 2026 });
    expect(r.actualizado).toBe(false);
    expect(r.filas[0].rentaNetaActualizada).toBe(r.filas[0].rentaNetaSinActualizar);
    expect(r.filas[0].advertencias.join(" ")).toContain("factores de actualización");
  });

  it("con factores por mes actualiza cada mes con el suyo", () => {
    const r = calcularDj1887(
      [liq({ id: "a", periodo: "2026-01" }), liq({ id: "b", periodo: "2026-02" })],
      { anio: 2026, factoresActualizacion: { 1: 1.1, 2: 1.0 } },
    );
    const neta = 809_600;
    expect(r.actualizado).toBe(true);
    expect(r.filas[0].rentaNetaActualizada).toBe(Math.round(neta * 1.1 + neta));
    expect(r.filas[0].rentaNetaSinActualizar).toBe(neta * 2);
  });

  it("usa sigla C por defecto y respeta una indicada (finiquito F)", () => {
    const r = calcularDj1887([liq({ periodo: "2026-05" })], {
      anio: 2026,
      siglaPorTrabajadorMes: { "12345678-5|5": "F" },
    });
    expect(r.filas[0].meses[0].sigla).toBe("F");
    expect(calcularDj1887([liq()], { anio: 2026 }).filas[0].meses[0].sigla).toBe("C");
  });

  it("advierte las horas semanales faltantes y las usa cuando vienen", () => {
    expect(calcularDj1887([liq()], { anio: 2026 }).filas[0].advertencias.join(" ")).toContain("horas semanales");
    const r = calcularDj1887([liq()], { anio: 2026, horasSemanalesPorRut: { "12345678-5": 44 } });
    expect(r.filas[0].horasSemanalesDiciembre).toBe(44);
  });

  it("declara lo que no modela (exenta, zonas extremas, 3%) en cero y con aviso", () => {
    const f = calcularDj1887([liq()], { anio: 2026 }).filas[0];
    expect([f.rentaExenta, f.rebajaZonaExtrema, f.prestamoTresPorCiento]).toEqual([0, 0, 0]);
    expect(f.advertencias.join(" ")).toContain("zonas extremas");
  });

  it("dos liquidaciones del mismo mes se suman y se avisa", () => {
    const f = calcularDj1887([liq({ id: "a" }), liq({ id: "b" })], { anio: 2026 }).filas[0];
    expect(f.meses).toHaveLength(1);
    expect(f.meses[0].montoIngresoMensual).toBe(809_600 * 2);
    expect(f.advertencias.join(" ")).toContain("más de una liquidación");
  });

  it("nunca produce renta neta negativa", () => {
    const f = calcularDj1887([liq({ totalImponible: 100_000 })], { anio: 2026 }).filas[0];
    expect(f.rentaNetaSinActualizar).toBe(0);
  });

  it("no muta la entrada y es determinista", () => {
    const entrada = [liq()];
    const copia = JSON.stringify(entrada);
    const a = calcularDj1887(entrada, { anio: 2026 });
    const b = calcularDj1887(entrada, { anio: 2026 });
    expect(JSON.stringify(entrada)).toBe(copia);
    expect(a).toEqual(b);
  });

  it("totales cuadran con la suma de filas", () => {
    const r = calcularDj1887(
      [liq({ id: "a" }), liq({ id: "b", trabajadorRut: "10000000-8", trabajadorNombre: "Beto" })],
      { anio: 2026 },
    );
    expect(r.totales.rentaNetaSinActualizar).toBe(r.filas.reduce((s, f) => s + f.rentaNetaSinActualizar, 0));
    expect(r.totales.iuscRetenidoSinActualizar).toBe(24_000);
  });
});

describe("filasParaRevisionCsv", () => {
  it("encabeza, numera y separa con punto y coma", () => {
    const csv = filasParaRevisionCsv(calcularDj1887([liq()], { anio: 2026 }));
    const [cab, fila] = csv.split("\n");
    expect(cab.startsWith("N°;RUT;Nombre;")).toBe(true);
    expect(fila.startsWith("1;12345678-5;Ana Pérez;809600;")).toBe(true);
  });

  it("escapa comillas y separadores en el nombre", () => {
    const csv = filasParaRevisionCsv(calcularDj1887([liq({ trabajadorNombre: 'Pérez; "Ana"' })], { anio: 2026 }));
    expect(csv).toContain('"Pérez; ""Ana"""');
  });

  it("sin datos: solo el encabezado", () => {
    expect(filasParaRevisionCsv(calcularDj1887([], { anio: 2026 })).split("\n")).toHaveLength(1);
  });
});
