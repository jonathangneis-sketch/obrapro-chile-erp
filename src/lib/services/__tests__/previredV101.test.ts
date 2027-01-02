/**
 * Archivo Previred v101 completo, campo por campo, contra casos calculados a
 * mano. Tasas de remuneraciones de diciembre 2026 (Previred, 2026-12-30): SIS
 * 1,79 %, seguro social 2,5 %, rentabilidad protegida 0,9 %, cuenta individual 0,1 %.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/repositories/ProjectRepository", () => ({ ProjectRepository: class {} }));
vi.mock("@/lib/repositories/OrganizacionRepository", () => ({ organizacionRepository: {} }));

import { montosDeLiquidacion } from "@/lib/domain/hr/costoLaboralLiquidacion";
import { calcularLiquidacionCompleta } from "@/lib/domain/hr/liquidacionEngine";
import { CAMPOS_COTIZACION_V101 } from "@/lib/domain/hr/previredArchivo";
import { getTasaAFP } from "@/lib/domain/hr/previredIndicadores";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { filasPrevisionalesDesdeLiquidaciones, totalizarFilasPrevisionales } from "@/lib/domain/hr/resumenPrevisional";
import type { Trabajador } from "@/types/rrhh";
import { PreviredService, type FuenteDatosPrevired } from "../PreviredService";

const UF = 41_678.5;
const ts = (iso: string) => ({ toDate: () => new Date(`${iso}T15:00:00Z`), toMillis: () => Date.parse(`${iso}T15:00:00Z`) });

interface Caso {
  periodo?: string;
  sueldoBase?: number;
  tipoContrato?: "indefinido" | "plazo_fijo" | "por_faena";
  ingreso?: string;
  jornada?: "ordinaria" | "parcial";
  salud?: string;
  dias?: number;
  licencia?: number;
  planUF?: number;
  trabajador?: Record<string, unknown>;
  caja?: string;
  itemsNoImponibles?: { id: string; concepto: string; tipo: "haber_no_imponible"; monto: number }[];
}

async function generar(c: Caso = {}) {
  const periodo = c.periodo ?? "2026-12";
  const tipoContrato = c.tipoContrato ?? "indefinido";
  const ingreso = c.ingreso ?? "2024-03-01";
  const r = calcularLiquidacionCompleta({
    sueldoBase: c.sueldoBase ?? 1_500_000,
    diasTrabajados: c.dias ?? 30,
    horasExtras: 0,
    tasaAFP: getTasaAFP("Habitat"),
    tipoContrato,
    fechaIngresoISO: ingreso,
    valorUF: UF,
    periodo,
    tasaMutualAdicional: 0.017,
    planIsapreUF: c.planUF,
  });
  const liq = {
    id: "l1",
    trabajadorId: "t1",
    trabajadorNombre: "Juan Pérez Soto",
    trabajadorRut: "12.345.678-5",
    periodo,
    estado: "emitida",
    tipoContrato,
    diasTrabajados: c.dias ?? 30,
    diasLicencia: c.licencia ?? 0,
    totalImponible: r.totalImponible,
    descuentoAFP: r.descuentoAFP,
    descuentoSalud: { ...r.descuentoSalud, institucion: c.salud ?? "fonasa" },
    descuentoSeguroCesantia: r.descuentoSeguroCesantia,
    costoEmpleador: r.costoEmpleador,
    totalHaberes: r.totalHaberes,
    alcanceLiquido: r.alcanceLiquido,
    itemsHaberesNoImponibles: c.itemsNoImponibles,
  } as unknown as LiquidacionSueldo;
  const trabajador = {
    id: "t1", nombres: "Juan", apellidos: "Pérez Soto", sexo: "masculino", nacionalidad: "Chilena",
    mutual: "achs", estado: "activo", fechaIngreso: ts(ingreso), ...c.trabajador,
  } as unknown as Trabajador;
  const contrato = { trabajadorId: "t1", estadoContrato: "vigente", fechaInicio: ts(ingreso), codigoPrevired: "01", jornadaTipo: c.jornada ?? "ordinaria" };
  const fuente: FuenteDatosPrevired = {
    listLiquidacionesPorPeriodo: async () => [liq],
    listTrabajadores: async () => [trabajador],
    listContratos: async <T,>() => [contrato] as unknown as T[],
    listProyectos: async () => [],
    getCajaCompensacion: async () => c.caja,
  };
  const archivo = await PreviredService.generarArchivoCSV("o", periodo, fuente, UF);
  const campos = archivo.csv.split(";");
  return { archivo, liq, campos, campo: (n: number) => campos[n - 1] };
}

/** El total del archivo = suma de sus campos = cuenta por pagar de la liquidación = pantalla. */
function cuadra(g: Awaited<ReturnType<typeof generar>>) {
  const total = g.archivo.totalCotizacionesPrevisionales;
  const deLaFila = CAMPOS_COTIZACION_V101.reduce((s, n) => s + Number(g.campo(n)), 0);
  const cxp = montosDeLiquidacion(g.liq);
  const pantalla = totalizarFilasPrevisionales(filasPrevisionalesDesdeLiquidaciones([g.liq], UF));
  expect(deLaFila).toBe(total);
  expect(cxp.previredTrabajador + cxp.previredEmpleador).toBe(total);
  expect(pantalla.totalAPagar).toBe(total);
  return total;
}

