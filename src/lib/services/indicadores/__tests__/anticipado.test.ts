import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Guardado anticipado de la UF (10-dic-2026): ventana, cordura y reglas de no
 * pisar documentos oficiales. Firestore se simula en memoria; no hay red.
 */
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  set: vi.fn<(id: string, data: Record<string, unknown>) => Promise<void>>(),
  gets: 0,
  rangos: 0,
  lotes: 0,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      where: (_c: unknown, op: string, valor: string) => {
        const filtros: [string, string][] = [[op, valor]];
        const consulta = {
          where: (_c2: unknown, op2: string, valor2: string) => {
            filtros.push([op2, valor2]);
            return consulta;
          },
          get: async () => {
            h.rangos++;
            return {
            docs: [...h.docs.keys()]
              .filter((id) => filtros.every(([o, v]) => (o === ">=" ? id >= v : o === "<=" ? id <= v : true)))
              .map((id) => ({ id, data: () => h.docs.get(id) })),
            };
          },
        };
        return consulta;
      },
      doc: (id: string) => ({
        id,
        get: async () => {
          h.gets++;
          return { exists: h.docs.has(id), data: () => h.docs.get(id) };
        },
        set: async (data: Record<string, unknown>) => {
          await h.set(id, data);
          h.docs.set(id, data);
        },
      }),
    }),
    batch: () => {
      const ops: { id: string; data: Record<string, unknown>; opts: { merge?: boolean } }[] = [];
      return {
        set: (ref: { id: string }, data: Record<string, unknown>, opts: { merge?: boolean }) => void ops.push({ id: ref.id, data, opts }),
        commit: async () => {
          h.lotes++;
          for (const o of ops) {
            await h.set(o.id, o.data);
            h.docs.set(o.id, o.opts?.merge ? { ...(h.docs.get(o.id) ?? {}), ...o.data } : o.data);
          }
        },
      };
    },
  }),
}));

import {
  aniosDeVentana,
  diasDeRelleno,
  esValorCuerdo,
  guardarAnticipados,
  planificarAnticipados,
  rellenarHuecos,
  ventanaAnticipada,
} from "../anticipado";

const MS = 86_400_000;
const sumar = (f: string, n: number) => new Date(Date.parse(`${f}T00:00:00Z`) + n * MS).toISOString().split("T")[0];

/** UF que sube 0,02 % por día desde `base` en `desde`, para los días entre `desde` y `hasta`. */
function serieUf(desde: string, hasta: string, base: number) {
  const out: { fecha: string; valor: number }[] = [];
  for (let f = desde, i = 0; f <= hasta; f = sumar(f, 1), i++) out.push({ fecha: f, valor: Math.round(base * (1 + 0.0002 * i) * 100) / 100 });
  return out;
}
const utm = (mes: string, valor: number) => ({ fecha: `${mes}-01`, valor });

beforeEach(() => {
  h.docs.clear();
  h.set.mockReset();
  h.gets = h.rangos = h.lotes = 0;
  h.set.mockResolvedValue(undefined);
});

describe("ventanaAnticipada", () => {
  it("nunca pasa del día 9 del mes siguiente", () => {
    const v = ventanaAnticipada("2026-12-10");
    expect(v[0]).toBe("2026-12-11");
    expect(v.at(-1)).toBe("2027-01-09");
    expect(v).toHaveLength(30);
    for (const hoy of ["2026-12-20", "2026-11-30", "2026-02-27", "2026-06-09", "2026-06-10"]) {
      const [a, m] = hoy.split("-").map(Number);
      const tope = new Date(Date.UTC(a, m, 9)).toISOString().split("T")[0];
      expect(ventanaAnticipada(hoy).at(-1)! <= tope).toBe(true);
    }
  });
  it("nunca pasa de 35 días", () => {
    const v = ventanaAnticipada("2026-12-01");
    expect(v).toHaveLength(35);
    expect(v.at(-1)).toBe("2027-01-05");
    for (let d = 0; d < 400; d += 7) {
      const hoy = sumar("2026-01-01", d);
      expect(ventanaAnticipada(hoy).length).toBeLessThanOrEqual(35);
    }
  });
  it("cruza el año: el 31-dic mira hasta el 9-ene", () => {
    const v = ventanaAnticipada("2026-12-31");
    expect(v[0]).toBe("2027-01-01");
    expect(v.at(-1)).toBe("2027-01-09");
    expect(aniosDeVentana("2026-12-31")).toEqual(["2026", "2027"]);
    expect(aniosDeVentana("2026-06-10")).toEqual(["2026"]);
  });
  it("el día 9 y el 10 miran hasta el 9 del mes siguiente; fecha inválida da vacío", () => {
    expect(ventanaAnticipada("2026-06-09").at(-1)).toBe("2026-07-09");
    expect(ventanaAnticipada("2026-06-10").at(-1)).toBe("2026-07-09");
    expect(ventanaAnticipada("2026-02-30")).toEqual([]);
    expect(ventanaAnticipada("hoy")).toEqual([]);
  });
});

