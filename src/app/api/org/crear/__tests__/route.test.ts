/**
 * POST /api/org/crear — alta de organización con RUT validado y único.
 *
 * Fija las propiedades de la Parte C punto 1:
 *   1. El RUT se valida en el SERVIDOR (el cliente ya no es la única barrera).
 *   2. Se guarda NORMALIZADO.
 *   3. Dos organizaciones con el mismo RUT no pueden coexistir (transacción).
 *   4. Una sesión del Portal del Trabajador no puede crear una organización.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { checkRateLimit, verifyIdToken, registrarAuditoria, registrarReclamoRut, estado } =
  vi.hoisted(() => ({
    checkRateLimit: vi.fn(),
    verifyIdToken: vi.fn(),
    registrarAuditoria: vi.fn(),
    registrarReclamoRut: vi.fn(),
    estado: {
      /** Documentos existentes, por ruta `coleccion/id` (reclamos y organizaciones). */
      reclamos: {} as Record<string, unknown>,
      escrituras: [] as unknown[],
    },
  }));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit,
  getClientIp: () => "1.2.3.4",
  RATE_LIMIT_CONFIGS: { AUTH: { maxRequests: 10, windowMs: 60_000 } },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken }),
  adminDb: () => db,
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria }));
vi.mock("@/lib/services/reclamoRut", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/reclamoRut")>()),
  registrarReclamoRut,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: vi.fn() }));

/** Firestore mínimo con `runTransaction` sobre la colección de reclamos. */
const db = {
  collection(col: string) {
    return {
      doc(id: string) {
        return {
          __col: col,
          id,
          async set(data: unknown) {
            estado.escrituras.push({ col, id, data });
          },
        };
      },
    };
  },
  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const tx = {
      async get(ref: { __col: string; id: string }) {
        const datos = estado.reclamos[`${ref.__col}/${ref.id}`];
        return { exists: Boolean(datos), id: ref.id, data: () => datos };
      },
      set(ref: { __col: string; id: string }, data: unknown) {
        estado.escrituras.push({ col: ref.__col, id: ref.id, data });
        if (ref.__col === "rut_empresas") {
          estado.reclamos[`${ref.__col}/${ref.id}`] = data;
        }
      },
    };
    return fn(tx);
  },
};

import { POST } from "../route";

