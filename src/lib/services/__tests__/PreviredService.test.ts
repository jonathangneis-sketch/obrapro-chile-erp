import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/repositories/ProjectRepository", () => ({
  ProjectRepository: class {
    getById = vi.fn().mockResolvedValue({ codigoActividadSII: "412000" });
  },
}));
const getPerfil = vi.hoisted(() => vi.fn());
vi.mock("@/lib/repositories/OrganizacionRepository", () => ({
  organizacionRepository: { getPerfil },
}));

import { PreviredService, type FuenteDatosPrevired } from "../PreviredService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";
import { calcularLiquidacionCompleta } from "@/lib/domain/hr/liquidacionEngine";
import { filasPrevisionalesDesdeLiquidaciones } from "@/lib/domain/hr/resumenPrevisional";
import { getTasaAFP, resolverTopesPrevisionales, getTasaSIS } from "@/lib/domain/hr/previredIndicadores";

const UF = 40000;

const liq = (over: Record<string, unknown> = {}): LiquidacionSueldo =>
  ({
    id: "l1",
    trabajadorId: "t1",
    trabajadorNombre: "Juan Perez",
    trabajadorRut: "12345678-5",
    periodo: "2026-10",
    estado: "emitida",
    tipoContrato: "indefinido",
    totalImponible: 1_000_000,
    diasTrabajados: 30,
    descuentoAFP: { institucion: "Habitat", monto: 100_000 },
    descuentoSalud: { institucion: "Fonasa", monto: 70_000 },
    descuentoSeguroCesantia: 6_000,
    costoEmpleador: { sis: 15_000, mutual: 9_500, afcEmpleador: 24_000 },
    ...over,
  }) as unknown as LiquidacionSueldo;

const trab = { id: "t1", nombres: "Juan", apellidos: "Perez Soto", afp: "Habitat" } as unknown as Trabajador;

const fuente = (
  liqs: LiquidacionSueldo[],
  trabajadores: Trabajador[] = [trab],
): FuenteDatosPrevired => ({
  listLiquidacionesPorPeriodo: async () => liqs,
  listTrabajadores: async () => trabajadores,
  listContratos: async <T,>() => [] as T[],
  listProyectos: async () => [],
});

describe("PreviredService.generarArchivoCSV", () => {
  it("rechaza si el período no tiene liquidaciones", async () => {
    await expect(PreviredService.generarArchivoCSV("o", "2026-10", fuente([]), UF)).rejects.toThrow(
      /No hay liquidaciones cerradas/,
    );
  });

  it("no declara borradores: si todo está en borrador, rechaza y lo dice", async () => {
    await expect(
      PreviredService.generarArchivoCSV("o", "2026-10", fuente([liq({ estado: "borrador" })]), UF),
    ).rejects.toThrow(/siguen en BORRADOR/);
  });

  it("deja fuera los borradores y declara solo lo emitido", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-10",
      fuente([liq(), liq({ id: "l2", trabajadorRut: "9876543-3", estado: "borrador" })]),
      UF,
    );
    expect(r.cantidadTrabajadores).toBe(1);
    expect(r.csv.split("\r\n")).toHaveLength(1);
  });

  it("exige una UF válida del período", async () => {
    for (const uf of [0, -1, NaN]) {
      await expect(
        PreviredService.generarArchivoCSV("o", "2026-10", fuente([liq()]), uf),
      ).rejects.toThrow(/UF válido/);
    }
  });

  it("genera una fila de 105 columnas por trabajador y suma las cotizaciones, con la reforma", async () => {
    const r = await PreviredService.generarArchivoCSV("o", "2026-10", fuente([liq()]), UF);
    expect(r.csv.split(";")).toHaveLength(105);
    // AFP 100.000 + salud 70.000 + cesantía trab. 6.000 + SIS 15.000 + mutual 9.500 + cesantía emp. 24.000
    // + reforma sin SIS: 1.000 + (25.000 − 15.000) + 9.000 = 20.000
    expect(r.totalCotizacionesPrevisionales).toBe(244_500);
  });

  it("una fila por liquidación, separadas por CRLF", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-10",
      fuente([liq(), liq({ id: "l2", trabajadorRut: "9876543-3" })]),
      UF,
    );
    expect(r.cantidadTrabajadores).toBe(2);
    expect(r.csv.split("\r\n")).toHaveLength(2);
    expect(r.totalCotizacionesPrevisionales).toBe(489_000);
  });

  it("aplica el tope imponible (90 UF) a la renta declarada de AFP", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-10",
      fuente([liq({ totalImponible: 10_000_000 })]),
      UF,
    );
    const cols = r.csv.split(";");
    expect(cols).toContain(String(90 * UF));
    expect(cols).not.toContain("10000000");
  });

  it("bloquea todo el archivo si una AFP no se reconoce y lista los RUT a corregir", async () => {
    const mala = liq({
      trabajadorRut: "9876543-3",
      trabajadorId: "t2",
      descuentoAFP: { institucion: "AFP Inventada", monto: 1 },
    });
    await expect(
      PreviredService.generarArchivoCSV(
        "o",
        "2026-10",
        fuente([liq(), mala], [trab, { id: "t2", afp: "Otra" } as unknown as Trabajador]),
        UF,
      ),
    ).rejects.toThrow(/9876543-3/);
  });

  it("si la liquidación no trae la AFP, cae a la del maestro de trabajadores", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-10",
      fuente([liq({ descuentoAFP: { institucion: "", monto: 100_000 } })]),
      UF,
    );
    expect(r.cantidadTrabajadores).toBe(1);
  });

  it("sin costo de empleador en la liquidación, lo calcula con las tasas vigentes", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-10",
      fuente([liq({ costoEmpleador: undefined })]),
      UF,
    );
    // SIS, mutual y cesantía del empleador se suman a lo descontado al trabajador (176.000)
    expect(r.totalCotizacionesPrevisionales).toBeGreaterThan(176_000);
  });
});

