import { describe, expect, it } from "vitest";
import {
  avanceParaEstado,
  calcularResumenPlanSemanal,
  siguienteEstadoMovil,
} from "@/lib/domain/lean/ppc";
import type { EstadoTarjetaLean } from "@/types/leanTypes";

// Semana en curso de las pruebas: lunes 2026-06-15 a domingo 2026-06-21.
const HOY = "2026-06-17";
const tarjeta = (estado: EstadoTarjetaLean, fechaFinPropuesta = "2026-06-19") => ({ estado, fechaFinPropuesta });

describe("resumen del plan semanal", () => {
  // Criterio cambiado (auditoría obra.md, arreglo 7): antes el PPC se dividía
  // por TODO el tablero y un tablero vacío daba 0 %. Ahora es el de la semana en
  // curso (misma regla que el reporte semanal) y sin compromisos es null («—»).
  it("cuenta cada columna y calcula el PPC sobre lo comprometido en la semana", () => {
    const resumen = calcularResumenPlanSemanal(
      [
        tarjeta("TERMINADA"),
        tarjeta("TERMINADA"),
        tarjeta("EN_CURSO"),
        tarjeta("BLOQUEADA"),
        tarjeta("POR_HACER"),
      ],
      HOY,
    );

    expect(resumen).toEqual({
      total: 5,
      terminadas: 2,
      enCurso: 1,
      bloqueadas: 1,
      porHacer: 1,
      comprometidasSemana: 5,
      cumplidasSemana: 2,
      ppc: 40,
    });
  });

  it("redondea el PPC al entero y no inventa un valor sin compromisos en la semana", () => {
    expect(
      calcularResumenPlanSemanal(
        [tarjeta("TERMINADA"), tarjeta("TERMINADA"), tarjeta("POR_HACER")],
        HOY,
      ).ppc,
    ).toBe(67);
    expect(calcularResumenPlanSemanal([], HOY).ppc).toBeNull();
  });

  it("solo cuentan las tarjetas con término en la semana en curso; los contadores siguen siendo del tablero", () => {
    const resumen = calcularResumenPlanSemanal(
      [
        tarjeta("TERMINADA", "2026-06-15"), // lunes: entra
        tarjeta("POR_HACER", "2026-06-21"), // domingo: entra
        tarjeta("TERMINADA", "2026-06-08"), // semana pasada: no entra
        tarjeta("BLOQUEADA", "2026-06-24"), // semana próxima: no entra
        tarjeta("EN_CURSO", ""), // sin fecha: no entra
      ],
      HOY,
    );
    expect(resumen).toMatchObject({ comprometidasSemana: 2, cumplidasSemana: 1, ppc: 50, bloqueadas: 1, enCurso: 1 });
  });

  it("con tarjetas pero ninguna comprometida esta semana el PPC es null, no 0 %", () => {
    expect(calcularResumenPlanSemanal([tarjeta("POR_HACER", "2026-07-30")], HOY).ppc).toBeNull();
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
