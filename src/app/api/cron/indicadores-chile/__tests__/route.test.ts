import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Cron de indicadores. Historia: el 19-nov-2026 una fuente colgada agotó la
 * función en silencio (Parte 23); del 19 al 24-nov falló cada día por un
 * indicador distinto porque los cinco debían salir juntos (Parte 25). Ahora
 * UF y UTM son obligatorios y el resto se guarda si llega.
 */
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  set: vi.fn<(id: string, data: Record<string, unknown>, opts: unknown) => Promise<void>>(async () => undefined),
  aviso: vi.fn(async () => ({ alertaNueva: true, correoEnviado: true })),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      // Consulta por rango de id (relleno de huecos): `where(documentId, ">=", a).where(documentId, "<=", b).get()`.
      where: (_campo: unknown, op: string, valor: string) => {
        const filtros: [string, string][] = [[op, valor]];
        const consulta = {
          where: (_c: unknown, op2: string, valor2: string) => {
            filtros.push([op2, valor2]);
            return consulta;
          },
          get: async () => ({
            docs: [...h.docs.keys()]
              .filter((id) => filtros.every(([o, v]) => (o === ">=" ? id >= v : o === "<=" ? id <= v : true)))
              .map((id) => ({ id, data: () => h.docs.get(id) })),
          }),
        };
        return consulta;
      },
      doc: (id: string) => ({
        id,
        get: async () => ({ exists: h.docs.has(id), data: () => h.docs.get(id) }),
        set: (data: Record<string, unknown>, opts: unknown) => h.set(id, data, opts),
      }),
    }),
    // Escritura en lote (relleno de huecos): se aplica al confirmar, doc por doc, vía `h.set`.
    batch: () => {
      const ops: { id: string; data: Record<string, unknown>; opts: unknown }[] = [];
      return {
        set: (ref: { id: string }, data: Record<string, unknown>, opts: unknown) => void ops.push({ id: ref.id, data, opts }),
        commit: async () => {
          for (const o of ops) await h.set(o.id, o.data, o.opts);
        },
      };
    },
  }),
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.aviso }));

import { GET } from "../route";
import { valorVigente } from "@/lib/services/indicadores/valorVigente";

const req = (token = "secreto") =>
  ({ headers: { get: (k: string) => (k.toLowerCase() === "authorization" ? `Bearer ${token}` : null) } }) as never;

const dia = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().split("T")[0];
const hoy = () => dia(0);
const ayer = () => dia(-1);
const sello = (d: string) => `${d}T03:00:00.000Z`;

/** Serie de la fuente: hoy vale `valorHoy`; ayer, `valorAyer`. */
function respuesta(valorHoy: number, valorAyer = valorHoy - 1) {
  return new Response(
    JSON.stringify({ serie: [{ fecha: sello(hoy()), valor: valorHoy }, { fecha: sello(ayer()), valor: valorAyer }] }),
    { status: 200 },
  );
}
/** Consultas diarias (las 5 de siempre); las series anuales (`/api/uf/2026`) se cuentan aparte. */
const diarias = (f: { mock: { calls: unknown[][] } }) =>
  f.mock.calls.filter((c) => /\/api\/(uf|utm|dolar|euro|ipc)$/.test(String(c[0])));
/** Avisos de falla crítica (sin gravedad = crítica); los de gravedad "aviso" son del resumen del relleno. */
const criticos = () => h.aviso.mock.calls.filter((c) => ((c as unknown[])[0] as { gravedad?: string }).gravedad !== "aviso");
const guardado = (fecha: string) =>
  (h.set.mock.calls.find((c) => c[0] === fecha) as unknown[] | undefined)?.[1] as Record<string, unknown> | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  h.docs = new Map([[ayer(), { fecha: ayer() }]]);
  process.env.CRON_SECRET = "secreto";
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("valorVigente", () => {
  const serie = [
    { fecha: "2026-11-20T03:00:00.000Z", valor: 3 },
    { fecha: "2026-11-19T03:00:00.000Z", valor: 2 },
    { fecha: "2026-11-01T03:00:00.000Z", valor: 1 },
  ];
  it("toma el valor de ese día, o el más reciente anterior (mensuales, fines de semana)", () => {
    expect(valorVigente(serie, "2026-11-19")).toBe(2);
    expect(valorVigente(serie, "2026-11-25")).toBe(3);
    expect(valorVigente(serie, "2026-11-10")).toBe(1);
  });
  it("sin valor anterior o con datos inválidos devuelve null", () => {
    expect(valorVigente(serie, "2026-10-31")).toBeNull();
    expect(valorVigente(undefined, "2026-11-20")).toBeNull();
    expect(valorVigente([{ fecha: "2026-11-20", valor: "x" as never }], "2026-11-20")).toBeNull();
  });
});

