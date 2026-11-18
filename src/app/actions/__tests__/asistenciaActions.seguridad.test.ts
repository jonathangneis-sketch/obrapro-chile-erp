import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  set: vi.fn(async () => undefined),
  update: vi.fn(async () => undefined),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
  adminDb: () => ({
    collection: () => ({
      where: function () {
        return this;
      },
      limit: function () {
        return this;
      },
      get: async () => ({ empty: true, docs: [] }),
      doc: () => ({ set: m.set, update: m.update }),
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { crearQRTokenAction } from "../asistenciaActions";

const entrada = (organizationId: string) => ({
  organizationId,
  proyectoId: "p1",
  proyectoNombre: "Obra",
  geocerca: { lat: 0, lng: 0, radioMetros: 100 },
});

beforeEach(() => vi.clearAllMocks());

describe("crearQRTokenAction — pertenencia a la organización", () => {
  it("rechaza una organización ajena aunque el usuario no tenga claim (legacy)", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1" });
    await expect(crearQRTokenAction("t", entrada("org_otra"))).rejects.toThrow(/No autorizado/);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("rechaza una organización distinta a la del claim", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org_a" });
    await expect(crearQRTokenAction("t", entrada("org_b"))).rejects.toThrow(/No autorizado/);
  });

  it("rechaza al rol de solo lectura", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org_a", role: "lector" });
    await expect(crearQRTokenAction("t", entrada("org_a"))).rejects.toThrow(/solo lectura/);
    expect(m.set).not.toHaveBeenCalled();
  });

  it("crea el QR para la organización del claim", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "org_a", role: "editor" });
    const qr = await crearQRTokenAction("t", entrada("org_a"));
    expect(qr.organizationId).toBe("org_a");
    expect(m.set).toHaveBeenCalledTimes(1);
  });

  it("usuario legacy sin claim puede operar sobre su org personal", async () => {
    m.verifyIdToken.mockResolvedValue({ uid: "u1" });
    const qr = await crearQRTokenAction("t", entrada("org_u1"));
    expect(qr.organizationId).toBe("org_u1");
  });
});
