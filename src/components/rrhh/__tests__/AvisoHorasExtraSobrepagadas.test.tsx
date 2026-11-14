/**
 * Aviso de horas extra pagadas de más — humo de render (servidor, sin DOM).
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AvisoHorasExtraSobrepagadas } from "@/components/rrhh/AvisoHorasExtraSobrepagadas";
import { auditarHorasExtraPeriodo } from "@/lib/domain/hr/auditoriaHorasExtra";

const liq = (over: Record<string, unknown> = {}) => ({
  id: "l1",
  periodo: "2026-10",
  estado: "emitida" as const,
  trabajadorNombre: "Juan Perez",
  trabajadorRut: "12345678-5",
  sueldoBase: 900_000,
  horasExtrasMonto: 0,
  horasExtrasHoras: undefined as number | undefined,
  ...over,
});

const html = (liqs: ReturnType<typeof liq>[]) =>
  renderToStaticMarkup(<AvisoHorasExtraSobrepagadas resumen={auditarHorasExtraPeriodo(liqs)} />);

describe("AvisoHorasExtraSobrepagadas", () => {
  it("no muestra nada si todo está bien o no hay horas extra", () => {
    expect(html([])).toBe("");
    expect(html([liq({ horasExtrasHoras: 10, horasExtrasMonto: 75_000 })])).toBe("");
  });

  it("no muestra nada si solo hay montos no verificables (no hay certeza de error)", () => {
    expect(html([liq({ horasExtrasMonto: 50_000 })])).toBe("");
  });

  it("avisa con nombre, RUT, monto pagado y rango legal", () => {
    const out = html([liq({ horasExtrasHoras: 10, horasExtrasMonto: 300_000 })]);
    expect(out).toContain('role="alert"');
    expect(out).toContain("Horas extra pagadas de más");
    expect(out).toContain("1 liquidación de este período tiene");
    expect(out).toContain("Juan Perez");
    expect(out).toContain("12345678-5");
    expect(out).toContain("300.000");
    expect(out).toContain("75.000");
    expect(out).toContain("no modifica liquidaciones ya emitidas");
  });

  it("limita la lista a 5 y dice cuántas faltan", () => {
    const muchas = Array.from({ length: 8 }, (_, i) =>
      liq({ id: `l${i}`, trabajadorRut: `1111111${i}-1`, horasExtrasHoras: 10, horasExtrasMonto: 300_000 }),
    );
    const out = html(muchas);
    expect(out).toContain("8 liquidaciones de este período tienen");
    expect(out).toContain("y 3 más");
  });

  it("si solo depende de la jornada pactada, pide confirmarla sin hablar de pago de más", () => {
    const out = html([liq({ horasExtrasHoras: 10, horasExtrasMonto: 78_750 })]);
    expect(out).toContain("jornada pactada");
    expect(out).toContain("confirma la jornada");
    expect(out).not.toContain("pagadas de más");
    expect(out).not.toContain("lo pagado de más");
  });

  it("menciona las liquidaciones no verificables cuando hay hallazgos", () => {
    const out = html([
      liq({ horasExtrasHoras: 10, horasExtrasMonto: 300_000 }),
      liq({ id: "m", horasExtrasMonto: 50_000 }),
    ]);
    expect(out).toContain("no registran las horas trabajadas");
  });
});