function post(body: unknown, token = "Bearer t") {
  return POST(
    new NextRequest("http://localhost/api/org/crear", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: token,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  estado.reclamos = {};
  estado.escrituras = [];
  checkRateLimit.mockResolvedValue({ allowed: true });
  registrarReclamoRut.mockResolvedValue("reclamo-1");
  verifyIdToken.mockResolvedValue({
    uid: "u1",
    email: "admin@empresa.cl",
  });
});

describe("POST /api/org/crear", () => {
  it("crea la organización con el RUT normalizado", async () => {
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Constructora SpA",
      rut: "76.543.210-3",
    });
    expect(r.status).toBe(200);
    const org = estado.escrituras.find(
      (e) => (e as { col: string }).col === "organizaciones",
    ) as { data: { rut: string; razonSocial: string } };
    expect(org.data.rut).toBe("76543210-3");
    expect(org.data.razonSocial).toBe("Constructora SpA");
  });

  it("guarda el correo de contacto y la constancia de aceptación de términos", async () => {
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Constructora SpA",
      rut: "76.543.210-3",
      aceptaTerminos: true,
      versionTerminos: "2026-07",
    });
    expect(r.status).toBe(200);
    const org = estado.escrituras.find(
      (e) => (e as { col: string }).col === "organizaciones",
    ) as { data: Record<string, unknown> };
    expect(org.data.emailContacto).toBe("admin@empresa.cl");
    expect(org.data.consentimientoTerminos).toMatchObject({
      version: "2026-07",
      aceptadoPor: "u1",
      ip: "1.2.3.4",
    });
    const usuario = estado.escrituras.find(
      (e) => (e as { col: string }).col === "usuarios",
    ) as { data: Record<string, unknown> };
    expect(usuario.data.consentimientoTerminos).toMatchObject({ version: "2026-07" });
  });

  it("sin aceptación no inventa una constancia", async () => {
    await post({ tipoCuenta: "personal", nombre: "Ana Pérez", rut: "" });
    const org = estado.escrituras.find(
      (e) => (e as { col: string }).col === "organizaciones",
    ) as { data: Record<string, unknown> };
    expect(org.data).not.toHaveProperty("consentimientoTerminos");
    expect(org.data.emailContacto).toBe("admin@empresa.cl");
  });

  it("rechaza un RUT con dígito verificador incorrecto", async () => {
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Constructora SpA",
      rut: "76.543.210-0",
    });
    expect(r.status).toBe(400);
    expect(estado.escrituras).toHaveLength(0);
  });

  it("rechaza basura como RUT", async () => {
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Constructora SpA",
      rut: "no-es-rut",
    });
    expect(r.status).toBe(400);
  });

  it("no permite dos organizaciones con el mismo RUT", async () => {
    estado.reclamos["rut_empresas/765432103"] = { rut: "76543210-3" };
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Otra SpA",
      rut: "76543210-3",
    });
    expect(r.status).toBe(409);
    expect(estado.escrituras).toHaveLength(0);
    const cuerpo = await r.json();
    expect(cuerpo).toMatchObject({ codigo: "RUT_DUPLICADO", puedeReclamar: true });
  });

  it("la misma empresa con distinto formato de RUT también choca", async () => {
    estado.reclamos["rut_empresas/765432103"] = { rut: "76543210-3" };
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Otra SpA",
      rut: "765432103", // sin puntos ni guion
    });
    expect(r.status).toBe(409);
  });

  it("una cuenta personal no exige RUT", async () => {
    const r = await post({
      tipoCuenta: "personal",
      nombre: "Cuenta Personal",
      rut: "",
    });
    expect(r.status).toBe(200);
  });

  it("rechaza una sesión del Portal del Trabajador", async () => {
    verifyIdToken.mockResolvedValue({ uid: "u1", portal: true });
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Constructora SpA",
      rut: "76.543.210-3",
    });
    expect(r.status).toBe(403);
    expect(estado.escrituras).toHaveLength(0);
  });

  it("exige token", async () => {
    const r = await post({ tipoCuenta: "empresa", nombre: "X" }, "");
    expect(r.status).toBe(401);
  });

  it("exige nombre", async () => {
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "  ",
      rut: "76543210-3",
    });
    expect(r.status).toBe(400);
  });

  it("respeta el límite de altas por IP", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    const r = await post({
      tipoCuenta: "empresa",
      nombre: "Constructora SpA",
      rut: "76543210-3",
    });
    expect(r.status).toBe(429);
    expect(estado.escrituras).toHaveLength(0);
  });

  it("empresa nueva: abre la prueba gratis del plan Constructora en la misma transacción", async () => {
    const r = await post({ tipoCuenta: "empresa", nombre: "Constructora SpA", rut: "76.543.210-3" });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    const sub = estado.escrituras.find((e) => (e as { col: string }).col === "subscriptions") as {
      id: string;
      data: Record<string, unknown>;
    };
    expect(sub.id).toBe(cuerpo.organizationId);
    expect(sub.data).toMatchObject({ plan: "pro", estado: "trialing", origen: "prueba_gratis" });
    expect(cuerpo.pruebaHasta).toBe(sub.data.venceEn);
  });

  it("una cuenta personal no recibe prueba", async () => {
    await post({ tipoCuenta: "personal", nombre: "Ana", rut: "" });
    expect(estado.escrituras.some((e) => (e as { col: string }).col === "subscriptions")).toBe(false);
  });

  it("RUT tomado por una organización viva + reclamarRut: crea la empresa SIN tocar el reclamo ajeno y abre el reclamo", async () => {
    estado.reclamos["rut_empresas/765432103"] = { rut: "76543210-3", organizationId: "empresa_otro_1" };
    estado.reclamos["organizaciones/empresa_otro_1"] = { members: { otro: "owner" } };
    const r = await post({ tipoCuenta: "empresa", nombre: "La Real SpA", rut: "76.543.210-3", reclamarRut: true });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo).toMatchObject({ ok: true, rutEnRevision: true });
    // El reclamo sigue siendo de la otra organización.
    expect(estado.reclamos["rut_empresas/765432103"]).toMatchObject({ organizationId: "empresa_otro_1" });
    expect(estado.escrituras.some((e) => (e as { col: string }).col === "rut_empresas")).toBe(false);
    expect(registrarReclamoRut).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        rutCanonico: "76543210-3",
        organizacionReclamante: cuerpo.organizationId,
        organizacionActual: "empresa_otro_1",
      }),
    );
  });

  it("un reclamo de una organización dada de baja ya no bloquea el RUT", async () => {
    estado.reclamos["rut_empresas/765432103"] = { rut: "76543210-3", organizationId: "empresa_vieja_1" };
    estado.reclamos["organizaciones/empresa_vieja_1"] = { members: {}, eliminadaEn: "2026-11-01T00:00:00.000Z" };
    const r = await post({ tipoCuenta: "empresa", nombre: "Nueva SpA", rut: "76.543.210-3" });
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(estado.reclamos["rut_empresas/765432103"]).toMatchObject({ organizationId: cuerpo.organizationId });
    expect(registrarReclamoRut).not.toHaveBeenCalled();
  });
});
