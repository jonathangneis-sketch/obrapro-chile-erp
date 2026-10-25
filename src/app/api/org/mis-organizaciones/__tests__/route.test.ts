import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verificarSesionStaff: vi.fn(),
  get: vi.fn(),
  docGet: vi.fn(),
  where: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.verificarSesionStaff }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true }),
  getClientIp: () => "1.1.1.1",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      where: (...a: unknown[]) => {
        m.where(...a);
        return { limit: () => ({ get: m.get }) };
      },
      doc: () => ({ get: m.docGet }),
    }),
  }),
}));

import { GET } from "../route";
import { aWorkspaceResumen } from "@/lib/org/workspaceResumen";

const doc = (id: string, data: Record<string, unknown>) => ({ id, data: () => data });

beforeEach(() => {
  vi.clearAllMocks();
  m.verificarSesionStaff.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "emp1" } });
});

describe("aWorkspaceResumen", () => {
  it("entiende el campo tipoCuenta del registro y toma el rol del miembro", () => {
    expect(
      aWorkspaceResumen("emp1", { nombre: "Constructora X", tipoCuenta: "empresa", members: { u1: "owner" }, rut: "76543210-3" }, "u1"),
    ).toEqual({ id: "emp1", nombre: "Constructora X", tipo: "empresa", rut: "76543210-3", rol: "owner" });
  });
});

describe("GET /api/org/mis-organizaciones", () => {
  it("lista las organizaciones del usuario con la activa primero", async () => {
    m.get.mockResolvedValue({
      docs: [
        doc("org_u1", { nombre: "Admin (Personal)", tipo: "personal", members: { u1: "owner" } }),
        doc("emp1", { nombre: "Constructora X", tipoCuenta: "empresa", members: { u1: "owner" } }),
      ],
    });
    const r = await GET(new NextRequest("http://localhost/api/org/mis-organizaciones"));
    const body = await r.json();
    expect(r.status).toBe(200);
    expect(body.workspaces.map((w: { id: string }) => w.id)).toEqual(["emp1", "org_u1"]);
  });

  it("agrega la organización activa si la consulta no la trajo", async () => {
    m.get.mockResolvedValue({ docs: [] });
    m.docGet.mockResolvedValue({ exists: true, id: "emp1", data: () => ({ nombre: "Constructora X", members: { u1: "owner" } }) });
    const body = await (await GET(new NextRequest("http://localhost/api/org/mis-organizaciones"))).json();
    expect(body.workspaces[0].nombre).toBe("Constructora X");
  });

  it("respeta el rechazo de la sesión", async () => {
    m.verificarSesionStaff.mockResolvedValue({ ok: false, status: 401, error: "x" });
    const r = await GET(new NextRequest("http://localhost/api/org/mis-organizaciones"));
    expect(r.status).toBe(401);
    expect(m.get).not.toHaveBeenCalled();
  });
});
