import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  avances: vi.fn(),
  rl: vi.fn(),
}));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.rl }));
vi.mock("@/lib/services/avanceObrasServidor", () => ({ avancesDeOrganizacion: m.avances }));

import { POST } from "../route";

const llamar = (cuerpo: unknown) =>
  POST(
    new NextRequest("http://localhost/api/proyectos/avances", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org-a", rolAplicacion: "JEFE_TERRENO" } });
  m.rl.mockResolvedValue({ allowed: true });
  m.avances.mockResolvedValue({ p1: 87.5 });
});

describe("POST /api/proyectos/avances", () => {
  it("sin sesión responde con el estado de la sesión y no calcula", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    const res = await llamar({ ids: ["p1"] });
    expect(res.status).toBe(401);
    expect(m.avances).not.toHaveBeenCalled();
  });

  it("la organización sale del token, no del cuerpo", async () => {
    const res = await llamar({ ids: ["p1"], organizationId: "org-b" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ avances: { p1: 87.5 } });
    expect(m.avances).toHaveBeenCalledWith("org-a", ["p1"]);
  });

  it("cuerpo que no es JSON: 400", async () => {
    const res = await llamar("no es json");
    expect(res.status).toBe(400);
    expect(m.avances).not.toHaveBeenCalled();
  });

  it("sin empresa en la cuenta: 403", async () => {
    m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "", rolAplicacion: "ADMIN" } });
    const res = await llamar({ ids: ["p1"] });
    expect(res.status).toBe(403);
  });

  it("respeta el tope por usuario", async () => {
    m.rl.mockResolvedValue({ allowed: false });
    const res = await llamar({ ids: ["p1"] });
    expect(res.status).toBe(429);
    expect(m.avances).not.toHaveBeenCalled();
  });

  it("un error interno no se filtra al navegador", async () => {
    m.avances.mockRejectedValue(new Error("detalle interno de Firestore"));
    const res = await llamar({ ids: ["p1"] });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("detalle interno");
  });
});