describe("esValorCuerdo", () => {
  it("acepta hasta ±1,5 % del último oficial y rechaza +5 %", () => {
    expect(esValorCuerdo(41_100, 41_000)).toBe(true);
    expect(esValorCuerdo(40_500, 41_000)).toBe(true);
    expect(esValorCuerdo(41_000 * 1.05, 41_000)).toBe(false);
    expect(esValorCuerdo(41_000 * 0.95, 41_000)).toBe(false);
  });
  it("rechaza no finitos, ceros, negativos, texto y falta de referencia", () => {
    expect(esValorCuerdo(Number.NaN, 41_000)).toBe(false);
    expect(esValorCuerdo(Infinity, 41_000)).toBe(false);
    expect(esValorCuerdo(0, 41_000)).toBe(false);
    expect(esValorCuerdo(-1, 41_000)).toBe(false);
    expect(esValorCuerdo("41000", 41_000)).toBe(false);
    expect(esValorCuerdo(41_000, undefined)).toBe(false);
    expect(esValorCuerdo(41_000, 0)).toBe(false);
  });
});

describe("planificarAnticipados", () => {
  const referencia = { uf: 41_000, utm: 70_500 };
  it("descarta (y cuenta) el valor que se aleja +5 %, sin tirar los demás", () => {
    const uf = serieUf("2026-12-11", "2026-12-15", 41_010);
    uf[2] = { fecha: uf[2].fecha, valor: 41_000 * 1.05 };
    const plan = planificarAnticipados({ hoy: "2026-12-10", serieUf: uf, serieUtm: [utm("2026-12", 70_500)], referencia });
    expect(plan.dias.map((d) => d.fecha)).toEqual(["2026-12-11", "2026-12-12", "2026-12-14", "2026-12-15"]);
    expect(plan.descartadosCordura).toBe(1);
  });
  it("sin UTM publicada para el mes del día, ese día no se anticipa (no se arrastra la del mes anterior)", () => {
    const uf = serieUf("2026-12-28", "2027-01-03", 41_200);
    const plan = planificarAnticipados({ hoy: "2026-12-27", serieUf: uf, serieUtm: [utm("2026-12", 70_500)], referencia });
    expect(plan.dias.every((d) => d.fecha.startsWith("2026-12"))).toBe(true);
    // 1-3 ene: sin UTM de enero; 4-9 ene: la serie de UF no llega.
    expect(plan.sinDato).toBe(9);
    const con = planificarAnticipados({ hoy: "2026-12-27", serieUf: uf, serieUtm: [utm("2026-12", 70_500), utm("2027-01", 70_800)], referencia });
    expect(con.dias.find((d) => d.fecha === "2027-01-02")?.utm).toBe(70_800);
  });
  it("sin referencia oficial no se anticipa nada", () => {
    const plan = planificarAnticipados({ hoy: "2026-12-10", serieUf: serieUf("2026-12-11", "2026-12-20", 41_000), serieUtm: [utm("2026-12", 70_500)], referencia: {} });
    expect(plan.dias).toEqual([]);
    expect(plan.sinReferencia).toBe(true);
  });
  it("días fuera de la ventana (pasados, hoy, o más allá del día 9) no entran", () => {
    const uf = serieUf("2026-12-01", "2027-02-01", 40_900);
    const plan = planificarAnticipados({ hoy: "2026-12-10", serieUf: uf, serieUtm: [utm("2026-12", 70_500), utm("2027-01", 70_500), utm("2027-02", 70_500)], referencia: { uf: 41_000, utm: 70_500 } });
    expect(plan.dias[0].fecha).toBe("2026-12-11");
    expect(plan.dias.at(-1)!.fecha).toBe("2027-01-09");
  });
});

