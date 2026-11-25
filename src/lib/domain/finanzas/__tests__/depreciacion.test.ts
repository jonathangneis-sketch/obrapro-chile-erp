import { describe, it, expect } from "vitest";
import {
  ACELERADA_VIDA_MINIMA_ANIOS,
  VIDAS_UTILES_SII,
  buscarVidaUtilSii,
  calendarioDepreciacion,
  cuotaDelPeriodo,
  cuotaMensual,
  mesesDeDepreciacion,
  valorDepreciable,
  valorLibroAl,
  type ActivoDepreciable,
} from "../depreciacion";

const suma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

const base: ActivoDepreciable = {
  costo: 1_200_000,
  vidaUtilAnios: 1,
  fechaPuestaEnUso: "2026-01-15",
};

describe("depreciación lineal", () => {
  it("cuota mensual de un activo a 1 año sin residual", () => {
    expect(cuotaMensual(base)).toBe(100_000);
  });

  it("vida en meses equivale a vida en años", () => {
    const porMeses: ActivoDepreciable = { ...base, vidaUtilAnios: undefined, vidaUtilMeses: 12 };
    expect(cuotaMensual(porMeses)).toBe(cuotaMensual(base));
  });

  it("calendario completo: 12 filas, suma exacta y valor libro final 0", () => {
    const filas = calendarioDepreciacion(base, "2030-12");
    expect(filas).toHaveLength(12);
    expect(filas[0].periodo).toBe("2026-01");
    expect(filas[11].periodo).toBe("2026-12");
    expect(suma(filas.map((f) => f.cuota))).toBe(1_200_000);
    expect(filas[11].valorLibro).toBe(0);
  });

  it("redondeo: la última cuota absorbe el residuo y la suma es exacta", () => {
    const activo: ActivoDepreciable = { costo: 1_000_000, vidaUtilAnios: 3, fechaPuestaEnUso: "2026-03-01" };
    expect(cuotaMensual(activo)).toBe(27_777);
    const filas = calendarioDepreciacion(activo, "2040-01");
    expect(filas).toHaveLength(36);
    expect(filas[0].cuota).toBe(27_777);
    expect(filas[34].cuota).toBe(27_777);
    expect(filas[35].cuota).toBe(27_805);
    expect(suma(filas.map((f) => f.cuota))).toBe(1_000_000);
    expect(filas[35].valorLibro).toBe(0);
  });

  it("depreciación acumulada y valor libro son consistentes fila a fila", () => {
    const filas = calendarioDepreciacion(base, "2026-12");
    let acum = 0;
    for (const f of filas) {
      acum += f.cuota;
      expect(f.depreciacionAcumulada).toBe(acum);
      expect(f.valorLibro).toBe(1_200_000 - acum);
    }
  });

  it("una vida de 1 mes deprecia todo en la primera cuota", () => {
    const activo: ActivoDepreciable = { costo: 500_000, vidaUtilMeses: 1, fechaPuestaEnUso: "2026-05" };
    const filas = calendarioDepreciacion(activo, "2026-12");
    expect(filas).toHaveLength(1);
    expect(filas[0].cuota).toBe(500_000);
  });
});

describe("valor residual", () => {
  it("el residual por defecto es 0", () => {
    expect(valorDepreciable(base)).toBe(1_200_000);
  });

  it("deprecia solo costo - residual y el valor libro termina en el residual", () => {
    const activo: ActivoDepreciable = { costo: 1_000_000, valorResidual: 100_000, vidaUtilAnios: 1, fechaPuestaEnUso: "2026-01" };
    expect(valorDepreciable(activo)).toBe(900_000);
    expect(cuotaMensual(activo)).toBe(75_000);
    const filas = calendarioDepreciacion(activo, "2027-12");
    expect(suma(filas.map((f) => f.cuota))).toBe(900_000);
    expect(filas[filas.length - 1].valorLibro).toBe(100_000);
  });

  it("residual mayor que el costo es un error", () => {
    expect(() => cuotaMensual({ ...base, valorResidual: 1_200_001 })).toThrow(/valor residual/);
  });

  it("residual negativo o con decimales es un error", () => {
    expect(() => cuotaMensual({ ...base, valorResidual: -1 })).toThrow(/valor residual/);
    expect(() => cuotaMensual({ ...base, valorResidual: 10.5 })).toThrow(/valor residual/);
  });
});

