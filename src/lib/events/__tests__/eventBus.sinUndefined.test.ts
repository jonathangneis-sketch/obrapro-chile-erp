/**
 * Regresión (21-oct-2026): al publicar eventos de dominio con campos opcionales en
 * `undefined` (por ejemplo `context.obraId` o `payload.obraId` al liquidar o activar
 * un trabajador sin obra asignada), `setDoc()` fallaba con:
 * "Unsupported field value: undefined (found in field context.obraId in document domain_events/...)".
 *
 * El EventBus debe filtrar recursivamente los valores `undefined` con `sinUndefined`
 * antes de llamar a `setDoc`.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const escrituras: Array<{ ref: unknown; data: Record<string, unknown> }> = [];

vi.mock("../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  setDoc: vi.fn(async (ref: unknown, data: Record<string, unknown>) => {
    escrituras.push({ ref, data });
  }),
  serverTimestamp: vi.fn(() => "MOCK_SERVER_TS"),
  setLogLevel: vi.fn(),
}));

vi.mock("./handlers/index", () => ({
  registerEventHandlers: vi.fn(),
}));

import { publishEvent } from "../eventBus";

function tieneUndefined(v: unknown): boolean {
  if (v === undefined) return true;
  if (Array.isArray(v)) return v.some(tieneUndefined);
  if (
    v &&
    typeof v === "object" &&
    Object.getPrototypeOf(v) === Object.prototype
  ) {
    return Object.values(v).some(tieneUndefined);
  }
  return false;
}

describe("eventBus — nunca escribe campos undefined a domain_events", () => {
  beforeEach(() => {
    escrituras.length = 0;
  });

  it("elimina obraId undefined en payload y context antes de setDoc", async () => {
    await publishEvent(
      "rrhh.remuneracion.liquidada.v1",
      {
        trabajadorId: "t-123",
        obraId: undefined,
        liquido: 500000,
      },
      {
        tenantId: "org-1",
        obraId: undefined,
        actor: { userId: "user-1", source: "ui" },
      },
    );

    expect(escrituras).toHaveLength(1);
    const dataGuardada = escrituras[0].data;

    expect(dataGuardada.payload).not.toHaveProperty("obraId");
    expect(dataGuardada.context).not.toHaveProperty("obraId");
    expect(tieneUndefined(dataGuardada)).toBe(false);
  });
});