describe("PreviredService utilidades", () => {
  it("mapAfp devuelve el código oficial o '00' si no la conoce", () => {
    expect(PreviredService.mapAfp("Habitat")).toBe("05");
    expect(PreviredService.mapAfp("Modelo")).toBe("34");
    expect(PreviredService.mapAfp("Desconocida")).toBe("00");
  });

  it("resolverActividadEconomicaSII prefiere la de la obra y cae a la de la empresa", async () => {
    getPerfil.mockResolvedValue({ codigoActividadSII: "999" });
    expect(await PreviredService.resolverActividadEconomicaSII("o", "p1")).toEqual({
      codigo: "412000",
      origen: "obra",
    });
    expect(await PreviredService.resolverActividadEconomicaSII("o")).toEqual({
      codigo: "999",
      origen: "empresa",
    });
    getPerfil.mockResolvedValue(null);
    expect(await PreviredService.resolverActividadEconomicaSII("o")).toEqual({
      codigo: undefined,
      origen: "ninguno",
    });
  });
});

describe("D07-02 — una sola fuente de topes entre liquidación, archivo Previred y resumen", () => {
  // Topes de PRUEBA (no legales) distintos de 90 / 135,2 para que el test
  // falle si algún camino volviera a leer la constante fija.
  const vivos = { topeImponibleUF: 80, topeCesantiaUF: 120 };

  it("liquidación, archivo Previred y resumen usan el mismo tope vivo del período", async () => {
    const liquidacion = calcularLiquidacionCompleta({
      sueldoBase: 10_000_000,
      diasTrabajados: 30,
      tasaAFP: getTasaAFP("Habitat")!,
      tipoContrato: "indefinido",
      valorUF: UF,
      periodo: "2026-10",
      horasExtras: 0,
      ...vivos,
    });
    expect(liquidacion.baseCotizableAFP).toBe(80 * UF);
    expect(liquidacion.baseCotizableAFC).toBe(120 * UF);

    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-10",
      fuente([liq({ totalImponible: liquidacion.totalImponible })]),
      UF,
      vivos,
    );
    const cols = r.csv.split(";");
    expect(cols).toContain(String(liquidacion.baseCotizableAFP));
    expect(cols).toContain(String(liquidacion.baseCotizableAFC));
    expect(cols).not.toContain(String(90 * UF));

    const [fila] = filasPrevisionalesDesdeLiquidaciones(
      [liq({ totalImponible: liquidacion.totalImponible, costoEmpleador: undefined })],
      UF,
      vivos,
    );
    // Sin snapshot de costo empleador, el SIS se recalcula sobre la base topeada.
    // 2026-10: ya rige el 3,5 % que incluye el SIS, por eso va como informativo.
    expect(fila.sisEnReforma).toBe(Math.round(liquidacion.baseCotizableAFP * getTasaSIS("2026-10")));
    expect(fila.sisEnReforma).toBe(liquidacion.costoEmpleador.sis);
    expect(fila.sis).toBe(0);
  });

  it("sin versión viva, todos caen a las constantes del código", () => {
    expect(resolverTopesPrevisionales(null)).toEqual({ topeImponibleUF: 90, topeCesantiaUF: 135.2 });
  });
});

describe("PreviredService — fecha de ingreso en hora de Chile y SIS no confirmado", () => {
  const sinAfc = { sis: 17_900, mutual: 9_500 };
  const trabIngreso = (iso: string) =>
    ({ ...trab, fechaIngreso: { toDate: () => new Date(iso) } }) as unknown as Trabajador;

  it("ingreso el 1-nov-2015 a las 22:30 de Chile ya cumple 11 años en nov-2026: cesantía del empleador 0,8 %", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-11",
      fuente([liq({ periodo: "2026-11", costoEmpleador: sinAfc })], [trabIngreso("2015-11-02T01:30:00Z")]),
      UF,
    );
    const cols = r.csv.split(";");
    expect(cols).toContain("8000");
    expect(cols).not.toContain("24000");
  });

  it("ingreso el 1-nov-2015 a las 00:30 de Chile: también cumple en nov-2026", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-11",
      fuente([liq({ periodo: "2026-11", costoEmpleador: sinAfc })], [trabIngreso("2015-11-01T03:30:00Z")]),
      UF,
    );
    expect(r.csv.split(";")).toContain("8000");
  });

  it("ingreso el 2-nov-2015: aún no cumple en nov-2026 (2,4 %)", async () => {
    const r = await PreviredService.generarArchivoCSV(
      "o",
      "2026-11",
      fuente([liq({ periodo: "2026-11", costoEmpleador: sinAfc })], [trabIngreso("2015-11-02T12:00:00Z")]),
      UF,
    );
    expect(r.csv.split(";")).toContain("24000");
  });

  it("advierte del SIS solo desde febrero 2027", async () => {
    const hasta = await PreviredService.generarArchivoCSV("o", "2027-01", fuente([liq({ periodo: "2027-01" })]), UF);
    expect(hasta.advertencias.some((a) => a.includes("tasa SIS"))).toBe(false);
    const despues = await PreviredService.generarArchivoCSV("o", "2027-02", fuente([liq({ periodo: "2027-02" })]), UF);
    expect(despues.advertencias.some((a) => a.includes("tasa SIS") && a.includes("2027-01"))).toBe(true);
  });
});
