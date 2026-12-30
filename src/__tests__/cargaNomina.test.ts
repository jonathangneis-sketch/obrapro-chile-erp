/**
 * Carga masiva de trabajadores — reglas que sostienen la nómina.
 *
 * La nómina es la base de todo: asistencia, liquidaciones, costos de mano de
 * obra y estados de pago dependen de ella. Un RUT mal cargado o duplicado no es
 * un typo, es una persona mal registrada en un sistema que va a emitir
 * liquidaciones.
 */

import { describe, it, expect } from "vitest";
import {
  normalizarRut,
  planearCargaNómina,
  type MapeoNómina,
} from "@/lib/rrhh/planNomina";

const MAPEO: MapeoNómina = {
  rut: "rut",
  nombres: "nombres",
  apellidos: "apellidos",
  cargo: "cargo",
  tipoContrato: "tipo",
  fechaIngreso: "ingreso",
  sueldoBase: "sueldo",
  afp: "afp",
  prevision: "prevision",
  mutual: "mutual",
};

const HOY = new Date("2026-10-19T00:00:00Z");

const fila = (over: Record<string, unknown> = {}) => ({
  rut: "12.345.678-5",
  nombres: "Juan",
  apellidos: "Pérez",
  cargo: "Maestro",
  tipo: "indefinido",
  ingreso: "2024-01-15",
  sueldo: "450.000",
  afp: "AFP Habitat",
  prevision: "fonasa",
  mutual: "achs",
  ...over,
});

describe("normalizarRut", () => {
  it("normaliza los formatos que llegan desde Excel", () => {
    expect(normalizarRut("12.345.678-5")).toBe("12345678-5");
    expect(normalizarRut("123456785")).toBe("12345678-5");
    expect(normalizarRut("12345678-5")).toBe("12345678-5");
    expect(normalizarRut(" 12 345 678 9 ")).toBe("12345678-9");
  });

  it("quita ceros a la izquierda sin comerse el cuerpo", () => {
    expect(normalizarRut("00123456-7")).toBe("123456-7");
  });
});