describe("depreciación acelerada (vida útil / 3)", () => {
  const acelerado: ActivoDepreciable = {
    costo: 9_000_000,
    vidaUtilAnios: 6,
    fechaPuestaEnUso: "2026-01",
    metodo: "acelerada",
    nuevoOImportado: true,
  };

  it("divide la vida útil por 3 y usa el mismo método de cuota", () => {
    expect(mesesDeDepreciacion(acelerado)).toBe(24);
    expect(cuotaMensual(acelerado)).toBe(375_000);
    const filas = calendarioDepreciacion(acelerado, "2040-01");
    expect(filas).toHaveLength(24);
    expect(suma(filas.map((f) => f.cuota))).toBe(9_000_000);
  });

  it("la cuota acelerada es el triple de la normal", () => {
    const normal = { ...acelerado, metodo: "lineal" as const };
    expect(mesesDeDepreciacion(normal)).toBe(72);
    expect(cuotaMensual(acelerado)).toBe(cuotaMensual(normal) * 3);
  });

  it("exige confirmar que el bien es nuevo o importado", () => {
    expect(() => cuotaMensual({ ...acelerado, nuevoOImportado: undefined })).toThrow(/nuevos o importados/);
    expect(() => cuotaMensual({ ...acelerado, nuevoOImportado: false })).toThrow(/nuevos o importados/);
  });

  it("exige la vida útil mínima (3 años) y la acepta justo en el umbral", () => {
    expect(ACELERADA_VIDA_MINIMA_ANIOS.valor).toBe(3);
    expect(ACELERADA_VIDA_MINIMA_ANIOS.verificada).toBe(false);
    expect(() => cuotaMensual({ ...acelerado, vidaUtilAnios: 2 })).toThrow(/al menos 3 años/);
    expect(() => cuotaMensual({ ...acelerado, vidaUtilAnios: undefined, vidaUtilMeses: 35 })).toThrow(/al menos 3 años/);
    expect(mesesDeDepreciacion({ ...acelerado, vidaUtilAnios: 3 })).toBe(12);
  });

  it("permite fijar la vida acelerada de la tabla en meses (truncada a años)", () => {
    // Tabla SII: 80 años normales -> 26 años acelerados (312 meses).
    const edificio: ActivoDepreciable = {
      costo: 312_000_000,
      vidaUtilAnios: 80,
      fechaPuestaEnUso: "2026-01",
      metodo: "acelerada",
      nuevoOImportado: true,
      vidaUtilAceleradaMeses: 312,
    };
    expect(mesesDeDepreciacion(edificio)).toBe(312);
    expect(cuotaMensual(edificio)).toBe(1_000_000);
    expect(mesesDeDepreciacion({ ...edificio, vidaUtilAceleradaMeses: undefined })).toBe(320);
  });

  it("rechaza una vida acelerada mayor que la normal o no entera", () => {
    expect(() => cuotaMensual({ ...acelerado, vidaUtilAceleradaMeses: 73 })).toThrow(/vida útil acelerada/);
    expect(() => cuotaMensual({ ...acelerado, vidaUtilAceleradaMeses: 10.5 })).toThrow(/vida útil acelerada/);
  });
});

