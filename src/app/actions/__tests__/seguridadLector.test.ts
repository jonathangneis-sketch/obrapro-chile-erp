import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  add: vi.fn(async () => ({ id: "n1" })),
  set: vi.fn(async () => undefined),
  update: vi.fn(async () => undefined),
  get: vi.fn(async () => ({ exists: true, data: () => ({ organizacionId: "o1", miembros: [] }) })),
  runTransaction: vi.fn(async () => undefined),
  batchSet: vi.fn(),
  commit: vi.fn(async () => undefined),
}));

vi.mock("@/lib/firebaseAdmin", () => {
  const col = (): unknown => ({ add: m.add, doc: () => ({ set: m.set, update: m.update, get: m.get, id: "x1", collection: col }) , collection: col });
  return {
    adminAuth: () => ({ verifyIdToken: m.verifyIdToken }),
    adminDb: () => ({
      collection: col,
      runTransaction: m.runTransaction,
      batch: () => ({ set: m.batchSet, commit: m.commit }),
    }),
  };
});
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { createCPHSRegistroAction, createActaCPHSAction, updateMiembroCursoAction } from "../cphsActions";
import { createWorkspaceAction } from "../onboardingActions";
import { upsertSeguimiento } from "../licitacionesSeguimiento";
import { pasarAEjecucionE2E } from "../licitaciones";

const lector = { uid: "u", organizationId: "o1", role: "lector" };
const editor = { uid: "u", organizationId: "o1", role: "editor", rolAplicacion: "ADMIN" };

beforeEach(() => vi.clearAllMocks());

describe("rol lector bloqueado en escrituras", () => {
  it("cphs", async () => {
    m.verifyIdToken.mockResolvedValue(lector);
    await expect(createCPHSRegistroAction("t", {})).rejects.toThrow(/solo lectura/);
    await expect(createActaCPHSAction("t", "c", {})).rejects.toThrow(/solo lectura/);
    await expect(updateMiembroCursoAction("t", "c", "m", {})).rejects.toThrow(/solo lectura/);
    expect(m.add).not.toHaveBeenCalled();
  });
  it("onboarding", async () => {
    m.verifyIdToken.mockResolvedValue(lector);
    await expect(
      createWorkspaceAction("t", { nombreOrg: "X", actor: "empresa", rol: "ejecucion", volumen: "1-2", planKey: "p" }),
    ).rejects.toThrow();
    expect(m.commit).not.toHaveBeenCalled();
  });
  it("seguimiento y pasarAEjecucion", async () => {
    m.verifyIdToken.mockResolvedValue(lector);
    expect((await upsertSeguimiento({ idToken: "t", licitacionId: "l", datos: { notasInternas: "a" } })).success).toBe(false);
    const r = await pasarAEjecucionE2E({ idToken: "t", licitacionId: "l", objeto: "o", monto: 1 });
    expect(r.success).toBe(false);
    expect(m.set).not.toHaveBeenCalled();
    expect(m.runTransaction).not.toHaveBeenCalled();
  });
});

describe("lista blanca de campos", () => {
  it("createCPHSRegistroAction ignora estado/organización del cliente", async () => {
    m.verifyIdToken.mockResolvedValue(editor);
    await createCPHSRegistroAction("t", { estado: "vencido", organizacionId: "otra", proyectoId: "p1", extra: 1 } as never);
    const doc = (m.add.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(doc.estado).toBe("vigente");
    expect(doc.organizacionId).toBe("o1");
    expect(doc).not.toHaveProperty("extra");
  });
  it("upsertSeguimiento descarta campos fuera de la lista", async () => {
    m.verifyIdToken.mockResolvedValue({ ...editor, rolAplicacion: "PRESUPUESTADOR" });
    await upsertSeguimiento({ idToken: "t", licitacionId: "l", datos: { notasInternas: "n", proyectoRefId: "hack" } as never });
    const doc = (m.set.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(doc.notasInternas).toBe("n");
    expect(doc).not.toHaveProperty("proyectoRefId");
  });
  it("pasarAEjecucionE2E rechaza objeto vacío", async () => {
    m.verifyIdToken.mockResolvedValue(editor);
    const r = await pasarAEjecucionE2E({ idToken: "t", licitacionId: "l", objeto: " ", monto: 1 });
    expect(r.success).toBe(false);
    expect(m.runTransaction).not.toHaveBeenCalled();
  });
});

describe("seguimiento de licitaciones: solo el equipo de licitaciones", () => {
  it.each(["BODEGUERO", "JEFE_TERRENO", "CONTADOR", "RRHH", "ITO"])(
    "un editor con rol %s no puede guardar seguimiento",
    async (rolAplicacion) => {
      m.verifyIdToken.mockResolvedValue({ ...editor, rolAplicacion });
      const r = await upsertSeguimiento({ idToken: "t", licitacionId: "l", datos: { etapaLocal: "Adjudicadas" } });
      expect(r.success).toBe(false);
      expect(r.error).toMatch(/no gestiona licitaciones/i);
      expect(m.set).not.toHaveBeenCalled();
    },
  );

  it.each(["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "PRESUPUESTADOR"])(
    "un editor con rol %s sí puede guardar seguimiento",
    async (rolAplicacion) => {
      m.verifyIdToken.mockResolvedValue({ ...editor, rolAplicacion });
      const r = await upsertSeguimiento({ idToken: "t", licitacionId: "l", datos: { notasInternas: "ok" } });
      expect(r.success).toBe(true);
      expect(m.set).toHaveBeenCalledTimes(1);
    },
  );
});
