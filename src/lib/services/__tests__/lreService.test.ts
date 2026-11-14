import { describe, it, expect } from "vitest";
import { generarLRE } from "../lreService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";

const ORG = { rut: "76123456-7", razonSocial: "Constructora SpA" };

const liq = (over: Record<string, unknown> = {}): LiquidacionSueldo =>
  ({
    id: "l1",
    trabajadorId: "t1",
    trabajadorNombre: "Juan Perez",
    trabajadorRut: "12.345.678-5",
    periodo: "2026-10",
    estado: "emitida",
    tipoContrato: "plazo_fijo",
    sueldoBase: 800_000,
    gratificacionLegal: 100_000,
    horasExtrasMonto: 50_000,
    itemsHaberesImponibles: [{ concepto: "Bono", monto: 30_000 }, { concepto: "Bono 2", monto: 20_000 }],
    itemsHaberesNoImponibles: [
      { concepto: "Colación", monto: 40_000 },
      { concepto: "Asignación familiar cargas", monto: 15_000 },
    ],
    totalImponible: 1_000_000,
    totalNoImponible: 55_000,
    totalHaberes: 1_055_000,
    descuentoAFP: { institucion: "Habitat", monto: 100_000 },
    descuentoSalud: { institucion: "Fonasa", monto: 70_000 },
    descuentoSeguroCesantia: 6_000,
    impuestoUnico: 1_000,
    otrosDescuentos: 5_000,
    itemsDescuentosAdicionales: [{ concepto: "Préstamo", monto: 10_000 }],
    anticiposAplicados: [{ monto: 20_000 }],
    alcanceLiquido: 843_000,
    diasTrabajados: 28,
    ...over,
  }) as unknown as LiquidacionSueldo;

const trab = new Map<string, Trabajador>([
  [
    "t1",
    {
      id: "t1",
      nombres: "Juan Andres",
      apellidos: "Perez Soto",
      cargoId: "maestro",
      rut: "12345678-5",
    } as unknown as Trabajador,
  ],
]);

const filaDe = (csv: string, i = 1) => csv.split("\r\n")[i].split(";");

describe("generarLRE", () => {
  it("rechaza si no hay liquidaciones emitidas", () => {
    expect(() => generarLRE("2026-10", [], trab, ORG)).toThrow(/Emite las liquidaciones/);
  });

  it("si todo está en borrador, lo dice y no genera nada", () => {
    expect(() => generarLRE("2026-10", [liq({ estado: "borrador" })], trab, ORG)).toThrow(
      /1 liquidación\(es\) aún en BORRADOR/,
    );
  });

  it("omite los borradores y los cuenta", () => {
    const r = generarLRE("2026-10", [liq(), liq({ id: "l2", estado: "borrador" })], trab, ORG);
    expect(r.cantidadTrabajadores).toBe(1);
    expect(r.omitidosPorBorrador).toBe(1);
    expect(r.csv.split("\r\n")).toHaveLength(2); // cabecera + 1 fila
  });

  it("la fila tiene tantas columnas como la cabecera", () => {
    const r = generarLRE("2026-10", [liq()], trab, ORG);
    const [cab, fila] = r.csv.split("\r\n");
    expect(fila.split(";")).toHaveLength(cab.split(";").length);
  });

  it("separa apellidos, normaliza el RUT y mapea el tipo de contrato", () => {
    const f = filaDe(generarLRE("2026-10", [liq()], trab, ORG).csv);
    expect(f[0]).toBe("12345678-5"); // sin puntos
    expect(f[1]).toBe("Perez");
    expect(f[2]).toBe("Soto");
    expect(f[3]).toBe("Juan Andres");
    expect(f[7]).toBe("PLAZO_FIJO");
  });

  it("un tipo de contrato desconocido cae a INDEFINIDO", () => {
    const f = filaDe(generarLRE("2026-10", [liq({ tipoContrato: "raro" })], trab, ORG).csv);
    expect(f[7]).toBe("INDEFINIDO");
  });

  it("suma bonos y separa la asignación familiar de la colación", () => {
    const f = filaDe(generarLRE("2026-10", [liq()], trab, ORG).csv);
    expect(f[12]).toBe("50000"); // horas extra
    expect(f[13]).toBe("50000"); // bonos 30k + 20k
    expect(f[14]).toBe("15000"); // asignación familiar, no la colación
  });

  it("otros descuentos incluye el campo legado, los adicionales y los anticipos", () => {
    const f = filaDe(generarLRE("2026-10", [liq()], trab, ORG).csv);
    expect(f[22]).toBe("35000"); // 5k + 10k + 20k
  });

  it("sin totalDescuentos explícito lo calcula sumando los conceptos", () => {
    const f = filaDe(generarLRE("2026-10", [liq()], trab, ORG).csv);
    // 100k + 70k + 6k + 1k + 35k
    expect(f[23]).toBe("212000");
  });

  it("respeta el total de descuentos de la liquidación cuando viene", () => {
    const f = filaDe(generarLRE("2026-10", [liq({ totalDescuentos: 999 })], trab, ORG).csv);
    expect(f[23]).toBe("999");
  });

  it("usa la jornada legal vigente al cierre del período (Ley 21.561)", () => {
    expect(filaDe(generarLRE("2026-03", [liq({ periodo: "2026-03" })], trab, ORG).csv)[8]).toBe("44");
    expect(filaDe(generarLRE("2026-10", [liq()], trab, ORG).csv)[8]).toBe("42");
    expect(filaDe(generarLRE("2028-06", [liq({ periodo: "2028-06" })], trab, ORG).csv)[8]).toBe("40");
  });

  it("días trabajados: usa el de la liquidación o 30 si no lo trae", () => {
    expect(filaDe(generarLRE("2026-10", [liq()], trab, ORG).csv)[9]).toBe("28");
    expect(filaDe(generarLRE("2026-10", [liq({ diasTrabajados: undefined })], trab, ORG).csv)[9]).toBe("30");
  });

  it("totaliza haberes brutos y líquido solo de lo emitido", () => {
    const r = generarLRE(
      "2026-10",
      [liq(), liq({ id: "l2", totalHaberes: 500_000, alcanceLiquido: 400_000 }), liq({ id: "l3", estado: "borrador" })],
      trab,
      ORG,
    );
    expect(r.totalHaberesBrutos).toBe(1_555_000);
    expect(r.totalLiquido).toBe(1_243_000);
  });

  it("sin ficha del trabajador usa el nombre de la liquidación y no falla", () => {
    const f = filaDe(generarLRE("2026-10", [liq({ trabajadorId: "otro" })], new Map(), ORG).csv);
    expect(f[3]).toBe("Juan");
    expect(f[1]).toBe("");
  });

  it("formatea las fechas de la ficha como YYYY-MM-DD", () => {
    const t = new Map<string, Trabajador>([
      [
        "t1",
        {
          id: "t1",
          nombres: "J",
          apellidos: "P S",
          fechaIngreso: { toDate: () => new Date("2025-03-10T12:00:00Z") },
          fechaTermino: "2026-12-31T00:00:00Z",
        } as unknown as Trabajador,
      ],
    ]);
    const f = filaDe(generarLRE("2026-10", [liq()], t, ORG).csv);
    expect(f[5]).toBe("2025-03-10");
    expect(f[6]).toBe("2026-12-31");
  });
});
