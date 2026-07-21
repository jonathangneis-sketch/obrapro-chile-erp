import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * Test de la resolución del plan activo (planService.getActivePlan).
 * Regla de oro: degradar a `free` ante cualquier duda; nunca conceder Pro por defecto.
 */
const h = vi.hoisted(() => {
  const store: { subscriptions: Record<string, Record<string, unknown>> } = {
    subscriptions: {},
  };
  const adminDb = () => ({
    collection: (c: string) => ({
      doc: (id: string) => ({
        get: async () => ({
          exists: store[c as "subscriptions"]?.[id] !== undefined,
          data: () => store[c as "subscriptions"]?.[id],
        }),
      }),
    }),
  });
  const reset = () => {
    store.subscriptions = {};
  };
  return { store, adminDb, reset };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: h.adminDb,
  adminAuth: () => ({}),
}));

import { getActivePlan } from "@/lib/services/planService";

const FUTURO = new Date(Date.now() + 86_400_000).toISOString();
const PASADO = new Date(Date.now() - 86_400_000).toISOString();

beforeEach(() => h.reset());

describe("getActivePlan", () => {
  it("free si la organización no tiene suscripción", async () => {
    expect(await getActivePlan("org_A")).toBe("free");
  });

  it("pro si la suscripción está activa y no vencida", async () => {
    h.store.subscriptions["org_A"] = {
      plan: "pro",
      estado: "active",
      venceEn: FUTURO,
    };
    expect(await getActivePlan("org_A")).toBe("pro");
  });

  it("free si la suscripción está vencida (aunque estado siga 'active')", async () => {
    h.store.subscriptions["org_A"] = {
      plan: "pro",
      estado: "active",
      venceEn: PASADO,
    };
    expect(await getActivePlan("org_A")).toBe("free");
  });

  it("free si el estado no es 'active' (past_due/cancelled)", async () => {
    h.store.subscriptions["org_A"] = {
      plan: "pro",
      estado: "past_due",
      venceEn: FUTURO,
    };
    expect(await getActivePlan("org_A")).toBe("free");
  });
});
