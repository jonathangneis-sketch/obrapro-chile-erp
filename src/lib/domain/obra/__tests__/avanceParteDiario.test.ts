import { describe, expect, it } from "vitest";
import {
  calcularAvancePctDesdeMetrado,
  calcularDeltasAvanceParteDiario,
} from "@/lib/domain/obra/avanceParteDiario";

describe("calcularDeltasAvanceParteDiario", () => {
  it("no produce delta al guardar de nuevo las mismas cantidades", () => {
    const avanceGuardado = [{ partidaId: "p1", cantidadHoy: 5 }];

    expect(
      calcularDeltasAvanceParteDiario(avanceGuardado, avanceGuardado),
    ).toEqual([]);
  });

  it("resta dos unidades del acumulado cuando el día cambia de cinco a tres", () => {
    expect(
      calcularDeltasAvanceParteDiario(
        [{ partidaId: "p1", cantidadHoy: 5 }],
        [{ partidaId: "p1", cantidadHoy: 3 }],
      ),
    ).toEqual([{ partidaId: "p1", delta: -2 }]);
  });

  it("emite delta negativo al eliminar una línea del parte", () => {
    expect(
      calcularDeltasAvanceParteDiario(
        [{ partidaId: "p1", cantidadHoy: 4 }],
        [],
      ),
    ).toEqual([{ partidaId: "p1", delta: -4 }]);
  });

  it("rechaza cantidades negativas o no finitas", () => {
    expect(() =>
      calcularDeltasAvanceParteDiario(
        [],
        [{ partidaId: "p1", cantidadHoy: Number.NaN }],
      ),
    ).toThrow("cantidadHoy debe ser finita y mayor o igual a cero");
  });
});

describe("calcularAvancePctDesdeMetrado", () => {
  it("deriva el porcentaje de avance del metrado acumulado", () => {
    expect(calcularAvancePctDesdeMetrado(25, 100)).toBe(25);
    expect(calcularAvancePctDesdeMetrado(1, 3)).toBeCloseTo(33.3333, 3);
  });

  it("acota el porcentaje entre 0 y 100", () => {
    expect(calcularAvancePctDesdeMetrado(150, 100)).toBe(100);
    expect(calcularAvancePctDesdeMetrado(-5, 100)).toBe(0);
  });

  it("no inventa un porcentaje si la cantidad de contrato no permite dividir", () => {
    expect(calcularAvancePctDesdeMetrado(10, 0)).toBeNull();
    expect(calcularAvancePctDesdeMetrado(10, -3)).toBeNull();
    expect(calcularAvancePctDesdeMetrado(Number.NaN, 100)).toBeNull();
    expect(calcularAvancePctDesdeMetrado(10, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
