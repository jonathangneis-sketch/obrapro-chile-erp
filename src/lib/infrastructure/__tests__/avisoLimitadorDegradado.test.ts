import { beforeEach, describe, expect, it, vi } from "vitest";

/** A9: si Upstash falla se avisa (aviso, una vez al día) y el flujo no se rompe. */
const h = vi.hoisted(() => ({ avisarFalla: vi.fn(async () => ({})) }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));

import { UpstashRateLimiter } from "../upstashRateLimiter";
import { reiniciarAvisosLimitador } from "../avisoLimitadorDegradado";
import { reiniciarInterruptores } from "../fetchConTimeout";

const CFG = { maxRequests: 5, windowMs: 60_000 };

beforeEach(() => {
  vi.clearAllMocks();
  reiniciarAvisosLimitador();
  reiniciarInterruptores();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 503 })));
});

describe("UpstashRateLimiter cuando Upstash falla", () => {
  it("deja pasar la petición y avisa una sola vez (gravedad aviso)", async () => {
    const rl = new UpstashRateLimiter("https://x.upstash.io", "t");
    const r1 = await rl.checkLimit("ip:1", CFG);
    const r2 = await rl.checkLimit("ip:2", CFG);
    await new Promise((r) => setTimeout(r, 0));
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    expect(h.avisarFalla).toHaveBeenCalledWith(
      expect.objectContaining({ origen: "rate-limiter", gravedad: "aviso", claveExtra: "upstash_fallo" }),
    );
  });

  it("si avisarFalla revienta, la petición igual pasa", async () => {
    h.avisarFalla.mockRejectedValueOnce(new Error("sin base"));
    const rl = new UpstashRateLimiter("https://x.upstash.io", "t");
    await expect(rl.checkLimit("ip:1", CFG)).resolves.toMatchObject({ allowed: true });
  });
});

describe("UpstashRateLimiter: Redis caído NO deja todo abierto (respaldo en memoria)", () => {
  it("tras el máximo permitido bloquea aunque Upstash siga fallando", async () => {
    const rl = new UpstashRateLimiter("https://x.upstash.io", "t");
    const cfg = { maxRequests: 3, windowMs: 60_000 };
    const resultados = [];
    for (let i = 0; i < 5; i++) resultados.push(await rl.checkLimit("login:ip-9", cfg));
    expect(resultados.map((r) => r.allowed)).toEqual([true, true, true, false, false]);
  });

  it("claves distintas no se pisan entre sí", async () => {
    const rl = new UpstashRateLimiter("https://x.upstash.io", "t");
    const cfg = { maxRequests: 1, windowMs: 60_000 };
    expect((await rl.checkLimit("a", cfg)).allowed).toBe(true);
    expect((await rl.checkLimit("b", cfg)).allowed).toBe(true);
    expect((await rl.checkLimit("a", cfg)).allowed).toBe(false);
  });

  it("si Upstash se cuelga, la espera está acotada y se usa el respaldo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_u: unknown, init?: RequestInit) =>
        new Promise((_ok, rechazar) => {
          init?.signal?.addEventListener("abort", () => {
            const e = new Error("aborted");
            e.name = "TimeoutError";
            rechazar(e);
          });
        }),
      ),
    );
    const rl = new UpstashRateLimiter("https://x.upstash.io", "t");
    const t0 = Date.now();
    const r = await rl.checkLimit("colgado", { maxRequests: 2, windowMs: 60_000 });
    expect(Date.now() - t0).toBeLessThan(4_000);
    expect(r.allowed).toBe(true);
  }, 10_000);
});