describe("GET /api/cron/indicadores-chile", () => {
  it("rechaza sin el secreto del cron", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await GET(req("otro"))).status).toBe(401);
  });

  it("guarda el día con los cinco indicadores y cada consulta lleva tope de tiempo", async () => {
    const f = vi.fn(async () => respuesta(41_364.17));
    vi.stubGlobal("fetch", f);
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado(hoy())).toMatchObject({ fecha: hoy(), uf: 41_364.17, utm: 41_364.17, faltantes: [] });
    expect(diarias(f)).toHaveLength(5);
    for (const llamada of f.mock.calls as unknown as [string, RequestInit][]) {
      expect(llamada[1].signal).toBeInstanceOf(AbortSignal);
    }
    expect(criticos()).toHaveLength(0);
  });

  it("una falla puntual de la fuente se reintenta y el día queda guardado", async () => {
    let fallas = 2;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (fallas > 0 && url.endsWith("/uf")) {
          fallas--;
          throw new Error("fetch failed");
        }
        return respuesta(1);
      }),
    );
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado(hoy())).toMatchObject({ uf: 1, faltantes: [] });
  }, 15_000);

  it("si fallan solo dólar, euro o IPC, el día se guarda con lo que llegó y se anota qué falta", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/euro") ? new Response("error", { status: 500 }) : respuesta(7),
      ),
    );
    const res = await GET(req());
    expect(res.status).toBe(200);
    const doc = guardado(hoy());
    expect(doc).toMatchObject({ uf: 7, utm: 7, usd: 7, ipc: 7, faltantes: ["eur"] });
    expect(doc).not.toHaveProperty("eur");
    expect((await res.json()).resultados[hoy()]).toBe("ok (faltan: eur)");
    expect(criticos()).toHaveLength(0);
  }, 15_000);

  it("un día con faltantes se completa en la corrida siguiente", async () => {
    h.docs.set(hoy(), { fecha: hoy(), faltantes: ["eur"] });
    const f = vi.fn(async () => respuesta(9));
    vi.stubGlobal("fetch", f);
    await GET(req());
    expect(diarias(f)).toHaveLength(5);
    expect(guardado(hoy())).toMatchObject({ eur: 9, faltantes: [] });
  });

  it("sin UF o sin UTM no guarda el día y el aviso nombra qué faltó (502)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        // Cae el UTM diario y también su serie anual.
        if (url.includes("/api/utm")) {
          throw Object.assign(new Error("timeout"), { name: "TimeoutError" });
        }
        return respuesta(1);
      }),
    );
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(guardado(hoy())).toBeUndefined();
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { origen: string; detalle: string[] };
    expect(falla.origen).toBe("indicadores");
    expect(falla.detalle.join(" ")).toMatch(/faltan utm/);
    expect(falla.detalle.join(" ")).toMatch(/utm no respondió en 8 s/);
    expect(falla.detalle.join(" ")).toMatch(/utm \(serie \d{4}\) no respondió en 8 s/);
  }, 15_000);

  it("el relleno de ayer guarda los valores de AYER, no los de hoy, y hoy y ayer corren a la vez", async () => {
    h.docs = new Map();
    vi.stubGlobal("fetch", vi.fn(async () => respuesta(100, 90)));
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado(hoy())).toMatchObject({ uf: 100 });
    expect(guardado(ayer())).toMatchObject({ uf: 90, utm: 90 });
    expect((await res.json()).resultados[ayer()]).toBe("ok (backfill)");
  });

  it("si la fuente no responde para nada, avisa y responde 502 (no se queda colgado)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
      }),
    );
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(h.set).not.toHaveBeenCalled();
    expect(criticos()).toHaveLength(1);
  }, 15_000);

  it("mindicador caído + llave CMF: el día se guarda con la fuente alterna y queda anotado", async () => {
    process.env.CMF_API_KEY = "llave-de-prueba";
    try {
      const claves: Record<string, string> = { uf: "UFs", utm: "UTMs", dolar: "Dolares", euro: "Euros", ipc: "IPCs" };
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url.includes("mindicador.cl")) return new Response("x", { status: 500 });
          const codigo = url.split("/recursos_api/")[1].split("/")[0];
          return new Response(
            JSON.stringify({ [claves[codigo]]: [{ Valor: "41.000,50", Fecha: hoy() }] }),
            { status: 200 },
          );
        }),
      );
      const res = await GET(req());
      expect(res.status).toBe(200);
      expect(guardado(hoy())).toMatchObject({ uf: 41_000.5, utm: 41_000.5, faltantes: [], fuente: "api.cmfchile.cl" });
      expect((await res.json()).resultados[hoy()]).toContain("fuente alterna");
      expect(h.aviso).not.toHaveBeenCalled();
    } finally {
      delete process.env.CMF_API_KEY;
    }
  }, 30_000);

  it("ambas fuentes caídas: no guarda, avisa nombrando indicador y que falta la llave (502)", async () => {
    delete process.env.CMF_API_KEY;
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(h.set).not.toHaveBeenCalled();
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { detalle: string[] };
    expect(falla.detalle.join(" ")).toMatch(/faltan uf y utm/);
    expect(falla.detalle.join(" ")).toMatch(/falta CMF_API_KEY/);
  }, 30_000);

  it("si HOY no se puede guardar pero el relleno de ayer sale bien, igual avisa y responde 502", async () => {
    h.docs = new Map(); // ayer también falta: se rellena
    h.set.mockImplementation(async (id: string) => {
      if (id === hoy()) throw new Error("firestore caído");
    });
    vi.stubGlobal("fetch", vi.fn(async () => respuesta(100, 90)));
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(guardado(ayer())).toMatchObject({ uf: 90 });
    expect(criticos()).toHaveLength(1);
  });
});

