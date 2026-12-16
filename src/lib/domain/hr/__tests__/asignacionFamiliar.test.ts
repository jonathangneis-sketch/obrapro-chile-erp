import { describe, it, expect } from "vitest";
import {
  REAJUSTE_AF_PENDIENTE,
  TABLAS_ASIGNACION_FAMILIAR,
  calcularAsignacionFamiliar,
  resolverTablaAF,
  tramoAFPorRenta,
} from "../asignacionFamiliar";

describe("tabla de asignación familiar vigente (Previred, rem. nov-2026)", () => {
  it("coincide con los montos y topes publicados", () => {
    const t = TABLAS_ASIGNACION_FAMILIAR[0];
    expect([t.montoA, t.montoB, t.montoC]).toEqual([22_601, 13_870, 4_382]);
    expect([t.limiteA, t.limiteB, t.limiteC]).toEqual([649_039, 947_990, 1_478_539]);
  });
});

describe("resolverTablaAF", () => {
  it("vigente en los períodos cubiertos por el decreto", () => {
    expect(resolverTablaAF("2026-05").estado).toBe("vigente");
    expect(resolverTablaAF("2026-12").estado).toBe("vigente");
  });

  it("enero 2027 en adelante: avisa que falta el decreto en vez de usar el valor viejo en silencio", () => {
    expect(REAJUSTE_AF_PENDIENTE.desdePeriodo).toBe("2027-01");
    const r = resolverTablaAF("2027-01");
    expect(r.estado).toBe("pendiente_decreto");
    expect(r.tabla).not.toBeNull();
    expect(resolverTablaAF("2027-06").estado).toBe("pendiente_decreto");
  });

  it("antes de la primera tabla cargada o con período inválido no hay tabla", () => {
    expect(resolverTablaAF("2026-04")).toEqual({ tabla: null, estado: "sin_tabla" });
    expect(resolverTablaAF("2026-4")).toEqual({ tabla: null, estado: "sin_tabla" });
    expect(resolverTablaAF("")).toEqual({ tabla: null, estado: "sin_tabla" });
  });
});

describe("tramoAFPorRenta — límites inclusivos", () => {
  it("separa los tramos exactamente en el tope", () => {
    expect(tramoAFPorRenta(0, "2026-12")).toBe("A");
    expect(tramoAFPorRenta(649_039, "2026-12")).toBe("A");
    expect(tramoAFPorRenta(649_040, "2026-12")).toBe("B");
    expect(tramoAFPorRenta(947_990, "2026-12")).toBe("B");
    expect(tramoAFPorRenta(947_991, "2026-12")).toBe("C");
    expect(tramoAFPorRenta(1_478_539, "2026-12")).toBe("C");
    expect(tramoAFPorRenta(1_478_540, "2026-12")).toBe("D");
  });

  it("rentas inválidas o sin tabla devuelven null", () => {
    expect(tramoAFPorRenta(-1, "2026-12")).toBeNull();
    expect(tramoAFPorRenta(Number.NaN, "2026-12")).toBeNull();
    expect(tramoAFPorRenta(500_000, "2026-01")).toBeNull();
  });
});

describe("calcularAsignacionFamiliar", () => {
  it("multiplica el monto del tramo por las cargas", () => {
    expect(calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 600_000, cargas: 3 })).toEqual({
      tramo: "A",
      montoPorCarga: 22_601,
      cargas: 3,
      monto: 67_803,
      estado: "vigente",
    });
    expect(calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 900_000, cargas: 2 }).monto).toBe(27_740);
    expect(calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 1_400_000, cargas: 4 }).monto).toBe(17_528);
  });

  it("tramo D no tiene derecho", () => {
    const r = calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 2_000_000, cargas: 5 });
    expect(r.tramo).toBe("D");
    expect(r.monto).toBe(0);
  });

  it("cargas negativas, fraccionarias o NaN se normalizan", () => {
    expect(calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 600_000, cargas: -2 }).monto).toBe(0);
    expect(calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 600_000, cargas: 2.9 }).cargas).toBe(2);
    expect(calcularAsignacionFamiliar({ periodo: "2026-12", rentaMensual: 600_000, cargas: Number.NaN }).cargas).toBe(0);
  });

  it("en enero 2027 calcula con la tabla anterior pero marca pendiente_decreto", () => {
    const r = calcularAsignacionFamiliar({ periodo: "2027-01", rentaMensual: 600_000, cargas: 1 });
    expect(r.estado).toBe("pendiente_decreto");
    expect(r.monto).toBe(22_601);
  });

  it("sin tabla devuelve monto 0 y estado sin_tabla", () => {
    const r = calcularAsignacionFamiliar({ periodo: "2025-01", rentaMensual: 600_000, cargas: 2 });
    expect(r).toMatchObject({ tramo: null, monto: 0, estado: "sin_tabla" });
  });
});
