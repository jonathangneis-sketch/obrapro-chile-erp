import { describe, it, expect, vi, beforeEach } from "vitest";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";

// Mock dependencies
vi.mock("@/lib/firebase", () => ({
  auth: { currentUser: { uid: "test-user" } },
  db: {},
  isFirebaseReady: true,
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  writeBatch: vi.fn(() => ({
    set: vi.fn(),
    commit: vi.fn().mockResolvedValue(true),
  })),
  serverTimestamp: vi.fn(),
}));

vi.mock("@/lib/engines/CalculationEngine", () => ({
  CalculationEngine: {
    generateAuditLog: vi.fn().mockResolvedValue({ integrityHash: "fake-hash" }),
  },
}));

describe("estadoHerramientaService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("debe lanzar error si el payload excede los 800KB", async () => {
    // Generar un string gigante (1MB+)
    const giantString = "a".repeat(900000);
    const payload = { data: giantString };

    await expect(
      estadoHerramientaService.guardar("proyecto-1", "presupuesto", payload),
    ).rejects.toThrow(/PAYLOAD_TOO_LARGE/);
  });

  it("debe permitir payloads pequeños y retornar el estado", async () => {
    // Mock cargar to return null (no previo)
    vi.spyOn(estadoHerramientaService, "cargar").mockResolvedValueOnce({
      estado: null,
      origen: "ninguno",
    });

    const payload = { data: "normal size" };
    const result = await estadoHerramientaService.guardar(
      "proyecto-1",
      "presupuesto",
      payload,
    );

    expect(result.data).toEqual(payload);
    expect(result.version).toBe(1);
    expect(result.integrityHash).toBe("fake-hash");
  });
});
