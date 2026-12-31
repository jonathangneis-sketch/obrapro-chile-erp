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

  it("un documento anticipado (sin dólar, euro ni IPC) llega con esos campos en 0, nunca undefined ni NaN", async () => {
    docs.set("2026-11-10", { fecha: "2026-11-10", uf: 39_000, utm: 69_000, fuente: "cron", anticipado: true, faltantes: ["usd", "eur", "ipc"], ipc: Number.NaN });
    const r = await indicadoresEconomicosService.getDelDia("2026-11-10");
    expect(r).toMatchObject({ uf: 39_000, usd: 0, eur: 0, ipc: 0 });
  });

  it("si el día no tiene dato retrocede al último conocido (fin de semana, feriado)", async () => {
    docs.set("2026-11-06", ind("2026-11-06", 38_900));
    const r = await indicadoresEconomicosService.getDelDia("2026-11-08");
    expect(r?.uf).toBe(38_900);
    expect(lecturas).toEqual(["2026-11-08", "2026-11-07", "2026-11-06"]);
  });

  it("se rinde tras DIAS_RETROCESO_MAXIMO (15) días sin dato", async () => {
    expect(await indicadoresEconomicosService.getDelDia("2026-11-10")).toBeNull();
    expect(lecturas).toHaveLength(16); // el día pedido + 15 hacia atrás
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
    expect(await indicadoresEconomicosService.getDelPeriodo("2026-10")).toEqual({ uf: 39_100, utm: 68_000, fuente: "cron", fechaDato: "2026-10-31", desactualizado: false });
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
    expect(r.utm).toBe(72_151 /* SII, octubre 2026 */);
    expect(esIndicadorDeRespaldo(r.fuente)).toBe(true);
    expect(console.warn).toHaveBeenCalled();
  });

  it("enero 2027 sin dato: la UTM de respaldo es la oficial de enero ($73.239), marcada como respaldo", async () => {
    const r = await indicadoresEconomicosService.getDelPeriodoOFallback("2027-01");
    expect(r.uf).toBe(0);
    expect(r.utm).toBe(73_239);
    expect(esIndicadorDeRespaldo(r.fuente)).toBe(true);
  });
});

describe("último valor conocido marcado como desactualizado", () => {
  it("dato del día pedido: no está desactualizado", async () => {
    docs.set("2026-11-19", ind("2026-11-19", 39_000));
    const r = await indicadoresEconomicosService.getDelPeriodo("2026-11");
    expect(r).toMatchObject({ fechaDato: "2026-11-19", desactualizado: false });
  });

  it("si el cron lleva días sin guardar, usa el último valor y lo marca desactualizado con su fecha", async () => {
    // «hoy» = 2026-11-20; el último dato guardado es de hace 10 días.
    docs.set("2026-11-10", ind("2026-11-10", 38_800));
    const r = await indicadoresEconomicosService.getDelPeriodo("2026-11");
    expect(r).toMatchObject({ uf: 38_800, fechaDato: "2026-11-10", desactualizado: true });
  });

  it("un dato de ayer se tolera (el cron corre a mediodía)", async () => {
    docs.set("2026-11-19", ind("2026-11-19", 38_900));
    const r = await indicadoresEconomicosService.getDelPeriodo("2026-11");
    expect(r?.desactualizado).toBe(false);
  });

  it("más allá de 15 días sin dato cae al respaldo local (UF 0) y también queda marcado", async () => {
    docs.set("2026-10-01", ind("2026-10-01", 38_000));
    const r = await indicadoresEconomicosService.getDelPeriodoOFallback("2026-11");
    expect(r).toMatchObject({ uf: 0, fechaDato: null, desactualizado: true });
    expect(esIndicadorDeRespaldo(r.fuente)).toBe(true);
  });
});

describe("cambio de año en hora de Chile", () => {
  const dic31 = ind("2026-12-31", 41_678.5, 72_802);
  const ene1 = ind("2027-01-01", 41_686.55, 73_239);

  it("22:00 del 31-dic en Chile (ya es 1-ene en UTC): hoy sigue siendo el 31, no se adelanta enero", async () => {
    vi.setSystemTime(new Date("2027-01-01T01:00:00Z"));
    docs.set("2026-12-31", dic31);
    docs.set("2027-01-01", ene1); // guardado por adelantado por el cron
    expect((await indicadoresEconomicosService.getHoy())?.utm).toBe(72_802);
    expect(await indicadoresEconomicosService.getDelPeriodo("2026-12")).toMatchObject({ uf: 41_678.5, utm: 72_802, desactualizado: false });
  });

  it("00:30 del 1-ene en Chile con el día ya guardado: UF y UTM de enero", async () => {
    vi.setSystemTime(new Date("2027-01-01T03:30:00Z"));
    docs.set("2026-12-31", dic31);
    docs.set("2027-01-01", ene1);
    expect(await indicadoresEconomicosService.getDelPeriodo("2027-01")).toMatchObject({ uf: 41_686.55, utm: 73_239, desactualizado: false });
  });

  it("00:30 del 1-ene SIN el día guardado: UF de la víspera con aviso, pero la UTM es la de enero", async () => {
    vi.setSystemTime(new Date("2027-01-01T03:30:00Z"));
    docs.set("2026-12-31", dic31);
    expect(await indicadoresEconomicosService.getDelPeriodo("2027-01")).toMatchObject({
      uf: 41_678.5,
      utm: 73_239,
      fechaDato: "2026-12-31",
      desactualizado: true,
    });
  });

  it("liquidar enero desde diciembre también avisa y usa la UTM de enero", async () => {
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    docs.set("2026-12-30", ind("2026-12-30", 41_670, 72_802));
    expect(await indicadoresEconomicosService.getDelPeriodo("2027-01")).toMatchObject({ utm: 73_239, desactualizado: true });
  });
});
