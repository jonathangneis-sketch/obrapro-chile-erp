import { beforeEach, describe, expect, it, vi } from "vitest";

/** A9: si Upstash falla se avisa (aviso, una vez al día) y el flujo no se rompe. */
const h = vi.hoisted(() => ({ avisarFalla: vi.fn(async () => ({})) }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));

import { UpstashRateLimiter } from "../upstashRateLimiter";
import { reiniciarAvisosLimitador } from "../avisoLimitadorDegradado";

const CFG = { maxRequests: 5, windowMs: 60_000 };

beforeEach(() => {
  vi.clearAllMocks();
  reiniciarAvisosLimitador();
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
