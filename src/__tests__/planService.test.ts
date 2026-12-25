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
// Más allá de la gracia (DIAS_GRACIA_SUSCRIPCION = 3 días).
const PASADO = new Date(Date.now() - 10 * 86_400_000).toISOString();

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

  it("free si el estado es cancelled (aunque venceEn sea futuro)", async () => {
    h.store.subscriptions["org_A"] = {
      plan: "pro",
      estado: "cancelled",
      venceEn: FUTURO,
    };
    expect(await getActivePlan("org_A")).toBe("free");
  });

  it("C-1: past_due con venceEn futuro (pago que renovó y una escritura vieja pisó el estado) sigue siendo pro", async () => {
    h.store.subscriptions["org_A"] = {
      plan: "pro",
      estado: "past_due",
      venceEn: FUTURO,
    };
    expect(await getActivePlan("org_A")).toBe("pro");
  });
});

describe("getActivePlan — gracia y cancelación al vencer (COB-03 / COB-08)", () => {
  const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

  it("vencida hace 1 día pero dentro de la gracia: sigue el plan pagado", async () => {
    h.store.subscriptions["org_A"] = { plan: "pro", estado: "past_due", venceEn: hace(1) };
    expect(await getActivePlan("org_A")).toBe("pro");
  });

  it("pasada la gracia: gratuito", async () => {
    h.store.subscriptions["org_A"] = { plan: "pro", estado: "past_due", venceEn: hace(10) };
    expect(await getActivePlan("org_A")).toBe("free");
  });

  it("cancelada al vencer: conserva el plan hasta venceEn", async () => {
    h.store.subscriptions["org_A"] = { plan: "pro", estado: "active", venceEn: FUTURO, cancelaAlVencer: true };
    expect(await getActivePlan("org_A")).toBe("pro");
  });

  it("cancelada al vencer y ya vencida: gratuito, sin gracia", async () => {
    h.store.subscriptions["org_A"] = { plan: "pro", estado: "active", venceEn: hace(1), cancelaAlVencer: true };
    expect(await getActivePlan("org_A")).toBe("free");
  });

  it("estado cancelled: gratuito", async () => {
    h.store.subscriptions["org_A"] = { plan: "pro", estado: "cancelled", venceEn: FUTURO };
    expect(await getActivePlan("org_A")).toBe("free");
  });
});
