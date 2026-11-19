import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Cron de indicadores: una fuente colgada ya no agota la función en silencio
 * (19-nov-2026); cada consulta tiene tope, se reintenta una vez y, si igual
 * falla, el aviso dice qué indicador faltó.
 */
const h = vi.hoisted(() => ({
  existentes: new Set<string>(),
  set: vi.fn(async () => undefined),
  aviso: vi.fn(async () => ({ alertaNueva: true, correoEnviado: true })),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: (id: string) => ({
        get: async () => ({ exists: h.existentes.has(id) }),
        set: h.set,
      }),
    }),
  }),
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.aviso }));

import { GET } from "../route";

const req = (token = "secreto") =>
  ({ headers: { get: (k: string) => (k.toLowerCase() === "authorization" ? `Bearer ${token}` : null) } }) as never;

const hoy = () => new Date().toISOString().split("T")[0];
const ayer = () => new Date(Date.now() - 86_400_000).toISOString().split("T")[0];

function respuesta(valor: number) {
  return new Response(JSON.stringify({ serie: [{ fecha: "x", valor }] }), { status: 200 });
}

beforeEach(() => {
  vi.clearAllMocks();
  h.existentes = new Set([ayer()]);
  process.env.CRON_SECRET = "secreto";
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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
    expect(h.set).toHaveBeenCalledWith(expect.objectContaining({ fecha: hoy(), uf: 41_364.17 }), { merge: true });
    expect(f).toHaveBeenCalledTimes(5);
    for (const llamada of f.mock.calls as unknown as [string, RequestInit][]) {
      expect(llamada[1].signal).toBeInstanceOf(AbortSignal);
    }
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("una falla puntual de la fuente se reintenta y el día queda guardado", async () => {
    let primera = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (primera && url.endsWith("/uf")) {
          primera = false;
          throw new Error("fetch failed");
        }
        return respuesta(1);
      }),
    );
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(h.set).toHaveBeenCalledTimes(1);
  });

  it("si la fuente no responde, avisa nombrando el indicador y responde 502 (no se queda colgado)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
      }),
    );
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(h.set).not.toHaveBeenCalled();
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { origen: string; detalle: string[] };
    expect(falla.origen).toBe("indicadores");
    expect(falla.detalle.join(" ")).toMatch(/no respondió en 8 s/);
  });
});
