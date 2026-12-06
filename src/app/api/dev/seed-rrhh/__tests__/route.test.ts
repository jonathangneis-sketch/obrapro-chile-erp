import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  db: null as DbMemoria | null,
  fallarCommit: false,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: h.verificarSesionStaff,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    const base = h.db!.db;
    if (!h.fallarCommit) return base;
    return {
      ...base,
      batch: () => {
        const b = base.batch();
        return {
          ...b,
          commit: async () => {
            throw new Error("fallo-commit-secreto");
          },
        };
      },
    };
  },
}));

vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromDate: (d: Date) => ({ toDate: () => d }) },
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));

const req = () =>
  new Request("http://localhost/api/dev/seed-rrhh", {
    method: "POST",
    headers: { authorization: "Bearer tok" },
  });

beforeEach(() => {
  vi.clearAllMocks();
  h.fallarCommit = false;
  h.db = crearDbMemoria();
  h.verificarSesionStaff.mockResolvedValue({
    ok: true,
    sesion: {
      uid: "u1",
      organizationId: "org_A",
      role: "owner",
      rolAplicacion: "SUPER_ADMIN",
    },
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/dev/seed-rrhh", () => {
  it("en producción (NODE_ENV=production) devuelve 404 sin revisar sesión ni escribir nada", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    const { POST } = await import("../route");
    const res = await POST(req());
    expect(res.status).toBe(404);
    expect(h.verificarSesionStaff).not.toHaveBeenCalled();
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("sin sesión staff devuelve 401 y no escribe datos mock", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    h.verificarSesionStaff.mockResolvedValue({
      ok: false,
      status: 401,
      error: "No autorizado.",
    });
    const { POST } = await import("../route");
    const res = await POST(req());
    expect(res.status).toBe(401);
    expect(h.db!.escrituras).toHaveLength(0);
  });

  it("camino feliz y aislamiento multi-tenant: siembra 10 trabajadores únicamente en la organización del token", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    const { POST } = await import("../route");
    const res = await POST(req());
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; message: string };
    expect(json.success).toBe(true);

    const trabajadores = h.db!.escriturasEn("trabajadores/");
    const asistencias = h.db!.escriturasEn("asistencia_diaria/");
    expect(trabajadores).toHaveLength(10);
    expect(asistencias).toHaveLength(10);
    expect(
      h.db!.escrituras.every((e) => e.data?.organizationId === "org_A"),
    ).toBe(true);
  });

  it("error al confirmar el batch devuelve 500 sin exponer detalles crudos", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "test");
    h.fallarCommit = true;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { POST } = await import("../route");
    const res = await POST(req());
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("fallo-commit-secreto");
  });
});
