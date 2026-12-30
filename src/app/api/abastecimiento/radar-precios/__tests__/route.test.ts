import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  where: vi.fn(),
}));

vi.mock("@/lib/auth/apiAuth", () => ({ verifyRequestAuth: m.auth }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      where: (...a: unknown[]) => {
        m.where(...a);
        return { get: async () => ({ docs: [] }) };
      },
    }),
  }),
}));

import { GET } from "../route";

const peticion = () =>
  ({ url: "http://x/api/abastecimiento/radar-precios?recursoId=r1", headers: new Headers() }) as never;

beforeEach(() => vi.clearAllMocks());

describe("GET /api/abastecimiento/radar-precios", () => {
  it("sin organización en la sesión responde 400 y no consulta Firestore", async () => {
    m.auth.mockResolvedValue({ uid: "u", organizationId: undefined, error: null });
    const res = await GET(peticion());
    expect(res.status).toBe(400);
    expect(m.where).not.toHaveBeenCalled();
  });

  it.each(["CLIENTE", "ITO", "SUBCONTRATISTA", "RRHH", "CONTADOR"])(
    "rol %s: 403 y no consulta las OC",
    async (rol) => {
      m.auth.mockResolvedValue({ uid: "u", organizationId: "org_a", role: "editor", rolAplicacion: rol, error: null });
      expect((await GET(peticion())).status).toBe(403);
      expect(m.where).not.toHaveBeenCalled();
    },
  );

  it("rol lector: 403 aunque tenga rol de aplicación", async () => {
    m.auth.mockResolvedValue({ uid: "u", organizationId: "org_a", role: "lector", rolAplicacion: "ADMIN", error: null });
    expect((await GET(peticion())).status).toBe(403);
  });

  it("filtra por la organización de la sesión", async () => {
    m.auth.mockResolvedValue({ uid: "u", organizationId: "org_a", role: "editor", rolAplicacion: "PRESUPUESTADOR", error: null });
    await GET(peticion());
    expect(m.where).toHaveBeenCalledWith("organizationId", "==", "org_a");
  });
});
