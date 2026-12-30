/** Qué pantallas se guardan de antemano y cuándo no conviene gastar datos. */
import { describe, expect, it } from "vitest";
import { conexionPermitePrecalentar, rutasDeUsoDiario } from "@/lib/pwa/precalentar";

const nav = (extra: Record<string, unknown>) => ({ onLine: true, ...extra }) as unknown as Navigator;

describe("rutasDeUsoDiario", () => {
  it("sin obra activa: inicio y lista de obras", () => {
    expect(rutasDeUsoDiario(null)).toEqual(["/dashboard", "/dashboard/proyectos"]);
  });

  it("con obra activa: también resumen, parte diario, calidad y seguridad", () => {
    expect(rutasDeUsoDiario("abc_123")).toEqual([
      "/dashboard",
      "/dashboard/proyectos",
      "/dashboard/proyectos/abc_123/resumen",
      "/dashboard/proyectos/abc_123/ejecucion/parte-diario",
      "/dashboard/proyectos/abc_123/calidad",
      "/dashboard/proyectos/abc_123/sso",
    ]);
  });

  it("un id raro no arma rutas", () => {
    expect(rutasDeUsoDiario("../api")).toHaveLength(2);
    expect(rutasDeUsoDiario("a/b")).toHaveLength(2);
  });
});

describe("conexionPermitePrecalentar", () => {
  it("con señal normal sí", () => {
    expect(conexionPermitePrecalentar(nav({ connection: { effectiveType: "4g" } }))).toBe(true);
    expect(conexionPermitePrecalentar(nav({}))).toBe(true);
  });

  it("sin señal, con ahorro de datos o en 2G no", () => {
    expect(conexionPermitePrecalentar(nav({ onLine: false }))).toBe(false);
    expect(conexionPermitePrecalentar(nav({ connection: { saveData: true } }))).toBe(false);
    expect(conexionPermitePrecalentar(nav({ connection: { effectiveType: "2g" } }))).toBe(false);
    expect(conexionPermitePrecalentar(nav({ connection: { effectiveType: "slow-2g" } }))).toBe(false);
  });
});
