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
      doc: (id: string) => ({
        get: async () => ({ exists: h.docs.has(id), data: () => h.docs.get(id) }),
        set: (data: Record<string, unknown>, opts: unknown) => h.set(id, data, opts),
      }),
    }),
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
    expect(f).toHaveBeenCalledTimes(5);
    for (const llamada of f.mock.calls as unknown as [string, RequestInit][]) {
      expect(llamada[1].signal).toBeInstanceOf(AbortSignal);
    }
    expect(h.aviso).not.toHaveBeenCalled();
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
    expect(h.aviso).not.toHaveBeenCalled();
  }, 15_000);

  it("un día con faltantes se completa en la corrida siguiente", async () => {
    h.docs.set(hoy(), { fecha: hoy(), faltantes: ["eur"] });
    const f = vi.fn(async () => respuesta(9));
    vi.stubGlobal("fetch", f);
    await GET(req());
    expect(f).toHaveBeenCalledTimes(5);
    expect(guardado(hoy())).toMatchObject({ eur: 9, faltantes: [] });
  });

  it("sin UF o sin UTM no guarda el día y el aviso nombra qué faltó (502)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/utm")) {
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
    expect(h.aviso).toHaveBeenCalledTimes(1);
  }, 15_000);
});
