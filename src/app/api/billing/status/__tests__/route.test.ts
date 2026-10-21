import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  getUser: vi.fn(),
  setCustomUserClaims: vi.fn(),
  getActivePlan: vi.fn(),
  subGet: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    verifyIdToken: m.verifyIdToken,
    getUser: m.getUser,
    setCustomUserClaims: m.setCustomUserClaims,
  }),
  adminDb: () => ({ collection: () => ({ doc: () => ({ get: m.subGet }) }) }),
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.getActivePlan }));

import { GET } from "../route";

const llamar = () =>
  GET(new NextRequest("http://localhost/api/billing/status", { headers: { Authorization: "Bearer t" } }));

beforeEach(() => {
  vi.clearAllMocks();
  m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "o1", plan: "free" });
  m.getUser.mockResolvedValue({ customClaims: { organizationId: "o1", role: "owner", rolAplicacion: "SUPER_ADMIN", plan: "free" } });
  m.getActivePlan.mockResolvedValue("pro");
  m.subGet.mockResolvedValue({ exists: true, data: () => ({ plan: "pro", estado: "active" }) });
});

describe("GET /api/billing/status — claim de plan", () => {
  it("re-estampa el plan pagado conservando los demás claims y avisa al cliente", async () => {
    const body = await (await llamar()).json();
    expect(m.setCustomUserClaims).toHaveBeenCalledWith("u1", {
      organizationId: "o1", role: "owner", rolAplicacion: "SUPER_ADMIN", plan: "pro",
    });
    expect(body.claimsActualizados).toBe(true);
    expect(body.plan).toBe("pro");
  });

  it("no toca nada si el claim ya coincide", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "o1", plan: "pro" });
    const body = await (await llamar()).json();
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
    expect(body.claimsActualizados).toBe(false);
  });

  it("no toca claims de otra organización", async () => {
    m.getUser.mockResolvedValue({ customClaims: { organizationId: "otra", plan: "free" } });
    await llamar();
    expect(m.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it("baja el plan si la suscripción venció", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "o1", plan: "pro" });
    m.getUser.mockResolvedValue({ customClaims: { organizationId: "o1", plan: "pro" } });
    m.getActivePlan.mockResolvedValue("free");
    await llamar();
    expect(m.setCustomUserClaims).toHaveBeenCalledWith("u1", { organizationId: "o1", plan: "free" });
  });
});
