import { describe, expect, it, vi } from "vitest";

const rl = vi.hoisted(() => vi.fn());
const add = vi.hoisted(() => vi.fn(async () => ({ id: "d" })));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "9.9.9.9" }) }));
vi.mock("@/lib/infrastructure/rateLimiter", async () => ({
  checkRateLimit: rl,
  getClientIp: () => "9.9.9.9",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: vi.fn() }),
  adminDb: () => ({ collection: () => ({ add }) }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { createDenunciaAction } from "../leyKarinActions";

const datos = { organizacionId: "o1", tipo: "acoso_laboral", descripcion: "hechos", anonima: true } as never;

describe("createDenunciaAction — rate limit", () => {
  it("rechaza cuando se excede el tope por IP", async () => {
    rl.mockResolvedValue({ allowed: false });
    await expect(createDenunciaAction(null, datos)).rejects.toThrow(/Demasiadas/);
    expect(add).not.toHaveBeenCalled();
  });
  it("registra cuando está dentro del tope", async () => {
    rl.mockResolvedValue({ allowed: true });
    expect(await createDenunciaAction(null, datos)).toMatch(/^KARIN-/);
  });
});
