import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  subGet: vi.fn(),
  runTransaction: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaffPorIdToken: m.sesion }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: () => ({ get: m.subGet, collection: () => ({ doc: () => ({}) }) }),
    }),
    runTransaction: m.runTransaction,
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "ts" } }));

import { POST } from "../route";

const llamar = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/billing/cancel", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

const staff = (role: string, rolAplicacion: string) => ({
  ok: true,
  sesion: { uid: "u1", organizationId: "o1", role, rolAplicacion },
});

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue(staff("owner", "SUPER_ADMIN"));
  m.subGet.mockResolvedValue({ exists: true, data: () => ({ plan: "pro", estado: "active" }) });
  m.runTransaction.mockResolvedValue(undefined);
});

describe("POST /api/billing/cancel — quién puede cancelar", () => {
  it("sin token responde 401 y no consulta nada", async () => {
    const res = await llamar({});
    expect(res.status).toBe(401);
    expect(m.sesion).not.toHaveBeenCalled();
  });

  it("token inválido o revocado: se devuelve el estado de la verificación", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida o expirada." });
    const res = await llamar({ idToken: "t" });
    expect(res.status).toBe(401);
    expect(m.runTransaction).not.toHaveBeenCalled();
  });

  it("cuenta de portal: 403", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Esta sección no está disponible para cuentas del portal." });
    const res = await llamar({ idToken: "t" });
    expect(res.status).toBe(403);
    expect(m.runTransaction).not.toHaveBeenCalled();
  });

  it.each([
    ["editor", "BODEGUERO"],
    ["editor", "RRHH"],
    ["editor", "CONTADOR"],
    ["lector", ""],
  ])("miembro %s/%s no puede cancelar el plan (403) y no se toca la suscripción", async (role, rol) => {
    m.sesion.mockResolvedValue(staff(role, rol));
    const res = await llamar({ idToken: "t", reason: "x" });
    expect(res.status).toBe(403);
    expect(m.subGet).not.toHaveBeenCalled();
    expect(m.runTransaction).not.toHaveBeenCalled();
  });

  it("el dueño cancela", async () => {
    const res = await llamar({ idToken: "t", reason: "precio" });
    expect(res.status).toBe(200);
    expect(m.runTransaction).toHaveBeenCalledTimes(1);
  });

  it("un administrador cancela", async () => {
    m.sesion.mockResolvedValue(staff("editor", "ADMIN"));
    const res = await llamar({ idToken: "t" });
    expect(res.status).toBe(200);
  });

  it("plan ya gratuito: 400", async () => {
    m.subGet.mockResolvedValue({ exists: true, data: () => ({ plan: "free" }) });
    const res = await llamar({ idToken: "t" });
    expect(res.status).toBe(400);
    expect(m.runTransaction).not.toHaveBeenCalled();
  });
});

describe("POST /api/billing/cancel — COB-08: no corta lo ya pagado", () => {
  const FUTURO = new Date(Date.now() + 10 * 86_400_000).toISOString();
  const PASADO = new Date(Date.now() - 2 * 86_400_000).toISOString();

  /** Ejecuta la transacción con un `tx` falso y devuelve lo que escribió. */
  async function cancelar() {
    const escrituras: { update: unknown[]; set: unknown[] } = { update: [], set: [] };
    m.runTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => {
      await fn({
        update: (_r: unknown, v: unknown) => escrituras.update.push(v),
        set: (_r: unknown, v: unknown) => escrituras.set.push(v),
      });
    });
    const res = await llamar({ idToken: "t", reason: "precio" });
    return { res, escrituras };
  }

  it("pagada y al día: marca cancelaAlVencer y NO toca plan ni estado", async () => {
    m.subGet.mockResolvedValue({ exists: true, data: () => ({ plan: "pro", estado: "active", venceEn: FUTURO }) });
    const { res, escrituras } = await cancelar();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, cancelaAlVencer: true, venceEn: FUTURO });
    expect(escrituras.update[0]).toMatchObject({ cancelaAlVencer: true });
    expect(escrituras.update[0]).not.toHaveProperty("plan");
    expect(escrituras.update[0]).not.toHaveProperty("estado");
    expect(escrituras.set[0]).toMatchObject({ modo: "al_vencer", planAnterior: "pro" });
  });

  it("ya vencida (o en gracia): no hay nada pagado que conservar, baja a free de inmediato", async () => {
    m.subGet.mockResolvedValue({ exists: true, data: () => ({ plan: "pro", estado: "past_due", venceEn: PASADO }) });
    const { res, escrituras } = await cancelar();
    expect(res.status).toBe(200);
    expect((await res.json()).cancelaAlVencer).toBe(false);
    expect(escrituras.update[0]).toMatchObject({ plan: "free", estado: "cancelled" });
    expect(escrituras.set[0]).toMatchObject({ modo: "inmediata" });
  });

  it("cancelar dos veces: 400 y no vuelve a escribir", async () => {
    m.subGet.mockResolvedValue({
      exists: true,
      data: () => ({ plan: "pro", estado: "active", venceEn: FUTURO, cancelaAlVencer: true }),
    });
    const res = await llamar({ idToken: "t" });
    expect(res.status).toBe(400);
    expect(m.runTransaction).not.toHaveBeenCalled();
  });
});

describe("POST /api/billing/cancel — tipo y largo del motivo", () => {
  it.each([
    ["motivo que no es texto", { reason: { a: 1 } }],
    ["comentario enorme", { reason: "other", comment: "x".repeat(2001) }],
  ])("%s: 400 y no se toca la suscripción", async (_caso, extra) => {
    const res = await llamar({ idToken: "t", ...extra });
    expect(res.status).toBe(400);
    expect(m.runTransaction).not.toHaveBeenCalled();
  });
});
