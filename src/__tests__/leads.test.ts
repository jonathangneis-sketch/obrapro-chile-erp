import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEAD_LIMITES,
  erroresPorCampo,
  esSpam,
  leadSchema,
} from "@/components/landing/leadSchema";

// ── Mocks de la ruta: sin Firestore ni Redis reales ──────────────────────────
const registrar = vi.fn();
vi.mock("@/lib/repositories/LeadsRepository", () => ({
  LeadsRepository: { registrar: (...a: unknown[]) => registrar(...a) },
}));
const checkRateLimit = vi.fn();
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: (...a: unknown[]) => checkRateLimit(...a),
  getClientIp: () => "203.0.113.7",
}));

const valido = { email: "Ana@Constructora.cl ", empresa: " Constructora Ana SpA " };

describe("leadSchema — campos requeridos y normalización", () => {
  it("acepta el mínimo (correo + empresa) y normaliza", () => {
    const r = leadSchema.safeParse(valido);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.email).toBe("ana@constructora.cl");
    expect(r.data.empresa).toBe("Constructora Ana SpA");
    expect(r.data.origen).toBe("otro");
    expect(r.data.nombre).toBeUndefined();
    expect(r.data.mensaje).toBeUndefined();
  });

  it("exige correo", () => {
    const r = leadSchema.safeParse({ empresa: "Constructora Ana SpA" });
    expect(r.success).toBe(false);
    if (!r.success) expect(erroresPorCampo(r.error)).toHaveProperty("email");
  });

  it("exige empresa de al menos 2 caracteres", () => {
    for (const empresa of [undefined, "", " ", "A"]) {
      const r = leadSchema.safeParse({ email: "ana@x.cl", empresa });
      expect(r.success, `empresa=${JSON.stringify(empresa)}`).toBe(false);
      if (!r.success) expect(erroresPorCampo(r.error)).toHaveProperty("empresa");
    }
  });

  it("rechaza correos mal formados", () => {
    for (const email of ["", "sin-arroba", "a@", "@b.cl", "a b@c.cl"]) {
      expect(leadSchema.safeParse({ email, empresa: "Ana SpA" }).success, email).toBe(false);
    }
  });

  it("descarta nombre y mensaje vacíos", () => {
    const r = leadSchema.safeParse({ ...valido, nombre: "  ", mensaje: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.nombre).toBeUndefined();
      expect(r.data.mensaje).toBeUndefined();
    }
  });

  it("rechaza un origen desconocido", () => {
    expect(leadSchema.safeParse({ ...valido, origen: "facebook" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valido, origen: "precios" }).success).toBe(true);
  });
});

describe("leadSchema — límites de largo", () => {
  it.each([
    ["empresa", { ...valido, empresa: "x".repeat(LEAD_LIMITES.empresa + 1) }],
    ["nombre", { ...valido, nombre: "x".repeat(LEAD_LIMITES.nombre + 1) }],
    ["mensaje", { ...valido, mensaje: "x".repeat(LEAD_LIMITES.mensaje + 1) }],
    ["email", { ...valido, email: `${"a".repeat(LEAD_LIMITES.email)}@x.cl` }],
  ])("rechaza %s por sobre el máximo", (campo, entrada) => {
    const r = leadSchema.safeParse(entrada);
    expect(r.success).toBe(false);
    if (!r.success) expect(erroresPorCampo(r.error)).toHaveProperty(campo);
  });

  it("acepta exactamente el máximo permitido", () => {
    const r = leadSchema.safeParse({
      ...valido,
      empresa: "x".repeat(LEAD_LIMITES.empresa),
      mensaje: "y".repeat(LEAD_LIMITES.mensaje),
    });
    expect(r.success).toBe(true);
  });
});

describe("honeypot", () => {
  it("un campo `website` relleno marca el envío como spam", () => {
    expect(esSpam({ website: "http://spam.example" })).toBe(true);
    expect(esSpam({ website: "  x " })).toBe(true);
  });
  it("vacío o ausente no es spam", () => {
    expect(esSpam({})).toBe(false);
    expect(esSpam({ website: "" })).toBe(false);
    expect(esSpam({ website: "   " })).toBe(false);
  });
});

describe("POST /api/leads", () => {
  const post = async (body: unknown, headers: Record<string, string> = {}) => {
    const { POST } = await import("@/app/api/leads/route");
    return POST(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  };

  beforeEach(() => {
    registrar.mockReset().mockResolvedValue({ id: "abc", repetido: false });
    checkRateLimit.mockReset().mockResolvedValue({ allowed: true, remaining: 4, resetInMs: 0 });
  });

  it("guarda un lead válido y responde solo { ok: true }", async () => {
    const res = await post(valido);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(registrar).toHaveBeenCalledTimes(1);
    expect(registrar.mock.calls[0][0]).toMatchObject({ email: "ana@constructora.cl" });
  });

  it("400 con errores por campo si faltan requeridos, sin guardar", async () => {
    const res = await post({ email: "no-es-correo" });
    expect(res.status).toBe(400);
    const j = await res.json();
    expect(j.campos).toHaveProperty("email");
    expect(j.campos).toHaveProperty("empresa");
    expect(registrar).not.toHaveBeenCalled();
  });

  it("400 si el cuerpo no es JSON", async () => {
    const res = await post("{no json");
    expect(res.status).toBe(400);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("honeypot relleno: responde éxito idéntico pero NO guarda", async () => {
    const res = await post({ ...valido, website: "http://spam.example" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(registrar).not.toHaveBeenCalled();
  });

  it("429 con Retry-After cuando se excede el límite, sin guardar", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetInMs: 90_000 });
    const res = await post(valido);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("90");
    expect(registrar).not.toHaveBeenCalled();
  });

  it("el límite se evalúa por IP, con 5 solicitudes cada 10 minutos", async () => {
    await post(valido);
    expect(checkRateLimit).toHaveBeenCalledWith("leads:203.0.113.7", {
      maxRequests: 5,
      windowMs: 600_000,
    });
  });

  it("413 si el cuerpo supera el tamaño máximo", async () => {
    const res = await post({ ...valido, mensaje: "x".repeat(20_000) });
    expect(res.status).toBe(413);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("500 genérico (sin filtrar el error interno) si falla el guardado", async () => {
    registrar.mockRejectedValue(new Error("secreto interno de Firestore"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post(valido);
    spy.mockRestore();
    expect(res.status).toBe(500);
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain("secreto");
  });
});
