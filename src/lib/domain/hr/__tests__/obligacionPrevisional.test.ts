import { describe, it, expect, afterEach } from "vitest";
import {
  esLiquidacionDeclarable,
  fechaVencimientoPrevired,
  sumarCotizacionesDeclaradas,
  DIA_VENCIMIENTO_PREVIRED_ELECTRONICO,
} from "../obligacionPrevisional";

describe("esLiquidacionDeclarable", () => {
  it("declara una liquidación emitida", () => {
    expect(esLiquidacionDeclarable({ estado: "emitida" })).toBe(true);
  });

  it("declara una liquidación pagada", () => {
    expect(esLiquidacionDeclarable({ estado: "pagada" })).toBe(true);
  });

  it("NO declara un borrador", () => {
    // El caso que importa: un borrador puede cambiar o no pagarse nunca. Si
    // entrara al archivo se le declararía a Previred una cotización que no
    // existe, y a Finanzas una deuda que quizá no nazca.
    expect(esLiquidacionDeclarable({ estado: "borrador" })).toBe(false);
  });
});

describe("sumarCotizacionesDeclaradas", () => {
  it("suma los conceptos del trabajador y del empleador", () => {
    expect(
      sumarCotizacionesDeclaradas({
        afpTrabajador: 100_000,
        saludTrabajador: 50_000,
        cesantiaTrabajador: 6_000,
        sisEmpleador: 15_000,
        mutualEmpleador: 9_000,
        cesantiaEmpleador: 14_000,
        reformaSinSISEmpleador: 0,
      }),
    ).toBe(194_000);
  });

  it("no olvida el cargo del empleador", () => {
    // Contar solo lo descontado al trabajador subestimaría la deuda con
    // Previred: SIS, mutual y AFC del empleador se pagan por sobre el sueldo.
    const soloTrabajador = sumarCotizacionesDeclaradas({
      afpTrabajador: 100_000,
      saludTrabajador: 50_000,
      cesantiaTrabajador: 6_000,
      sisEmpleador: 0,
      mutualEmpleador: 0,
      cesantiaEmpleador: 0,
        reformaSinSISEmpleador: 0,
    });
    const completo = sumarCotizacionesDeclaradas({
      afpTrabajador: 100_000,
      saludTrabajador: 50_000,
      cesantiaTrabajador: 6_000,
      sisEmpleador: 15_000,
      mutualEmpleador: 9_000,
      cesantiaEmpleador: 14_000,
        reformaSinSISEmpleador: 0,
    });
    expect(completo).toBeGreaterThan(soloTrabajador);
    expect(completo - soloTrabajador).toBe(38_000);
  });

  it("incluye la reforma previsional (Ley 21.735) que declara el archivo", () => {
    // Base $1.000.000, SIS 1,79 %: 1.000 + 7.100 + 9.000 = 17.100 por sobre los 194.000.
    expect(
      sumarCotizacionesDeclaradas({
        afpTrabajador: 100_000,
        saludTrabajador: 50_000,
        cesantiaTrabajador: 6_000,
        sisEmpleador: 15_000,
        mutualEmpleador: 9_000,
        cesantiaEmpleador: 14_000,
        reformaSinSISEmpleador: 17_100,
      }),
    ).toBe(211_100);
  });

  it("devuelve 0 cuando no hay nada que declarar", () => {
    expect(
      sumarCotizacionesDeclaradas({
        afpTrabajador: 0,
        saludTrabajador: 0,
        cesantiaTrabajador: 0,
        sisEmpleador: 0,
        mutualEmpleador: 0,
        cesantiaEmpleador: 0,
        reformaSinSISEmpleador: 0,
      }),
    ).toBe(0);
  });
});

describe("fechaVencimientoPrevired", () => {
  it("vence el 13 del mes siguiente", () => {
    expect(fechaVencimientoPrevired("2026-08")).toBe("2026-09-13");
  });

  it("diciembre vence en enero del año siguiente", () => {
    // El desborde de mes: Date.UTC(2026, 12, 13) debe dar 2027-01-13, no
    // "2026-13-13" ni el mes equivocado.
    expect(fechaVencimientoPrevired("2026-12")).toBe("2027-01-13");
  });

  it("enero vence en febrero del mismo año", () => {
    expect(fechaVencimientoPrevired("2026-01")).toBe("2026-02-13");
  });

  it("noviembre vence en diciembre", () => {
    expect(fechaVencimientoPrevired("2026-11")).toBe("2026-12-13");
  });

  it("usa el día 13 (pago electrónico), no el 10 del plazo general", () => {
    expect(DIA_VENCIMIENTO_PREVIRED_ELECTRONICO).toBe(13);
    expect(fechaVencimientoPrevired("2026-05").endsWith("-13")).toBe(true);
  });

  describe("independencia de zona horaria", () => {
    const TZ_ORIGINAL = process.env.TZ;
    afterEach(() => {
      process.env.TZ = TZ_ORIGINAL;
    });

    it("da el mismo día en Santiago, en UTC y al otro lado de la línea de fecha", () => {
      // El bug clásico: construir la fecha en hora local y formatearla en UTC.
      // En Chile (UTC−3/−4) eso devuelve el día 12 — pasa en un servidor UTC y
      // falla en la máquina que genera el archivo. Mismo error que se corrigió
      // en `lreArchivo.ts`.
      for (const tz of ["America/Santiago", "UTC", "Pacific/Kiritimati", "Pacific/Midway"]) {
        process.env.TZ = tz;
        expect(fechaVencimientoPrevired("2026-08"), `TZ=${tz}`).toBe("2026-09-13");
        expect(fechaVencimientoPrevired("2026-12"), `TZ=${tz}`).toBe("2027-01-13");
      }
    });
  });

  describe("períodos inválidos", () => {
    it("rechaza un período basura en vez de producir Invalid Date", () => {
      // Sin esta guarda, `toISOString()` lanza un RangeError opaco que no
      // dice qué valor lo causó.
      expect(() => fechaVencimientoPrevired("no-es-un-periodo")).toThrow(/inválido/i);
    });

    it("rechaza el mes 13", () => {
      expect(() => fechaVencimientoPrevired("2026-13")).toThrow(/inválido/i);
    });

    it("rechaza el mes 00", () => {
      expect(() => fechaVencimientoPrevired("2026-00")).toThrow(/inválido/i);
    });

    it("rechaza un mes sin cero a la izquierda", () => {
      expect(() => fechaVencimientoPrevired("2026-8")).toThrow(/inválido/i);
    });

    it("rechaza una cadena vacía", () => {
      expect(() => fechaVencimientoPrevired("")).toThrow(/inválido/i);
    });

    it("nombra el valor recibido en el mensaje", () => {
      expect(() => fechaVencimientoPrevired("2026/08")).toThrow(/2026\/08/);
    });
  });
});
