import { describe, expect, it } from "vitest";
import {
  avanceParaEstado,
  calcularResumenPlanSemanal,
  siguienteEstadoMovil,
} from "@/lib/domain/lean/ppc";
import type { EstadoTarjetaLean } from "@/types/leanTypes";

const tarjeta = (estado: EstadoTarjetaLean) => ({ estado });

describe("resumen del plan semanal", () => {
  it("cuenta cada columna y calcula el PPC sobre el total comprometido", () => {
    const resumen = calcularResumenPlanSemanal([
      tarjeta("TERMINADA"),
      tarjeta("TERMINADA"),
      tarjeta("EN_CURSO"),
      tarjeta("BLOQUEADA"),
      tarjeta("POR_HACER"),
    ]);

    expect(resumen).toEqual({
      total: 5,
      terminadas: 2,
      enCurso: 1,
      bloqueadas: 1,
      porHacer: 1,
      ppc: 40,
    });
  });

  it("redondea el PPC al entero y no inventa un valor con tablero vacío", () => {
    expect(
      calcularResumenPlanSemanal([
        tarjeta("TERMINADA"),
        tarjeta("TERMINADA"),
        tarjeta("POR_HACER"),
      ]).ppc,
    ).toBe(67);
    expect(calcularResumenPlanSemanal([]).ppc).toBe(0);
  });

  it("mapea el avance de cada estado sin dejarlo en el componente", () => {
    expect(avanceParaEstado("TERMINADA")).toBe(100);
    expect(avanceParaEstado("EN_CURSO")).toBe(50);
    expect(avanceParaEstado("BLOQUEADA")).toBe(0);
    expect(avanceParaEstado("POR_HACER")).toBe(0);
  });

  it("en móvil avanza de a un estado y desbloquea sin cerrar la tarea", () => {
    expect(siguienteEstadoMovil("POR_HACER")).toBe("EN_CURSO");
    expect(siguienteEstadoMovil("EN_CURSO")).toBe("TERMINADA");
    expect(siguienteEstadoMovil("BLOQUEADA")).toBe("POR_HACER");
    expect(siguienteEstadoMovil("TERMINADA")).toBe("TERMINADA");
  });
});