describe("indefinido, sueldo $1.500.000, diciembre 2026", () => {
  // Imponible 1.719.115. Cuenta individual 1.719 · rentabilidad protegida 15.472 ·
  // seguro social 42.978 (SIS 30.772 + expectativa de vida 12.206) = 60.169.
  // Mutual 2,63 % = 45.213 · cesantía empleador 2,4 % = 41.259.
  it("las 105 posiciones, una por una", async () => {
    const g = await generar();
    const esperado: Record<number, string> = {
      1: "12345678", 2: "5", 3: "Pérez", 4: "Soto", 5: "Juan", 6: "M", 7: "0", 8: "01", 9: "122026", 10: "122026",
      11: "AFP", 12: "0", 13: "30", 14: "00", 15: "0", 16: "", 17: "", 18: "D", 25: "",
      26: "05", 27: "1719115", 28: "195463", 29: "30772",
      32: "00,00", 34: "00", 35: "", 36: "", 37: "", 38: "00,00", 40: "000", 41: "", 45: "000", 46: "",
      51: "", 52: "", 53: "", 54: "", 56: "", 57: "", 58: "00", 61: "00", 62: "0000", 63: "00,00",
      64: "1719115", 67: "0000", 68: "00,00", 70: "120338", 75: "07", 76: "", 78: "1", 83: "00",
      93: "1", 94: "12206", 95: "15472", 96: "01", 97: "1719115", 98: "45213",
      100: "1719115", 101: "10315", 102: "41259", 104: "", 105: "",
    };
    expect(g.campos).toHaveLength(105);
    g.campos.forEach((valor, i) => expect(valor, `campo ${i + 1}`).toBe(esperado[i + 1] ?? "0"));
    expect(g.archivo.incompletos).toEqual([]);
  });

  it("el total es $471.038 y calza con la cuenta por pagar y la pantalla", async () => {
    // Trabajador 193.744 + 120.338 + 10.315 = 324.397; empleador 60.169 + 45.213 + 41.259 = 146.641.
    expect(cuadra(await generar())).toBe(471_038);
  });
});

describe("otros contratos y topes", () => {
  it("plazo fijo: el trabajador no cotiza cesantía y el empleador paga 3 %", async () => {
    const g = await generar({ tipoContrato: "plazo_fijo" });
    expect([g.campo(101), g.campo(102)]).toEqual(["0", "51573"]);
    cuadra(g);
  });

  it("11 años o más: trabajador 0 y empleador 0,8 %", async () => {
    const g = await generar({ ingreso: "2015-03-01" });
    expect([g.campo(101), g.campo(102)]).toEqual(["0", "13753"]);
    cuadra(g);
  });

  it("sobre el tope: AFP y salud sobre 90 UF, cesantía sobre el total (bajo 135,2 UF)", async () => {
    const g = await generar({ sueldoBase: 5_000_000 });
    // 90 × 41.678,5 = 3.751.065. Campo 28: 422.745 + 3.751.
    expect([g.campo(27), g.campo(64), g.campo(97), g.campo(100)]).toEqual(["3751065", "3751065", "3751065", "5219115"]);
    expect(g.campo(28)).toBe("426496");
    cuadra(g);
  });

  it("jornada parcial: campo 93 = 2", async () => {
    const g = await generar({ jornada: "parcial", sueldoBase: 600_000 });
    expect(g.campo(93)).toBe("2");
    cuadra(g);
  });

  it("empresa con Caja Los Andes: el 7 % se reparte y el total no cambia", async () => {
    const g = await generar({ caja: "los_andes" });
    // 4,2 % = 72.203; 120.338 − 72.203 = 48.135.
    expect([g.campo(70), g.campo(83), g.campo(84), g.campo(90)]).toEqual(["48135", "01", "1719115", "72203"]);
    expect(cuadra(g)).toBe(471_038);
  });

  it("ISL: la cotización de accidentes va en el campo 71", async () => {
    const g = await generar({ trabajador: { mutual: "isl" } });
    expect([g.campo(71), g.campo(96), g.campo(98)]).toEqual(["45213", "00", "0"]);
    expect(cuadra(g)).toBe(471_038);
  });
});