/**
 * Guardado anticipado (10-dic-2026). La fecha se fija para que la ventana sea
 * determinista: hoy = 10-dic-2026 → se anticipa del 11-dic al 9-ene.
 */
describe("guardado anticipado de la UF", () => {
  const HOY = "2026-12-10";
  const UF_HOY = 41_000;
  const MS = 86_400_000;
  const dias = (desde: string, hasta: string) => {
    const out: string[] = [];
    for (let t = Date.parse(`${desde}T00:00:00Z`); t <= Date.parse(`${hasta}T00:00:00Z`); t += MS) out.push(new Date(t).toISOString().split("T")[0]);
    return out;
  };
  const ufDe = (f: string) => Math.round(UF_HOY * (1 + 0.0002 * ((Date.parse(`${f}T00:00:00Z`) - Date.parse(`${HOY}T00:00:00Z`)) / MS)) * 100) / 100;
  const json = (serie: unknown) => new Response(JSON.stringify({ serie }), { status: 200 });
  /** Medianoche chilena de 2026 en UTC: 04:00Z de invierno (5-abr a 6-sep; el 6-sep no hay medianoche, la primera hora es 01:00 = 04:00Z), 03:00Z de verano. */
  const medianoche = (f: string) => `${f}T0${f >= "2026-04-05" && f <= "2026-09-06" ? 4 : 3}:00:00.000Z`;

  /** mindicador completo: diario y series anuales (UF todo el año; UTM hasta diciembre, sin enero). */
  function fuenteSana(opciones: { sinSerie?: boolean; sinDiario?: boolean; ufSerie?: (f: string) => number } = {}) {
    const ufSerie = opciones.ufSerie ?? ufDe;
    return vi.fn(async (url: string) => {
      const anual = /\/api\/(uf|utm)\/(\d{4})$/.exec(url);
      if (anual) {
        if (opciones.sinSerie) return new Response("x", { status: 500 });
        const [, cod, anio] = anual;
        if (cod === "uf") return json(dias(`${anio}-01-01`, `${anio}-12-31`).map((f) => ({ fecha: medianoche(f), valor: ufSerie(f) })));
        return json(anio === "2026" ? [{ fecha: "2026-09-01T04:00:00.000Z", valor: 70_000 }, { fecha: "2026-10-01T03:00:00.000Z", valor: 70_150 }, { fecha: "2026-11-01T03:00:00.000Z", valor: 70_300 }, { fecha: "2026-12-01T03:00:00.000Z", valor: 70_500 }] : []);
      }
      if (opciones.sinDiario) return new Response("x", { status: 500 });
      if (url.endsWith("/api/uf")) return json([{ fecha: `${HOY}T03:00:00.000Z`, valor: UF_HOY }]);
      if (url.endsWith("/api/utm")) return json([{ fecha: "2026-12-01T03:00:00.000Z", valor: 70_500 }]);
      return json([{ fecha: `${HOY}T03:00:00.000Z`, valor: 900 }]);
    });
  }
  const futuros = () => h.set.mock.calls.map((c) => c[0] as string).filter((id) => id > HOY).sort();
  const anticipadoDe = (d: string) => ({ fecha: d, uf: ufDe(d), utm: 70_500, anticipado: true });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${HOY}T12:00:00Z`));
    h.docs = new Map([["2026-12-09", { fecha: "2026-12-09", uf: 40_990, utm: 70_500 }]]);
    h.set.mockImplementation(async (id: string, data: Record<string, unknown>) => {
      h.docs.set(id, data);
    });
  });
  afterEach(() => vi.useRealTimers());

  it("con la fuente sana guarda hoy como oficial y los días siguientes como anticipados, sin pasar del 9 de enero", async () => {
    vi.stubGlobal("fetch", fuenteSana());
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado(HOY)).toMatchObject({ uf: UF_HOY, utm: 70_500, anticipado: false });
    const f = futuros();
    // 11-dic → 31-dic tienen UTM de diciembre; el 1-9 ene no (la UTM de enero aún no se publica).
    expect(f[0]).toBe("2026-12-11");
    expect(f.at(-1)).toBe("2026-12-31");
    expect(f).toHaveLength(21);
    expect(guardado("2026-12-31")).toMatchObject({ uf: ufDe("2026-12-31"), utm: 70_500, anticipado: true });
    const cuerpo = await res.json();
    expect(cuerpo.anticipado).toMatchObject({ guardados: 21, sinDato: 9, erroresEscritura: 0 });
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("cuando se publica la UTM de enero, la corrida siguiente completa el 1-9 de enero (cruce de año)", async () => {
    const base = fuenteSana();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/api/utm/2027")
          ? json([{ fecha: "2027-01-01T03:00:00.000Z", valor: 70_700 }])
          : base(url),
      ),
    );
    await GET(req());
    expect(futuros().at(-1)).toBe("2027-01-09");
    expect(guardado("2027-01-05")).toMatchObject({ utm: 70_700, anticipado: true, uf: ufDe("2027-01-05") });
    expect(futuros().some((d) => d > "2027-01-09")).toBe(false);
  });

  it("un valor anticipado a +5 % se descarta y se cuenta; el resto se guarda", async () => {
    vi.stubGlobal("fetch", fuenteSana({ ufSerie: (f) => (f === "2026-12-15" ? UF_HOY * 1.05 : ufDe(f)) }));
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado("2026-12-15")).toBeUndefined();
    expect(guardado("2026-12-16")).toBeDefined();
    expect((await res.json()).anticipado.descartadosCordura).toBe(1);
  });

  it("no sobrescribe un documento oficial de un día futuro", async () => {
    h.docs.set("2026-12-20", { fecha: "2026-12-20", uf: 41_050, utm: 70_500 });
    vi.stubGlobal("fetch", fuenteSana());
    const res = await GET(req());
    expect(guardado("2026-12-20")).toBeUndefined();
    expect(h.docs.get("2026-12-20")).toEqual({ fecha: "2026-12-20", uf: 41_050, utm: 70_500 });
    expect((await res.json()).anticipado.oficialesRespetados).toBe(1);
  });

  it("el documento anticipado de HOY se consulta y se reemplaza por el oficial (anticipado: false)", async () => {
    h.docs.set(HOY, { ...anticipadoDe(HOY), uf: 40_999, faltantes: ["usd", "eur", "ipc"] });
    const f = fuenteSana();
    vi.stubGlobal("fetch", f);
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(diarias(f)).toHaveLength(5);
    expect(guardado(HOY)).toMatchObject({ uf: UF_HOY, utm: 70_500, anticipado: false, faltantes: [] });
    expect(String((await res.json()).resultados[HOY])).toBe("ok");
  });

  it("fuente caída y ya hay documento anticipado de hoy: 200, nota clara y SIN aviso crítico", async () => {
    h.docs.set(HOY, { ...anticipadoDe(HOY), faltantes: ["usd", "eur", "ipc"] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    const res = await GET(req());
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo).toMatchObject({ ok: true, fuenteCaida: true });
    expect(cuerpo.resultados[HOY]).toContain("fuente caída; se usa el valor anticipado del día");
    expect(h.aviso).not.toHaveBeenCalled();
    expect(guardado(HOY)).toBeUndefined();
  }, 30_000);

  it("fuente caída varios días seguidos usando el anticipado: aviso de gravedad baja, no crítica", async () => {
    for (const d of ["2026-12-08", "2026-12-09", HOY]) h.docs.set(d, { ...anticipadoDe(d), faltantes: ["usd", "eur", "ipc"] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(h.aviso).toHaveBeenCalledTimes(1);
    expect((h.aviso.mock.calls[0] as unknown[])[0]).toMatchObject({ origen: "indicadores", gravedad: "aviso" });
  }, 30_000);

  it("fuente caída y un día guardado antes con faltantes (UF y UTM presentes): también 200", async () => {
    h.docs.set(HOY, { fecha: HOY, uf: UF_HOY, utm: 70_500, faltantes: ["eur"] });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect((await res.json()).resultados[HOY]).toContain("ya guardado");
    expect(h.aviso).not.toHaveBeenCalled();
  }, 30_000);

  it("fuente caída y SIN dato de hoy: 502 y aviso crítico como antes (aunque ayer haya dato)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(h.aviso).toHaveBeenCalledTimes(1);
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { gravedad?: string; detalle: string[] };
    expect(falla.gravedad).toBeUndefined(); // sin gravedad = crítica por defecto
    expect(falla.detalle.join(" ")).toMatch(/faltan uf y utm/);
  }, 30_000);

  it("un anticipado de hoy SIN UTM no cuenta como dato: 502", async () => {
    h.docs.set(HOY, { fecha: HOY, uf: UF_HOY, anticipado: true });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 500 })));
    expect((await GET(req())).status).toBe(502);
    expect(h.aviso).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("diario caído pero serie anual sana: el valor de hoy sale de la serie y se guarda como oficial", async () => {
    vi.stubGlobal("fetch", fuenteSana({ sinDiario: true }));
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado(HOY)).toMatchObject({ uf: ufDe(HOY), utm: 70_500, anticipado: false, faltantes: ["usd", "eur", "ipc"] });
    expect(String(guardado(HOY)?.fuente)).toContain("serie anual");
    expect(futuros().length).toBeGreaterThan(0);
  }, 30_000);

  it("si el guardado anticipado falla (Firestore), el cron NO se cae: 200 y el error queda en el resumen", async () => {
    h.set.mockImplementation(async (id: string, data: Record<string, unknown>) => {
      if (id > HOY) throw new Error("firestore caído");
      h.docs.set(id, data);
    });
    vi.stubGlobal("fetch", fuenteSana());
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(guardado(HOY)).toMatchObject({ anticipado: false });
    expect((await res.json()).anticipado.erroresEscritura).toBeGreaterThan(0);
  });

  it("si la serie anual no responde, el cron tampoco se cae: 200 y el resumen lo anota", async () => {
    vi.stubGlobal("fetch", fuenteSana({ sinSerie: true }));
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect((await res.json()).anticipado.error).toMatch(/serie anual no disponible/);
    expect(futuros()).toEqual([]);
  }, 30_000);

  it("si falla la LECTURA de Firestore del guardado anticipado, tampoco tumba el cron", async () => {
    const original = h.docs;
    vi.stubGlobal("fetch", fuenteSana());
    // Hoy y ayer se leen bien; los días futuros hacen explotar el get().
    h.docs = new Proxy(original, {
      get(t, prop) {
        if (prop === "has") return (id: string) => {
          if (id > HOY) throw new Error("lectura caída");
          return t.has(id);
        };
        const v = Reflect.get(t, prop, t);
        return typeof v === "function" ? v.bind(t) : v;
      },
    });
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect((await res.json()).anticipado.error).toMatch(/lectura caída/);
  });

  describe("relleno de huecos pasados", () => {
    const UTM_MES: Record<string, number> = { "2026-09": 70_000, "2026-10": 70_150, "2026-11": 70_300, "2026-12": 70_500 };
    const oficial = (d: string) => ({ fecha: d, uf: ufDe(d), utm: UTM_MES[d.slice(0, 7)] });
    /** Firestore con todos los días oficiales del 1-sep al 9-dic, salvo `huecos`. */
    const conHuecos = (huecos: string[]) => {
      h.docs = new Map(dias("2026-09-01", "2026-12-09").filter((d) => !huecos.includes(d)).map((d) => [d, oficial(d)]));
    };
    const rellenados = () => h.set.mock.calls.map((c) => c[0] as string).filter((id) => id < HOY).sort();

    it("un hueco de 3 días se completa con la serie anual (sin llamadas extra), como oficial y con su fuente", async () => {
      conHuecos(["2026-12-01", "2026-12-02", "2026-12-03"]);
      const f = fuenteSana();
      vi.stubGlobal("fetch", f);
      const res = await GET(req());
      expect(res.status).toBe(200);
      expect(rellenados()).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
      expect(guardado("2026-12-02")).toMatchObject({ fecha: "2026-12-02", uf: ufDe("2026-12-02"), utm: 70_500, anticipado: false });
      expect(String(guardado("2026-12-02")?.fuente)).toContain("serie anual");
      expect((await res.json()).relleno).toMatchObject({ rellenados: 3, descartadosCordura: 0, sinDato: 0 });
      // Misma serie: una consulta por código y año, nunca repetida.
      const urls = f.mock.calls.map((c) => String(c[0]));
      expect(urls.filter((u) => u.endsWith("/api/uf/2026"))).toHaveLength(1);
      expect(urls.filter((u) => u.endsWith("/api/utm/2026"))).toHaveLength(1);
      expect(h.aviso).not.toHaveBeenCalled();
    });

    it("cubre un hueco de hace 3 meses (septiembre) para que un período viejo no quede bloqueado", async () => {
      conHuecos(["2026-09-01", "2026-09-02", "2026-09-30"]);
      vi.stubGlobal("fetch", fuenteSana());
      const res = await GET(req());
      expect(rellenados()).toEqual(["2026-09-01", "2026-09-02", "2026-09-30"]);
      expect(guardado("2026-09-30")).toMatchObject({ uf: ufDe("2026-09-30"), utm: 70_000, anticipado: false });
      expect((await res.json()).relleno.revisados).toBe(100); // 1-sep … 9-dic
    });

    it("no pisa oficiales con UF y UTM válidas, pero sí completa uno sin UTM y reemplaza un anticipado pasado", async () => {
      conHuecos([]);
      h.docs.set("2026-12-05", { fecha: "2026-12-05", uf: ufDe("2026-12-05") + 50, utm: 70_500 }); // oficial válido: intacto
      h.docs.set("2026-12-06", { fecha: "2026-12-06", uf: ufDe("2026-12-06") }); // oficial sin UTM: se completa
      h.docs.set("2026-12-07", { ...anticipadoDe("2026-12-07"), uf: 40_000 }); // anticipado de un día ya pasado: se reemplaza
      vi.stubGlobal("fetch", fuenteSana());
      await GET(req());
      expect(guardado("2026-12-05")).toBeUndefined();
      expect(h.docs.get("2026-12-05")).toEqual({ fecha: "2026-12-05", uf: ufDe("2026-12-05") + 50, utm: 70_500 });
      expect(guardado("2026-12-06")).toMatchObject({ uf: ufDe("2026-12-06"), utm: 70_500, anticipado: false });
      expect(guardado("2026-12-07")).toMatchObject({ uf: ufDe("2026-12-07"), anticipado: false });
    });

    it("rechaza valores fuera de cordura (+5 % del oficial anterior), sigue con los demás y avisa", async () => {
      conHuecos(["2026-12-01", "2026-12-02", "2026-12-03"]);
      vi.stubGlobal("fetch", fuenteSana({ ufSerie: (f) => (f === "2026-12-02" ? UF_HOY * 1.05 : ufDe(f)) }));
      const res = await GET(req());
      expect(guardado("2026-12-02")).toBeUndefined();
      expect(guardado("2026-12-01")).toBeDefined();
      expect(guardado("2026-12-03")).toBeDefined();
      expect((await res.json()).relleno.descartadosCordura).toBe(1);
      expect(h.aviso).toHaveBeenCalledTimes(1);
      const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { gravedad: string; claveExtra: string; detalle: string[] };
      expect(falla).toMatchObject({ gravedad: "aviso", claveExtra: `resumen:${HOY}` });
      expect(falla.detalle.join(" ")).toMatch(/Relleno: 1 día\(s\) descartados por valor fuera de ±1,5 %/);
    });

    it("con un oficial previo al rango como referencia, un día muy distinto se descarta", async () => {
      // Oficial del 31-ago (contexto del rango) muy por encima de la serie: el 1-sep no pasa la cordura.
      h.docs = new Map([["2026-08-31", { fecha: "2026-08-31", uf: 44_000, utm: 70_000 }]]);
      vi.stubGlobal("fetch", fuenteSana());
      const res = await GET(req());
      expect(guardado("2026-09-01")).toBeUndefined();
      expect((await res.json()).relleno.descartadosCordura).toBeGreaterThan(0);
    });

    it("sin ningún oficial previo, encadena hacia atrás desde el de ayer y completa los 100 días (sin descartar por la deriva)", async () => {
      h.docs = new Map();
      vi.stubGlobal("fetch", fuenteSana());
      const res = await GET(req());
      const r = (await res.json()).relleno;
      // El 9-dic lo guarda el relleno de ayer (flujo principal); el resto, el relleno de huecos.
      expect(r).toMatchObject({ revisados: 100, rellenados: 99, oficialesRespetados: 1, descartadosCordura: 0, sinDato: 0 });
      expect(rellenados()[0]).toBe("2026-09-01");
      expect(rellenados().at(-1)).toBe("2026-12-09");
      expect(h.set.mock.calls.some((c) => (c[0] as string) < "2026-09-01")).toBe(false);
      expect(h.aviso).not.toHaveBeenCalled();
    });

    it("si la escritura en lote falla, el cron NO se cae (200), el error queda en el resumen y se avisa con gravedad baja", async () => {
      conHuecos(["2026-12-01"]);
      h.set.mockImplementation(async (id: string, data: Record<string, unknown>) => {
        if (id < HOY) throw new Error("firestore caído");
        h.docs.set(id, data);
      });
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.stubGlobal("fetch", fuenteSana());
      const res = await GET(req());
      expect(res.status).toBe(200);
      const cuerpo = await res.json();
      expect(cuerpo.relleno.error).toMatch(/firestore caído/);
      expect(guardado(HOY)).toMatchObject({ anticipado: false });
      expect(cuerpo.anticipado.guardados).toBeGreaterThan(0);
      expect(h.aviso).toHaveBeenCalledTimes(1);
      const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { gravedad: string; detalle: string[] };
      expect(falla.gravedad).toBe("aviso");
      expect(falla.detalle.join(" ")).toMatch(/Relleno de huecos falló: .*firestore caído/);
    });

    it("si falla la LECTURA para el relleno, tampoco tumba el cron y se avisa", async () => {
      vi.stubGlobal("fetch", fuenteSana());
      h.docs = new Proxy(new Map(), {
        get(t, prop) {
          if (prop === "keys") return () => {
            throw new Error("lectura caída");
          };
          const v = Reflect.get(t, prop, t);
          return typeof v === "function" ? v.bind(t) : v;
        },
      });
      const res = await GET(req());
      expect(res.status).toBe(200);
      expect((await res.json()).relleno.error).toMatch(/lectura caída/);
      expect(h.aviso).toHaveBeenCalledTimes(1);
    });
  });

  it("sin silencio: si el guardado anticipado falla, avisa (gravedad baja, una vez por día) y NOMBRA qué falló", async () => {
    h.set.mockImplementation(async (id: string, data: Record<string, unknown>) => {
      if (id > HOY) throw new Error("firestore caído");
      h.docs.set(id, data);
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", fuenteSana());
    await GET(req());
    // El relleno del rango pasado no tiene huecos que avisar; solo el anticipado.
    const llamadas = h.aviso.mock.calls.map((c) => (c as unknown[])[0] as { gravedad?: string; claveExtra?: string; detalle: string[] });
    const resumen = llamadas.filter((l) => l.claveExtra?.startsWith("resumen:"));
    expect(resumen).toHaveLength(1);
    expect(resumen[0]).toMatchObject({ gravedad: "aviso", claveExtra: `resumen:${HOY}` });
    expect(resumen[0].detalle.join(" ")).toMatch(/Guardado anticipado: \d+ escritura\(s\) fallaron/);
  });
});