describe("primer mes y activo que empieza a mitad de año", () => {
  const activo: ActivoDepreciable = { costo: 1_200_000, vidaUtilAnios: 1, fechaPuestaEnUso: "2026-07-31" };

  it("deprecia mes completo desde el mes de puesta en uso, aunque sea fin de mes", () => {
    const filas = calendarioDepreciacion(activo, "2026-12");
    expect(filas.map((f) => f.periodo)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(filas[0].cuota).toBe(100_000);
    expect(filas[5].depreciacionAcumulada).toBe(600_000);
  });

  it("cruza el cambio de año y termina en junio del año siguiente", () => {
    const filas = calendarioDepreciacion(activo, "2030-01");
    expect(filas).toHaveLength(12);
    expect(filas[6].periodo).toBe("2027-01");
    expect(filas[11].periodo).toBe("2027-06");
  });

  it("antes de la puesta en uso no hay filas y el valor libro es el costo", () => {
    expect(calendarioDepreciacion(activo, "2026-06")).toEqual([]);
    expect(valorLibroAl(activo, "2026-06")).toBe(1_200_000);
    expect(cuotaDelPeriodo(activo, "2026-06")).toBe(0);
  });

  it("acepta la fecha de uso solo con año y mes", () => {
    const filas = calendarioDepreciacion({ ...activo, fechaPuestaEnUso: "2026-07" }, "2026-07");
    expect(filas).toHaveLength(1);
    expect(filas[0].periodo).toBe("2026-07");
  });
});

describe("valorLibroAl", () => {
  it("devuelve el valor libro a mitad de vida y al cierre", () => {
    expect(valorLibroAl(base, "2026-01")).toBe(1_100_000);
    expect(valorLibroAl(base, "2026-06")).toBe(600_000);
    expect(valorLibroAl(base, "2026-12")).toBe(0);
  });

  it("coincide con la fila del calendario en todos los periodos", () => {
    for (const f of calendarioDepreciacion(base, "2026-12")) {
      expect(valorLibroAl(base, f.periodo)).toBe(f.valorLibro);
    }
  });

  it("totalmente depreciado: queda en el residual y la cuota es 0", () => {
    const activo: ActivoDepreciable = { ...base, valorResidual: 200_000 };
    expect(valorLibroAl(activo, "2035-06")).toBe(200_000);
    expect(cuotaDelPeriodo(activo, "2035-06")).toBe(0);
    expect(cuotaDelPeriodo(activo, "2026-01")).toBe(83_333);
  });
});

describe("activo ya depreciado (costo igual al residual)", () => {
  const activo: ActivoDepreciable = { costo: 800_000, valorResidual: 800_000, vidaUtilAnios: 2, fechaPuestaEnUso: "2026-01" };

  it("todas las cuotas son 0 y el valor libro no cambia", () => {
    expect(valorDepreciable(activo)).toBe(0);
    expect(cuotaMensual(activo)).toBe(0);
    const filas = calendarioDepreciacion(activo, "2028-12");
    expect(filas).toHaveLength(24);
    expect(filas.every((f) => f.cuota === 0 && f.valorLibro === 800_000)).toBe(true);
  });
});

describe("baja anticipada", () => {
  const activo: ActivoDepreciable = {
    costo: 1_200_000,
    vidaUtilAnios: 10,
    fechaPuestaEnUso: "2026-01-10",
    fechaBaja: "2026-06-30",
  };

  it("el calendario termina en el mes de la baja (mes completo) sin ajustar cuotas", () => {
    expect(cuotaMensual(activo)).toBe(10_000);
    const filas = calendarioDepreciacion(activo, "2040-12");
    expect(filas).toHaveLength(6);
    expect(filas[5].periodo).toBe("2026-06");
    expect(filas[5].cuota).toBe(10_000);
    expect(filas[5].depreciacionAcumulada).toBe(60_000);
    expect(filas[5].valorLibro).toBe(1_140_000);
  });

  it("después de la baja el valor libro es 0 y la cuota es 0", () => {
    expect(valorLibroAl(activo, "2026-06")).toBe(1_140_000);
    expect(valorLibroAl(activo, "2026-07")).toBe(0);
    expect(cuotaDelPeriodo(activo, "2026-07")).toBe(0);
  });

  it("baja en el mismo mes de puesta en uso: una sola cuota", () => {
    const filas = calendarioDepreciacion({ ...activo, fechaBaja: "2026-01-31" }, "2030-01");
    expect(filas).toHaveLength(1);
  });

  it("baja posterior al fin de la vida útil no altera el calendario", () => {
    const corto: ActivoDepreciable = { ...base, fechaBaja: "2030-01-01" };
    expect(calendarioDepreciacion(corto, "2031-01")).toHaveLength(12);
    expect(valorLibroAl(corto, "2029-12")).toBe(0);
    expect(valorLibroAl(corto, "2030-02")).toBe(0);
  });

  it("baja anterior a la puesta en uso es un error", () => {
    expect(() => cuotaMensual({ ...activo, fechaBaja: "2025-12-31" })).toThrow(/baja/);
  });
});

describe("entradas inválidas", () => {
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("vida útil en años = %s", (v) => {
    expect(() => cuotaMensual({ ...base, vidaUtilAnios: v })).toThrow(/vida útil/);
  });

  it.each([0, -12, Number.NaN])("vida útil en meses = %s", (v) => {
    expect(() => cuotaMensual({ ...base, vidaUtilAnios: undefined, vidaUtilMeses: v })).toThrow(/vida útil/);
  });

  it("vida útil en meses no entera y años que no son meses enteros", () => {
    expect(() => cuotaMensual({ ...base, vidaUtilAnios: undefined, vidaUtilMeses: 12.5 })).toThrow(/entero/);
    expect(() => cuotaMensual({ ...base, vidaUtilAnios: 1.01 })).toThrow(/entero de meses/);
  });

  it("vida útil ausente o informada dos veces", () => {
    expect(() => cuotaMensual({ ...base, vidaUtilAnios: undefined })).toThrow(/Falta la vida útil/);
    expect(() => cuotaMensual({ ...base, vidaUtilMeses: 12 })).toThrow(/no ambas/);
  });

  it.each([0, -100, Number.NaN])("costo = %s", (c) => {
    expect(() => cuotaMensual({ ...base, costo: c })).toThrow(/costo/);
  });

  it("costo con decimales", () => {
    expect(() => cuotaMensual({ ...base, costo: 1000.5 })).toThrow(/entero/);
  });

  it.each(["2026-13", "2026-00", "26-01", "enero 2026", "2026-02-30", ""])("fecha de uso inválida «%s»", (f) => {
    expect(() => cuotaMensual({ ...base, fechaPuestaEnUso: f })).toThrow(/Fecha de puesta en uso/);
  });

  it("periodo «hasta» y periodo de consulta inválidos", () => {
    expect(() => calendarioDepreciacion(base, "diciembre")).toThrow(/Periodo/);
    expect(() => valorLibroAl(base, "2026-14")).toThrow(/Periodo/);
  });

  it("método desconocido", () => {
    expect(() => cuotaMensual({ ...base, metodo: "saldo-decreciente" as never })).toThrow(/Método/);
  });
});

describe("determinismo y no mutación", () => {
  it("misma entrada produce la misma salida y no modifica el activo", () => {
    const activo: ActivoDepreciable = Object.freeze({
      costo: 7_654_321,
      valorResidual: 54_321,
      vidaUtilAnios: 7,
      fechaPuestaEnUso: "2026-04-17",
    });
    const a = calendarioDepreciacion(activo, "2040-01");
    const b = calendarioDepreciacion(activo, "2040-01");
    expect(a).toEqual(b);
    expect(cuotaMensual(activo)).toBe(cuotaMensual(activo));
    expect(valorLibroAl(activo, "2030-03")).toBe(valorLibroAl(activo, "2030-03"));
  });
});

describe("propiedades (casos pseudoaleatorios deterministas)", () => {
  // Generador congruencial lineal con semilla fija: reproducible.
  function generador(semilla: number) {
    let s = semilla;
    return (maximo: number) => {
      s = (s * 1_664_525 + 1_013_904_223) % 4_294_967_296;
      return s % maximo;
    };
  }

  it("la suma de cuotas nunca supera el valor depreciable y el libro nunca baja del residual", () => {
    const azar = generador(20_261_125);
    for (let n = 0; n < 300; n++) {
      const costo = 1 + azar(500_000_000);
      const valorResidual = azar(costo + 1);
      const meses = 1 + azar(240);
      const acelerada = meses >= 36 && azar(2) === 1;
      const activo: ActivoDepreciable = {
        costo,
        valorResidual,
        vidaUtilMeses: meses,
        fechaPuestaEnUso: `${2020 + azar(8)}-${String(1 + azar(12)).padStart(2, "0")}-15`,
        ...(acelerada ? { metodo: "acelerada" as const, nuevoOImportado: true } : {}),
        ...(azar(3) === 0 ? { fechaBaja: "2040-06-01" } : {}),
      };
      const filas = calendarioDepreciacion(activo, "2100-12");
      const depreciable = costo - valorResidual;
      let previo = 0;
      let acum = 0;
      for (const f of filas) {
        acum += f.cuota;
        expect(Number.isInteger(f.cuota)).toBe(true);
        expect(f.cuota).toBeGreaterThanOrEqual(0);
        expect(acum).toBeLessThanOrEqual(depreciable);
        expect(f.depreciacionAcumulada).toBe(acum);
        expect(f.depreciacionAcumulada).toBeGreaterThanOrEqual(previo);
        expect(f.valorLibro).toBeGreaterThanOrEqual(valorResidual);
        expect(f.valorLibro).toBeLessThanOrEqual(costo);
        previo = f.depreciacionAcumulada;
      }
      if (activo.fechaBaja === undefined) {
        expect(acum).toBe(depreciable);
        expect(filas[filas.length - 1].valorLibro).toBe(valorResidual);
      }
    }
  });
});

describe("tabla VIDAS_UTILES_SII", () => {
  it("cada entrada tiene categoría, vida entera positiva, fuente y bandera de verificación", () => {
    expect(VIDAS_UTILES_SII.length).toBeGreaterThan(0);
    for (const v of VIDAS_UTILES_SII) {
      expect(v.categoria.length).toBeGreaterThan(0);
      expect(Number.isInteger(v.vidaUtilNormalAnios)).toBe(true);
      expect(v.vidaUtilNormalAnios).toBeGreaterThan(0);
      expect(v.fuente.length).toBeGreaterThan(0);
      expect(typeof v.verificada).toBe("boolean");
    }
  });

  it("toda entrada verificada cita sii.cl y la Res. Ex. N°43", () => {
    for (const v of VIDAS_UTILES_SII.filter((x) => x.verificada)) {
      expect(v.fuente).toContain("sii.cl");
      expect(v.fuente).toContain("N°43");
    }
  });

  it("las categorías no se repiten", () => {
    const nombres = VIDAS_UTILES_SII.map((v) => v.categoria);
    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it("la vida acelerada de la tabla coincide con floor(normal / 3)", () => {
    for (const v of VIDAS_UTILES_SII) {
      if (v.vidaUtilAceleradaTablaAnios !== undefined) {
        expect(v.vidaUtilAceleradaTablaAnios).toBe(Math.floor(v.vidaUtilNormalAnios / 3));
      }
    }
  });

  it("cifras clave de la sección A", () => {
    const vida = (texto: string) => buscarVidaUtilSii(texto)[0]?.vidaUtilNormalAnios;
    expect(vida("Automóviles")).toBe(7);
    expect(vida("Maquinarias y equipos en general")).toBe(15);
    expect(vida("Sistemas computacionales")).toBe(6);
    expect(vida("Muebles y enseres")).toBe(7);
  });

  it("buscarVidaUtilSii ignora tildes y mayúsculas, y texto vacío no devuelve nada", () => {
    expect(buscarVidaUtilSii("automoviles")).toHaveLength(1);
    expect(buscarVidaUtilSii("   ")).toEqual([]);
    expect(buscarVidaUtilSii("categoria inexistente xyz")).toEqual([]);
  });

  it("una vida de la tabla alimenta el cálculo", () => {
    const [auto] = buscarVidaUtilSii("Automóviles");
    const activo: ActivoDepreciable = {
      costo: 8_400_000,
      vidaUtilAnios: auto.vidaUtilNormalAnios,
      fechaPuestaEnUso: "2026-02-01",
    };
    expect(cuotaMensual(activo)).toBe(100_000);
  });
});
