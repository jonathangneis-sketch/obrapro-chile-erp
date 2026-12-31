/**
 * obtenerIndicadoresChile: historial propio primero, mindicador en vivo si no
 * hay historial, y valores de referencia SIEMPRE marcados como desactualizados.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getHoy = vi.fn();
vi.mock("@/lib/services/indicadoresEconomicosService", () => ({
  indicadoresEconomicosService: { getHoy: (...a: unknown[]) => getHoy(...a) },
}));

import { obtenerIndicadoresChile } from "../indicadoresChile";

const HOY = "2026-12-09";

const docHistorial = (fecha: string, uf = 39_000) => ({
  fecha,
  uf,
  utm: 69_000,
  usd: 950,
  eur: 1_100,
  ipc: 0.3,
  fuente: "mindicador.cl",
  actualizadoEn: `${fecha}T12:00:00.000Z`,
});

const respuestaMindicador = (valor: number) =>
  ({ ok: true, status: 200, json: async () => ({ serie: [{ valor }] }) }) as Response;

describe("obtenerIndicadoresChile", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${HOY}T15:00:00Z`));
    getHoy.mockReset();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("un documento ANTICIPADO (sin dólar, euro ni IPC) devuelve esos campos en 0, nunca undefined ni NaN", async () => {
    getHoy.mockResolvedValue({ fecha: HOY, uf: 39_000, utm: 69_000, fuente: "mindicador.cl (anticipado)", actualizadoEn: "x", anticipado: true });
    const r = await obtenerIndicadoresChile();
    expect(r).toMatchObject({ uf: 39_000, utm: 69_000, usd: 0, eur: 0, ipc: 0 });
    for (const v of [r.usd, r.eur, r.ipc]) expect(Number.isFinite(v)).toBe(true);
  });

  it("usa el historial propio primero y no llama a mindicador", async () => {
    getHoy.mockResolvedValue(docHistorial(HOY));
    const r = await obtenerIndicadoresChile();
    expect(r.uf).toBe(39_000);
    expect(r.fechaActualizacion).toBe(HOY);
    expect(r.desactualizado).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("historial viejo y mindicador también caído: usa el historial, marcado desactualizado con su fecha real", async () => {
    getHoy.mockResolvedValue(docHistorial("2026-12-04"));
    fetchMock.mockRejectedValue(new Error("fetch failed"));
    const r = await obtenerIndicadoresChile();
    expect(r.uf).toBe(39_000);
    expect(r.fechaActualizacion).toBe("2026-12-04");
    expect(r.desactualizado).toBe(true);
  });

  it("historial viejo pero mindicador responde en vivo: gana el valor en vivo", async () => {
    getHoy.mockResolvedValue(docHistorial("2026-12-04"));
    fetchMock.mockResolvedValue(respuestaMindicador(41_000));
    const r = await obtenerIndicadoresChile();
    expect(r.uf).toBe(41_000);
    expect(r.desactualizado).toBe(false);
  });

  it("sin historial, consulta mindicador en vivo", async () => {
    getHoy.mockResolvedValue(null);
    fetchMock.mockImplementation(async (url: string) =>
      respuestaMindicador(url.endsWith("/uf") ? 39_500 : url.endsWith("/utm") ? 69_500 : 1),
    );
    const r = await obtenerIndicadoresChile();
    expect(r.uf).toBe(39_500);
    expect(r.utm).toBe(69_500);
    expect(r.fechaActualizacion).toBe(HOY);
    expect(r.desactualizado).toBe(false);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("historial con UF en 0 no se usa: pasa a mindicador", async () => {
    getHoy.mockResolvedValue(docHistorial(HOY, 0));
    fetchMock.mockResolvedValue(respuestaMindicador(40_000));
    const r = await obtenerIndicadoresChile();
    expect(r.uf).toBe(40_000);
    expect(r.desactualizado).toBe(false);
  });

  it("si todo falla, devuelve la referencia marcada desactualizada y con fecha honesta", async () => {
    getHoy.mockRejectedValue(new Error("firestore caído"));
    fetchMock.mockRejectedValue(new Error("red caída"));
    const r = await obtenerIndicadoresChile();
    expect(r.desactualizado).toBe(true);
    expect(r.uf).toBe(41_678.5);
    expect(r.fechaActualizacion).not.toBe(HOY);
    expect(r.fechaActualizacion).toBe("2026-12-31");
    expect(r.fuente).toMatch(/referencia/i);
  });

  it("mindicador con error HTTP también cae a la referencia desactualizada", async () => {
    getHoy.mockResolvedValue(null);
    fetchMock.mockResolvedValue({ ok: false, status: 503 } as Response);
    const r = await obtenerIndicadoresChile();
    expect(r.desactualizado).toBe(true);
    expect(r.uf).toBe(41_678.5);
  });
});
