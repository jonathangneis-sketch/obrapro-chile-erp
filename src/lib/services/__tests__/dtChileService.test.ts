import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  obtenerIndicadoresLaborales,
  validarSueldoMinimo,
  validarRutChileno,
  formatearRut,
  obtenerMaxHorasSemana,
  CAUSALES_TERMINO_CONTRATO,
} from "../dtChileService";

const respuesta = (valor: number | null, ok = true) => ({
  ok,
  json: async () => ({ serie: valor === null ? [] : [{ valor }] }),
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("obtenerIndicadoresLaborales", () => {
  it("lee UF y UTM, calcula el tope imponible (90 UF) en pesos y consulta solo lo que usa", async () => {
    const fetchMock = vi.fn(async (url: string) => (url.endsWith("/uf") ? respuesta(39_000.5) : respuesta(68_000)));
    vi.stubGlobal("fetch", fetchMock);
    const r = await obtenerIndicadoresLaborales();
    expect(r).toMatchObject({ uf: 39_000.5, utm: 68_000, topeUF: 90, topeUFPesos: Math.round(39_000.5 * 90) });
    expect(r.fuente).toContain("mindicador.cl");
    expect(r.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const urls = fetchMock.mock.calls.map((c) => c[0]);
    expect(urls.sort()).toEqual(["https://mindicador.cl/api/uf", "https://mindicador.cl/api/utm"]);
  });

  it("el ingreso mínimo siempre es null: la fuente no lo publica y no se supone un valor", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => respuesta(1)));
    expect((await obtenerIndicadoresLaborales()).imm).toBeNull();
  });

  it("si falla un indicador, los demás igual se entregan y el tope en pesos queda null sin UF", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => (url.endsWith("/uf") ? respuesta(null, false) : respuesta(68_000))),
    );
    const r = await obtenerIndicadoresLaborales();
    expect(r.uf).toBeNull();
    expect(r.topeUFPesos).toBeNull();
    expect(r.utm).toBe(68_000);
  });

  it("respuesta sin serie o con JSON roto → null, no excepción", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/uf") ? { ok: true, json: async () => ({}) } : { ok: true, json: async () => Promise.reject(new Error("json")) },
      ),
    );
    const r = await obtenerIndicadoresLaborales();
    expect(r).toMatchObject({ uf: null, utm: null, topeUFPesos: null });
  });

  it("red caída: devuelve todo null con fuente «error» en vez de romper", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("sin red"))));
    const r = await obtenerIndicadoresLaborales();
    expect(r).toMatchObject({ uf: null, utm: null, imm: null, topeUF: 90 });
  });
});

describe("validarSueldoMinimo", () => {
  it("cumple en el mínimo exacto y por encima", () => {
    expect(validarSueldoMinimo(500_000, 500_000)).toMatchObject({ cumple: true, diferencia: 0 });
    expect(validarSueldoMinimo(600_000, 500_000).cumple).toBe(true);
  });

  it("no cumple: informa la diferencia exacta y ambos montos", () => {
    const r = validarSueldoMinimo(450_000, 500_000);
    expect(r).toMatchObject({ cumple: false, diferencia: 50_000 });
    expect(r.mensaje).toContain("450");
    expect(r.mensaje).toContain("500");
    expect(r.mensaje).toContain("50");
  });
});

describe("RUT", () => {
  it("valida con módulo 11 y formatea", () => {
    expect(validarRutChileno("12.345.678-5")).toBe(true);
    expect(validarRutChileno("12345678-9")).toBe(false);
    expect(formatearRut("123456785")).toBe("12.345.678-5");
  });
});

describe("obtenerMaxHorasSemana (Ley 21.561)", () => {
  it("44 h hasta el 25-abr-2026, 42 h desde el 26-abr-2026 y 40 h desde el 26-abr-2028", () => {
    expect(obtenerMaxHorasSemana("2026-04-25")).toBe(44);
    expect(obtenerMaxHorasSemana("2026-04-26")).toBe(42);
    expect(obtenerMaxHorasSemana("2028-04-25")).toBe(42);
    expect(obtenerMaxHorasSemana("2028-04-26")).toBe(40);
    expect(obtenerMaxHorasSemana(new Date(2030, 0, 1))).toBe(40);
  });
});

describe("CAUSALES_TERMINO_CONTRATO", () => {
  it("códigos únicos y cada una cita su artículo", () => {
    const codigos = CAUSALES_TERMINO_CONTRATO.map((c) => c.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const c of CAUSALES_TERMINO_CONTRATO) expect(c.articulo).toMatch(/^Art\. 1(59|60|61)/);
  });
});
