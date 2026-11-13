import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const docs = new Map<string, unknown>();
const lecturas: string[] = [];
let listo = true;
let fallar: ((id: string) => boolean) | null = null;

vi.mock("@/lib/firebase", () => ({
  db: {},
  get isFirebaseReady() {
    return listo;
  },
}));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, _col: string, id: string) => ({ id }),
  getDoc: async (ref: { id: string }) => {
    lecturas.push(ref.id);
    if (fallar?.(ref.id)) throw new Error("permiso denegado");
    return { exists: () => docs.has(ref.id), data: () => docs.get(ref.id) };
  },
}));

import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
  FUENTE_RESPALDO_LOCAL,
} from "../indicadoresEconomicosService";
import { UTM_VIGENTE } from "@/lib/domain/hr/previredIndicadores";

const ind = (fecha: string, uf: number, utm = 69_000) => ({ fecha, uf, utm, usd: 0, eur: 0, ipc: 0, fuente: "cron", actualizadoEn: "x" });

beforeEach(() => {
  docs.clear();
  lecturas.length = 0;
  listo = true;
  fallar = null;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-20T12:00:00Z"));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

describe("esIndicadorDeRespaldo", () => {
  it("reconoce el respaldo local y nada más", () => {
    expect(esIndicadorDeRespaldo(FUENTE_RESPALDO_LOCAL)).toBe(true);
    expect(esIndicadorDeRespaldo("cron")).toBe(false);
    expect(esIndicadorDeRespaldo(undefined)).toBe(false);
    expect(esIndicadorDeRespaldo(null)).toBe(false);
  });
});

describe("getDelDia", () => {
  it("devuelve el dato del día exacto", async () => {
    docs.set("2026-11-10", ind("2026-11-10", 39_000));
    expect((await indicadoresEconomicosService.getDelDia("2026-11-10"))?.uf).toBe(39_000);
    expect(lecturas).toEqual(["2026-11-10"]);
  });

  it("si el día no tiene dato retrocede al último conocido (fin de semana, feriado)", async () => {
    docs.set("2026-11-06", ind("2026-11-06", 38_900));
    const r = await indicadoresEconomicosService.getDelDia("2026-11-08");
    expect(r?.uf).toBe(38_900);
    expect(lecturas).toEqual(["2026-11-08", "2026-11-07", "2026-11-06"]);
  });

  it("se rinde tras 6 días sin dato", async () => {
    expect(await indicadoresEconomicosService.getDelDia("2026-11-10")).toBeNull();
    expect(lecturas).toHaveLength(6);
  });

  it("un error de lectura en un día no impide encontrar el anterior", async () => {
    docs.set("2026-11-09", ind("2026-11-09", 38_800));
    fallar = (id) => id === "2026-11-10";
    expect((await indicadoresEconomicosService.getDelDia("2026-11-10"))?.uf).toBe(38_800);
  });

  it("sin Firebase devuelve null sin leer nada", async () => {
    listo = false;
    expect(await indicadoresEconomicosService.getDelDia("2026-11-10")).toBeNull();
    expect(lecturas).toEqual([]);
  });
});

describe("getDelPeriodo", () => {
  it("usa la UF del último día del mes del período", async () => {
    docs.set("2026-10-31", ind("2026-10-31", 39_100, 68_000));
    docs.set("2026-10-30", ind("2026-10-30", 1));
    expect(await indicadoresEconomicosService.getDelPeriodo("2026-10")).toEqual({ uf: 39_100, utm: 68_000, fuente: "cron" });
  });

  it("el período en curso usa la fecha de hoy, no un día futuro", async () => {
    docs.set("2026-11-20", ind("2026-11-20", 39_200));
    docs.set("2026-11-30", ind("2026-11-30", 99_999));
    expect((await indicadoresEconomicosService.getDelPeriodo("2026-11"))?.uf).toBe(39_200);
  });

  it("febrero de año bisiesto cierra el 29", async () => {
    docs.set("2028-02-29", ind("2028-02-29", 40_000));
    vi.setSystemTime(new Date("2028-03-15T12:00:00Z"));
    expect((await indicadoresEconomicosService.getDelPeriodo("2028-02"))?.uf).toBe(40_000);
  });

  it("sin dato devuelve null", async () => {
    expect(await indicadoresEconomicosService.getDelPeriodo("2026-10")).toBeNull();
  });
});

describe("getDelPeriodoOFallback", () => {
  it("con dato lo devuelve tal cual", async () => {
    docs.set("2026-10-31", ind("2026-10-31", 39_100));
    expect((await indicadoresEconomicosService.getDelPeriodoOFallback("2026-10")).uf).toBe(39_100);
  });

  it("sin dato NO inventa la UF (0, para que el cálculo se bloquee) y marca el respaldo", async () => {
    const r = await indicadoresEconomicosService.getDelPeriodoOFallback("2026-10");
    expect(r.uf).toBe(0);
    expect(r.utm).toBe(UTM_VIGENTE);
    expect(esIndicadorDeRespaldo(r.fuente)).toBe(true);
    expect(console.warn).toHaveBeenCalled();
  });
});
