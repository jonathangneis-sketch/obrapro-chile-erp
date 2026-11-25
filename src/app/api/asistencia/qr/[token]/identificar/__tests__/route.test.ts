import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rl: vi.fn(),
  tokenGet: vi.fn(),
  trabGet: vi.fn(),
  donde: vi.fn(),
}));

vi.mock("@/lib/security/rateLimit", () => ({ checkRateLimitAsync: m.rl, rateLimitHeaders: () => ({}) }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => {
      if (nombre === "qr_tokens") return { doc: () => ({ get: m.tokenGet }) };
      const q: { where: (...a: unknown[]) => unknown; get: typeof m.trabGet } = {
        where: (...a: unknown[]) => {
          m.donde(...a);
          return q;
        },
        get: m.trabGet,
      };
      return q;
    },
  }),
}));

import { POST } from "../route";

const RUT_ANA = "12.345.678-5";

const llamar = (cuerpo: unknown, token = "tok") =>
  POST(
    new Request("http://x", {
      method: "POST",
      headers: { "x-forwarded-for": "1.2.3.4", "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ token }) },
  );

const doc = (id: string, data: Record<string, unknown>) => ({ id, data: () => data });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.rl.mockResolvedValue({ allowed: true, remaining: 5, resetIn: 1000, limit: 60 });
  m.tokenGet.mockResolvedValue({
    exists: true,
    data: () => ({ activo: true, organizationId: "org1", proyectoId: "obra1" }),
  });
  m.trabGet.mockResolvedValue({
    docs: [
      doc("12345678-5", { rut: "12345678-5", nombres: "Ana", apellidos: "Pérez", estado: "activo", sueldoBase: 900000 }),
      doc("alea1", { rut: "15.000.000-9", nombres: "Beto", apellidos: "Soto", estado: "licencia" }),
      doc("alea2", { rut: "16.000.000-7", nombres: "Carla", apellidos: "Rojas", estado: "finiquitado" }),
    ],
  });
});

describe("POST /api/asistencia/qr/[token]/identificar", () => {
  it("devuelve solo id, nombres y apellidos de la persona que escribió su RUT", async () => {
    const res = await llamar({ rut: RUT_ANA });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "12345678-5", nombres: "Ana", apellidos: "Pérez" });
  });

  it("acepta el RUT con o sin puntos y guion", async () => {
    expect((await llamar({ rut: "123456785" })).status).toBe(200);
    expect((await llamar({ rut: "12345678-5" })).status).toBe(200);
  });

  it("encuentra fichas con id aleatorio por su campo rut", async () => {
    const res = await llamar({ rut: "15000000-9" });
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe("alea1");
  });

  it("nunca devuelve sueldo ni otros datos de la ficha", async () => {
    const texto = JSON.stringify(await (await llamar({ rut: RUT_ANA })).json());
    expect(texto).not.toContain("900000");
    expect(texto).not.toContain("sueldo");
  });

  it("lee solo la organización y la obra del QR", async () => {
    await llamar({ rut: RUT_ANA });
    expect(m.donde).toHaveBeenCalledWith("organizationId", "==", "org1");
    expect(m.donde).toHaveBeenCalledWith("proyectoId", "==", "obra1");
  });

  it("RUT con dígito verificador malo: 422 y no consulta la base", async () => {
    const res = await llamar({ rut: "12345678-9" });
    expect(res.status).toBe(422);
    expect(m.trabGet).not.toHaveBeenCalled();
    expect(m.tokenGet).not.toHaveBeenCalled();
  });

  it.each([{}, { rut: 123 }, { rut: null }, { rut: "" }])("cuerpo sin RUT utilizable %j: 422", async (cuerpo) => {
    expect((await llamar(cuerpo)).status).toBe(422);
  });

  it("cuerpo que no es JSON: 400", async () => {
    expect((await llamar("no-json")).status).toBe(400);
  });

  it("RUT válido que no está en la obra: 404 genérico", async () => {
    const res = await llamar({ rut: "10000000-8" });
    expect(res.status).toBe(404);
  });

  it("un trabajador finiquitado responde igual que uno inexistente", async () => {
    const finiquitado = await llamar({ rut: "16000000-7" });
    const inexistente = await llamar({ rut: "10000000-8" });
    expect(finiquitado.status).toBe(404);
    expect(await finiquitado.json()).toEqual(await inexistente.json());
  });

  it("QR inexistente: 404; QR revocado: 403", async () => {
    m.tokenGet.mockResolvedValueOnce({ exists: false });
    expect((await llamar({ rut: RUT_ANA })).status).toBe(404);
    m.tokenGet.mockResolvedValueOnce({ exists: true, data: () => ({ activo: false, organizationId: "o", proyectoId: "p" }) });
    expect((await llamar({ rut: RUT_ANA })).status).toBe(403);
    expect(m.trabGet).not.toHaveBeenCalled();
  });

  it("QR mal formado: 422", async () => {
    m.tokenGet.mockResolvedValueOnce({ exists: true, data: () => ({ activo: true }) });
    expect((await llamar({ rut: RUT_ANA })).status).toBe(422);
  });

  it("límite de solicitudes: 429 sin tocar la base, aun con RUT correcto", async () => {
    m.rl.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 1000, limit: 60 });
    const res = await llamar({ rut: RUT_ANA });
    expect(res.status).toBe(429);
    expect(m.tokenGet).not.toHaveBeenCalled();
  });

  it("falla interna: 500 sin filtrar el error", async () => {
    m.trabGet.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ rut: RUT_ANA });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});
