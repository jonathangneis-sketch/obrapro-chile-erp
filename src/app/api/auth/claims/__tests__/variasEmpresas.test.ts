/**
 * Ida y vuelta entre dos empresas con las rutas reales de cambio y de expulsión
 * sobre una base en memoria (roles_miembros incluido, sin simular).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

type Claims = Record<string, unknown> | null;
const m = vi.hoisted(() => ({
  claims: {} as Record<string, Record<string, unknown> | null>,
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
  adminAuth: () => ({
    verifyIdToken: async (uid: string) => ({ uid, ...(m.claims[uid] ?? {}) }),
    setCustomUserClaims: async (uid: string, c: Claims) => {
      m.claims[uid] = c;
    },
    getUser: async (uid: string) => ({ customClaims: m.claims[uid] ?? undefined }),
    revokeRefreshTokens: async () => {},
  }),
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: async () => "pro" }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: async () => {} }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetInMs: 1 }),
  rateLimitHeaders: () => ({}),
  API_RATE_LIMIT: {},
}));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaffPorIdToken: async () => ({
    ok: true,
    sesion: { uid: "dueno-a", organizationId: "org-a", role: "owner", rolAplicacion: "SUPER_ADMIN" },
  }),
}));

import { POST as cambiar } from "../route";
import { POST as quitar } from "@/app/api/org/remove/route";

const pedir = (ruta: string, cuerpo: unknown) =>
  new NextRequest(`http://localhost${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer t" },
    body: JSON.stringify(cuerpo),
  });
const irA = (organizationId: string) =>
  cambiar(pedir("/api/auth/claims", { idToken: "u1", organizationId, cambiarEmpresa: true }));
const perfil = () => m.db!.docs.get("usuarios/u1");

beforeEach(() => {
  m.db = crearDbMemoria({
    "organizaciones/org-a": { members: { "dueno-a": "owner", u1: "editor" } },
    "organizaciones/org-b": { members: { u1: "owner" } },
    // Miembro antiguo: su rol en A solo está en el perfil, sin roles_miembros.
    "usuarios/u1": { nombre: "Persona", organizationId: "org-a", rolAplicacion: "BODEGUERO" },
  });
  m.claims = { u1: { organizationId: "org-a", role: "editor", rolAplicacion: "BODEGUERO" } };
});

describe("una cuenta en dos empresas", () => {
  it("va a B, vuelve a A y en cada una tiene su propio rol", async () => {
    expect((await irA("org-b")).status).toBe(200);
    expect(perfil()).toMatchObject({ nombre: "Persona", organizationId: "org-b", rolAplicacion: "SUPER_ADMIN" });
    expect(m.claims.u1).toMatchObject({ organizationId: "org-b", role: "owner" });

    expect((await irA("org-a")).status).toBe(200);
    expect(perfil()).toMatchObject({ organizationId: "org-a", rolAplicacion: "BODEGUERO" });
    expect(m.claims.u1).toMatchObject({ organizationId: "org-a", role: "editor", rolAplicacion: "BODEGUERO" });
  });

  it("A lo expulsa mientras trabaja en B: sigue en B y ya no puede volver a A", async () => {
    await irA("org-b");
    expect((await quitar(pedir("/api/org/remove", { targetUid: "u1" }))).status).toBe(200);
    expect(perfil()?.organizationId).toBe("org-b");
    expect(m.claims.u1?.organizationId).toBe("org-b");
    expect((await irA("org-a")).status).toBe(403);
    expect(m.claims.u1?.organizationId).toBe("org-b");
  });
});