describe("planearCargaNómina", () => {
  it("carga una fila válida", () => {
    const plan = planearCargaNómina([fila()], MAPEO, new Set(), HOY);
    expect(plan.aCrear).toHaveLength(1);
    expect(plan.errores).toHaveLength(0);
    const t = plan.aCrear[0];
    expect(t.rut).toBe("12345678-5");
    expect(t.sueldoBase).toBe(450000);
    expect(t.prevision).toBe("fonasa");
    expect(t.mutual).toBe("achs");
  });

  it("RECHAZA un RUT con dígito verificador inválido — no lo adivina", () => {
    // 12345678-5 es el RUT válido de esta cifra; el -9 no valida.
    const plan = planearCargaNómina(
      [fila({ rut: "12.345.678-9" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("rut");
    expect(plan.errores[0].mensaje).toContain("dígito verificador");
  });

  it("es idempotente: no duplica a alguien que ya está en la organización", () => {
    const plan = planearCargaNómina(
      [fila()],
      MAPEO,
      new Set(["12345678-5"]),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.yaExistentes).toEqual(["12345678-5"]);
    // No es un error: la persona ya existe, no hay nada que arreglar.
    expect(plan.errores).toHaveLength(0);
  });

  it("no duplica dentro del mismo archivo", () => {
    const plan = planearCargaNómina(
      [fila(), fila({ nombres: "Otro" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(1);
    expect(plan.yaExistentes).toHaveLength(1);
  });

  it("detecta RUT duplicado aunque uno venga con puntos y otro sin ellos", () => {
    const plan = planearCargaNómina(
      [fila({ rut: "12.345.678-5" }), fila({ rut: "123456785" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(1);
  });

  it("acepta la fecha como la guarda Excel en español (DD-MM-AAAA y DD/MM/AAAA)", () => {
    const plan = planearCargaNómina(
      [fila({ ingreso: "15-01-2024" }), fila({ rut: "76.543.210-3", ingreso: "5/3/2023" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.errores).toEqual([]);
    expect(plan.aCrear.map((t) => t.fechaIngreso)).toEqual(["2024-01-15", "2023-03-05"]);
  });

  it("«hoy» es el día de Chile: a las 21:00 de Chile no acepta la fecha de mañana", () => {
    // 2026-10-19T00:30Z son las 21:30 del 18 de octubre en Chile.
    const plan = planearCargaNómina(
      [fila({ ingreso: "2026-10-19" })],
      MAPEO,
      new Set(),
      new Date("2026-10-19T00:30:00Z"),
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0]?.campo).toBe("fechaIngreso");
  });

  it("rechaza una fecha de ingreso futura", () => {
    const plan = planearCargaNómina(
      [fila({ ingreso: "2027-01-01" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("fechaIngreso");
    expect(plan.errores[0].mensaje).toContain("futura");
  });

  it("rechaza una fecha imposible como 2026-02-31", () => {
    const plan = planearCargaNómina(
      [fila({ ingreso: "2026-02-31" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("fechaIngreso");
  });

  it("un sueldo ilegible es ERROR, nunca un 0 silencioso", () => {
    // Un sueldo en 0 significa una liquidación que le paga de menos al worker.
    for (const sueldo of ["a convenir", "", "CLP 450.000"]) {
      const plan = planearCargaNómina(
        [fila({ sueldo })],
        MAPEO,
        new Set(),
        HOY,
      );
      expect(plan.aCrear, `debía rechazar "${sueldo}"`).toHaveLength(0);
      expect(plan.errores[0].campo).toBe("sueldoBase");
    }
  });

  it("lee el sueldo en formato chileno", () => {
    const plan = planearCargaNómina(
      [fila({ sueldo: "1.250.000" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear[0].sueldoBase).toBe(1250000);
  });

  it("rechaza una mutual inventada en vez de dejarla colarse", () => {
    const plan = planearCargaNómina(
      [fila({ mutual: "Casualty" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("mutual");
  });

  it("normaliza una previsión mal escrita en vez de rechazarla", () => {
    // "Fonasa Vida" es como lo escribe la gente. Rechazarlo obligaría al usuario
    // a corregir 200 filas a mano; lo correcto es normalizarlo.
    const plan = planearCargaNómina(
      [fila({ prevision: "Fonasa Vida" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(1);
    expect(plan.aCrear[0].prevision).toBe("fonasa");
  });

  it("rechaza una previsión que no corresponde a ninguna", () => {
    const plan = planearCargaNómina(
      [fila({ prevision: "Banmedica" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("prevision");
  });

  it("tolera variantes razonables de los enums", () => {
    const plan = planearCargaNómina(
      [fila({ tipo: "Indefinido", mutual: "ACHS", prevision: "Fonasa" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(1);
    expect(plan.aCrear[0].tipoContrato).toBe("indefinido");
  });

  it("aplica valores por defecto donde el archivo no dice nada", () => {
    const plan = planearCargaNómina(
      [fila({ tipo: "", prevision: "", mutual: "" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(plan.aCrear).toHaveLength(1);
    expect(plan.aCrear[0].tipoContrato).toBe("indefinido");
    expect(plan.aCrear[0].prevision).toBe("fonasa");
    expect(plan.aCrear[0].mutual).toBe("achs");
  });

  it("reporta el número de línea real del archivo", () => {
    const plan = planearCargaNómina(
      [fila(), fila(), fila({ rut: "no-es-rut" })],
      MAPEO,
      new Set(),
      HOY,
    );
    // La 3ª fila del archivo es la línea 4 (1 = encabezado).
    expect(plan.errores[0].fila).toBe(4);
  });

  it("exige nombre y apellido", () => {
    const sinNombre = planearCargaNómina(
      [fila({ nombres: "" })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(sinNombre.errores[0].campo).toBe("nombres");
    const sinApellido = planearCargaNómina(
      [fila({ apellidos: "  " })],
      MAPEO,
      new Set(),
      HOY,
    );
    expect(sinApellido.errores[0].campo).toBe("apellidos");
  });
});
