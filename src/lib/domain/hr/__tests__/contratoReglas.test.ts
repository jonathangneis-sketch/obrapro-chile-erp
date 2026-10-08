import { describe, it, expect } from "vitest";
import {
  plazoEscrituracionDias,
  fechaLimiteEscrituracion,
  validarPlazoContrato,
  evaluarPlazoFijo,
  horasDiariasDesdeHorario,
  horarioSugerido,
  validarJornadaPactada,
} from "../contratoReglas";

describe("escrituración (Art. 9 CT)", () => {
  it("15 días en general, también para plazo fijo de 30 días o más", () => {
    expect(plazoEscrituracionDias("indefinido")).toBe(15);
    expect(plazoEscrituracionDias("plazo_fijo", "2026-10-01", "2026-12-31")).toBe(15);
  });
  it("5 días para obra o faena y para contratos de menos de 30 días", () => {
    expect(plazoEscrituracionDias("por_faena")).toBe(5);
    expect(plazoEscrituracionDias("plazo_fijo", "2026-10-01", "2026-10-20")).toBe(5);
  });
  it("fecha límite en días corridos", () => {
    expect(fechaLimiteEscrituracion("indefinido", "2026-10-01")).toBe("2026-10-16");
    expect(fechaLimiteEscrituracion("por_faena", "2026-10-30")).toBe("2026-11-04");
  });
});

describe("validarPlazoContrato (Art. 159 N°4 CT)", () => {
  it("plazo fijo exige fecha de término", () => {
    expect(validarPlazoContrato({ tipo: "plazo_fijo", fechaInicioISO: "2026-10-01" }).errores).toHaveLength(1);
  });
  it("hasta 1 año es válido para cualquier cargo", () => {
    const r = validarPlazoContrato({ tipo: "plazo_fijo", fechaInicioISO: "2026-10-01", fechaTerminoISO: "2027-09-30" });
    expect(r.errores).toEqual([]);
    expect(r.advertencias).toEqual([]);
  });
  it("más de 1 año advierte salvo profesionales; más de 2 años es error", () => {
    const masDeUno = validarPlazoContrato({ tipo: "plazo_fijo", fechaInicioISO: "2026-10-01", fechaTerminoISO: "2027-12-31" });
    expect(masDeUno.errores).toEqual([]);
    expect(masDeUno.advertencias).toHaveLength(1);
    expect(
      validarPlazoContrato({ tipo: "plazo_fijo", fechaInicioISO: "2026-10-01", fechaTerminoISO: "2027-12-31", esProfesional: true }).advertencias,
    ).toEqual([]);
    expect(validarPlazoContrato({ tipo: "plazo_fijo", fechaInicioISO: "2026-10-01", fechaTerminoISO: "2028-10-01" }).errores).toHaveLength(1);
  });
  it("término anterior al inicio es error", () => {
    expect(validarPlazoContrato({ tipo: "por_faena", fechaInicioISO: "2026-10-10", fechaTerminoISO: "2026-10-01" }).errores).toHaveLength(1);
  });
});

