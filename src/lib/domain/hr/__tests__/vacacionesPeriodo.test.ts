import { describe, it, expect } from "vitest";
import { diasFeriadoEnPeriodo } from "../vacacionesPeriodo";

const base = { trabajadorId: "t1", estado: "Aprobado", tipo: "Vacaciones" };

describe("diasFeriadoEnPeriodo", () => {
  it("cuenta los días de calendario de una solicitud dentro del mes", () => {
    const sol = [{ ...base, fechaInicio: "2026-08-10", fechaFin: "2026-08-14" }];
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-08")).toBe(5);
  });

  it("una solicitud que cruza de mes se reparte entre ambos meses", () => {
    const sol = [{ ...base, fechaInicio: "2026-08-25", fechaFin: "2026-09-10" }];
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-08")).toBe(7); // 25..31
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-09")).toBe(10); // 1..10
  });

  it("no corre un día por zona horaria: fin el día 1 sigue dentro del mes", () => {
    const sol = [{ ...base, fechaInicio: "2026-08-28", fechaFin: "2026-09-01" }];
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-09")).toBe(1);
  });

  it("ignora otros trabajadores, no aprobadas y otros tipos de permiso", () => {
    const sol = [
      { ...base, trabajadorId: "t2", fechaInicio: "2026-08-03", fechaFin: "2026-08-07" },
      { ...base, estado: "Pendiente", fechaInicio: "2026-08-03", fechaFin: "2026-08-07" },
      { ...base, estado: "Rechazado", fechaInicio: "2026-08-03", fechaFin: "2026-08-07" },
      { ...base, tipo: "Permiso", fechaInicio: "2026-08-03", fechaFin: "2026-08-07" },
    ];
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-08")).toBe(0);
  });

  it("no cuenta dos veces los días cubiertos por solicitudes superpuestas", () => {
    const sol = [
      { ...base, fechaInicio: "2026-08-03", fechaFin: "2026-08-07" },
      { ...base, fechaInicio: "2026-08-05", fechaFin: "2026-08-10" },
    ];
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-08")).toBe(8);
  });

  it("período inválido, fechas ausentes o rango invertido dan 0", () => {
    const sol = [{ ...base, fechaInicio: "2026-08-03", fechaFin: "2026-08-07" }];
    expect(diasFeriadoEnPeriodo(sol, "t1", "2026-13")).toBe(0);
    expect(diasFeriadoEnPeriodo(sol, "t1", "")).toBe(0);
    expect(diasFeriadoEnPeriodo([{ ...base }], "t1", "2026-08")).toBe(0);
    expect(diasFeriadoEnPeriodo([{ ...base, fechaInicio: "2026-08-10", fechaFin: "2026-08-01" }], "t1", "2026-08")).toBe(0);
  });
});