describe("guardarAnticipados", () => {
  const base = () => ({
    hoy: "2026-12-10",
    serieUf: serieUf("2026-12-10", "2027-01-15", 41_000),
    serieUtm: [utm("2026-12", 70_500), utm("2027-01", 70_700)],
    referencia: { uf: 41_000, utm: 70_500 },
    ahoraISO: "2026-12-10T12:00:00.000Z",
  });

  it("guarda el esquema diario con anticipado: true, fuente y UTM del mes del día", async () => {
    const r = await guardarAnticipados(base());
    expect(r.guardados).toBe(30);
    expect(r.erroresEscritura).toBe(0);
    expect(h.docs.get("2026-12-11")).toMatchObject({
      fecha: "2026-12-11",
      anticipado: true,
      utm: 70_500,
      faltantes: ["usd", "eur", "ipc"],
      actualizadoEn: "2026-12-10T12:00:00.000Z",
    });
    expect(typeof h.docs.get("2026-12-11")?.uf).toBe("number");
    expect(String(h.docs.get("2026-12-11")?.fuente)).toContain("anticipado");
    expect(h.docs.get("2027-01-09")).toMatchObject({ utm: 70_700, anticipado: true });
    expect(h.docs.has("2027-01-10")).toBe(false);
    expect(h.docs.has("2026-12-10")).toBe(false);
  });

  it("nunca sobrescribe un documento oficial (con o sin el campo anticipado)", async () => {
    h.docs.set("2026-12-11", { fecha: "2026-12-11", uf: 1, utm: 1 });
    h.docs.set("2026-12-12", { fecha: "2026-12-12", uf: 2, utm: 2, anticipado: false });
    const r = await guardarAnticipados(base());
    expect(r.oficialesRespetados).toBe(2);
    expect(r.guardados).toBe(28);
    expect(h.docs.get("2026-12-11")).toEqual({ fecha: "2026-12-11", uf: 1, utm: 1 });
    expect(h.docs.get("2026-12-12")).toMatchObject({ uf: 2, anticipado: false });
    expect(h.set.mock.calls.map((c) => c[0])).not.toContain("2026-12-11");
  });

  it("reemplaza un anticipado si cambió el valor y no reescribe si es igual", async () => {
    await guardarAnticipados(base());
    h.set.mockClear();
    const sin = await guardarAnticipados(base());
    expect(sin.sinCambios).toBe(30);
    expect(h.set).not.toHaveBeenCalled();

    const nueva = base();
    nueva.serieUf = nueva.serieUf.map((p) => (p.fecha === "2026-12-15" ? { ...p, valor: p.valor + 1 } : p));
    const r = await guardarAnticipados(nueva);
    expect(r.guardados).toBe(1);
    expect(h.set.mock.calls.map((c) => c[0])).toEqual(["2026-12-15"]);
  });

  it("una escritura que falla no corta las demás y se cuenta", async () => {
    h.set.mockImplementation(async (id) => {
      if (id === "2026-12-13") throw new Error("firestore");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await guardarAnticipados(base());
    expect(r.erroresEscritura).toBe(1);
    expect(r.guardados).toBe(29);
  });
});

describe("diasDeRelleno", () => {
  it("va del día 1 de hace 3 meses a ayer, a lo más 125 días (≈ 100 días el 10-dic)", () => {
    const d = diasDeRelleno("2026-12-10");
    expect(d[0]).toBe("2026-09-01");
    expect(d.at(-1)).toBe("2026-12-09");
    expect(d).toHaveLength(100);
    for (let i = 0; i < 400; i += 3) {
      const r = diasDeRelleno(sumar("2026-01-01", i));
      expect(r.length).toBeLessThanOrEqual(125);
      expect(r.length).toBeGreaterThan(80);
    }
    // Cruza el año: el 5-ene arranca el 1-oct del año anterior.
    expect(diasDeRelleno("2027-01-05")[0]).toBe("2026-10-01");
    expect(aniosDeRango("2027-01-05")).toEqual(["2026", "2027"]);
    expect(diasDeRelleno("mal")).toEqual([]);
  });
});

const aniosDeRango = (hoy: string) => [...new Set(diasDeRelleno(hoy).map((d) => d.slice(0, 4)))];

describe("rellenarHuecos", () => {
  const args = () => ({
    hoy: "2026-12-10",
    serieUf: serieUf("2026-09-01", "2026-12-31", 40_200),
    serieUtm: [utm("2026-09", 70_000), utm("2026-10", 70_150), utm("2026-11", 70_300), utm("2026-12", 70_500)],
    referenciaFallback: { uf: 41_000, utm: 70_500 },
    ahoraISO: "2026-12-10T12:00:00.000Z",
  });
  it("rellena un hueco con anticipado:false y conserva dólar/euro/IPC ya guardados", async () => {
    h.docs.set("2026-12-02", { fecha: "2026-12-02", usd: 900, eur: 1000, ipc: 0.1 });
    const r = await rellenarHuecos(args());
    expect(r.rellenados).toBe(100);
    expect(h.docs.get("2026-12-02")).toMatchObject({ usd: 900, anticipado: false, faltantes: [], utm: 70_500 });
    expect(h.docs.get("2026-11-15")).toMatchObject({ anticipado: false, faltantes: ["usd", "eur", "ipc"], utm: 70_300 });
    expect(h.docs.has("2026-12-10")).toBe(false);
  });
  it("lee con UNA consulta por rango (no doc por doc) y escribe en un solo lote", async () => {
    const r = await rellenarHuecos(args());
    expect(r.rellenados).toBe(100);
    expect(h.rangos).toBe(1);
    expect(h.gets).toBe(0);
    expect(h.lotes).toBe(1);
  });
  it("sin ninguna referencia (ni oficiales ni respaldo) no rellena nada", async () => {
    const r = await rellenarHuecos({ ...args(), referenciaFallback: {} });
    expect(r.rellenados).toBe(0);
    expect(r.sinReferencia).toBe(true);
  });
  it("sin huecos no escribe", async () => {
    await rellenarHuecos(args());
    h.set.mockClear();
    const r = await rellenarHuecos(args());
    expect(r).toMatchObject({ rellenados: 0, oficialesRespetados: 100 });
    expect(h.set).not.toHaveBeenCalled();
  });
  it("encadena hacia atrás desde el respaldo: 4 meses de deriva (≈ 2 %) no descartan días", async () => {
    const r = await rellenarHuecos({ ...args(), serieUf: serieUf("2026-09-01", "2026-12-31", 40_180) });
    expect(r.descartadosCordura).toBe(0);
  });
});