describe("evaluarPlazoFijo", () => {
  it("ya no existe la regla de los 90 días: 4 meses de plazo fijo vigente es solo vigente", () => {
    const r = evaluarPlazoFijo({
      hoyISO: "2026-10-08",
      fechaTerminoISO: "2026-12-31",
      sigueActivo: true,
      contratosPlazo: [{ fechaInicioISO: "2026-06-01", fechaTerminoISO: "2026-12-31" }],
    });
    expect(r.estado).toBe("vigente");
  });
  it("avisa cuando está por vencer", () => {
    const r = evaluarPlazoFijo({ hoyISO: "2026-10-08", fechaTerminoISO: "2026-10-15", sigueActivo: true });
    expect(r.estado).toBe("por_vencer");
    expect(r.diasParaTermino).toBe(7);
  });
  it("vencido y sigue trabajando → indefinido", () => {
    const r = evaluarPlazoFijo({ hoyISO: "2026-10-08", fechaTerminoISO: "2026-09-30", sigueActivo: true });
    expect(r.estado).toBe("vencido_continua");
  });
  it("la segunda renovación lo convierte en indefinido", () => {
    const r = evaluarPlazoFijo({
      hoyISO: "2026-10-08",
      fechaTerminoISO: "2026-12-31",
      sigueActivo: true,
      contratosPlazo: [
        { fechaInicioISO: "2026-01-01", fechaTerminoISO: "2026-03-31" },
        { fechaInicioISO: "2026-04-01", fechaTerminoISO: "2026-06-30" },
        { fechaInicioISO: "2026-07-01", fechaTerminoISO: "2026-12-31" },
      ],
    });
    expect(r.estado).toBe("indefinido_por_renovaciones");
  });
  it("contratos discontinuos con 12 meses en 15 → presunción de indefinido", () => {
    const r = evaluarPlazoFijo({
      hoyISO: "2026-03-01",
      fechaTerminoISO: "2026-03-31",
      sigueActivo: true,
      contratosPlazo: [
        { fechaInicioISO: "2025-01-01", fechaTerminoISO: "2025-05-31" },
        { fechaInicioISO: "2025-06-15", fechaTerminoISO: "2025-11-30" },
        { fechaInicioISO: "2025-12-15", fechaTerminoISO: "2026-03-31" },
      ],
    });
    expect(r.estado).toBe("presuncion_indefinido");
  });
});

describe("jornada pactada", () => {
  it("lee el horario y descuenta la colación", () => {
    expect(horasDiariasDesdeHorario("08:00 a 15:00", 0)).toBe(7);
    expect(horasDiariasDesdeHorario("08:00 - 17:24", 60)).toBe(8.4);
    expect(horasDiariasDesdeHorario("sin horario", 30)).toBeNull();
  });
  it("sugiere un horario que calza con la jornada", () => {
    expect(horarioSugerido(42, 6, 60)).toBe("08:00 a 16:00");
    expect(horarioSugerido(42, 5, 30)).toBe("08:00 a 16:54");
  });
  it("detecta el horario por defecto antiguo (08:00 a 18:00 · 6 días = 54 h)", () => {
    const r = validarJornadaPactada({
      tipo: "ordinaria", horasSemanales: 42, dias: 6, horario: "08:00 a 18:00", colacionMinutos: 60, fechaInicioISO: "2026-10-01",
    });
    expect(r.errores).toEqual([]);
    expect(r.advertencias[0]).toMatch(/54/);
  });
  it("ordinaria sobre el máximo legal del período es error", () => {
    const r = validarJornadaPactada({
      tipo: "ordinaria", horasSemanales: 44, dias: 6, horario: "08:00 a 16:20", colacionMinutos: 60, fechaInicioISO: "2026-10-01",
    });
    expect(r.errores.some((e) => e.includes("42"))).toBe(true);
  });
  it("parcial sobre 30 h, colación bajo 30 min y más de 10 h diarias son errores", () => {
    expect(validarJornadaPactada({ tipo: "parcial", horasSemanales: 32, dias: 5, horario: "09:00 a 16:00", colacionMinutos: 30, fechaInicioISO: "2026-10-01" }).errores.length).toBeGreaterThan(0);
    expect(validarJornadaPactada({ tipo: "ordinaria", horasSemanales: 42, dias: 6, horario: "08:00 a 15:15", colacionMinutos: 15, fechaInicioISO: "2026-10-01" }).errores.length).toBeGreaterThan(0);
    expect(validarJornadaPactada({ tipo: "ordinaria", horasSemanales: 42, dias: 5, horario: "07:00 a 19:00", colacionMinutos: 60, fechaInicioISO: "2026-10-01" }).errores.some((e) => e.includes("10 h"))).toBe(true);
  });
  it("jornada exenta no se valida", () => {
    expect(validarJornadaPactada({ tipo: "exenta", fechaInicioISO: "2026-10-01" })).toEqual({ errores: [], advertencias: [] });
  });
});