describe("lo que falta se dice, no se inventa", () => {
  it("licencia médica: marca al trabajador y deja en blanco la RIMA y el movimiento", async () => {
    const g = await generar({ dias: 20, licencia: 10 });
    expect([g.campo(13), g.campo(15), g.campo(92)]).toEqual(["20", "", ""]);
    expect(g.archivo.incompletos).toHaveLength(1);
    expect(g.archivo.incompletos[0]).toMatchObject({ nombre: "Juan Pérez Soto", rut: "12.345.678-5" });
    expect(g.archivo.incompletos[0].motivos.join(" ")).toMatch(/10 día\(s\) de licencia.*RIMA/);
    cuadra(g);
  });

  it("Isapre: reparte 7 % y adicional, y pide cuál es", async () => {
    const g = await generar({ salud: "isapre", planUF: 4 });
    // 4 UF = 166.714; 7 % = 120.338; adicional 46.376.
    expect([g.campo(70), g.campo(75), g.campo(80), g.campo(81)]).toEqual(["0", "", "120338", "46376"]);
    expect(g.archivo.incompletos[0].motivos.join(" ")).toContain("Isapre");
    cuadra(g);
  });

  it("cargas, 65 años y trabajo pesado también se avisan", async () => {
    const g = await generar({
      trabajador: { asignacionFamiliar: { tramo: "B", numeroCargas: 2 }, trabajoPesado: true, fechaNacimiento: ts("1960-05-01") },
    });
    const motivos = g.archivo.incompletos[0].motivos.join(" ");
    for (const t of ["cargas", "65 años", "trabajo pesado"]) expect(motivos).toContain(t);
    expect([g.campo(18), g.campo(19), g.campo(22)]).toEqual(["B", "2", "0"]);
    expect(motivos).toContain("no trae la asignación");
  });

  it("con la asignación pagada en la liquidación, el aviso dice el monto a declarar (mismo tramo y cargas)", async () => {
    const g = await generar({
      trabajador: { asignacionFamiliar: { tramo: "B", numeroCargas: 2 } },
      itemsNoImponibles: [{ id: "asig-familiar-t1", concepto: "Asignación Familiar", tipo: "haber_no_imponible", monto: 27_740 }],
    });
    const motivos = g.archivo.incompletos[0].motivos.join(" ");
    expect(motivos).toContain("tramo B, 2");
    expect(motivos).toContain("27.740");
    expect([g.campo(18), g.campo(19)]).toEqual(["B", "2"]);
  });
});

describe("remuneraciones anteriores a agosto 2026: no cambian", () => {
  it("julio 2026 sale igual que antes, y avisa que la reforma va aparte", async () => {
    const g = await generar({ periodo: "2026-07" });
    const antes: Record<number, string> = {
      1: "12345678", 2: "5", 3: "Pérez", 4: "Soto", 5: "Juan", 6: "M", 7: "0", 8: "01", 9: "072026", 10: "072026",
      11: "AFP", 12: "0", 13: "30", 26: "05", 27: "1719115", 28: "193744", 29: "30600", 75: "07", 77: "1719115",
      80: "120338", 93: "1", 96: "01", 97: "1719115", 98: "45213", 100: "1719115", 101: "10315", 102: "41259",
    };
    g.campos.forEach((valor, i) => expect(valor, `campo ${i + 1}`).toBe(antes[i + 1] ?? ""));
    // 193.744 + 120.338 + 10.315 + 30.600 + 45.213 + 41.259
    expect(g.archivo.totalCotizacionesPrevisionales).toBe(441_469);
    expect(g.archivo.advertencias.join(" ")).toContain("declárala aparte");
    expect(g.archivo.incompletos).toEqual([]);
  });
});
