import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  getUser: vi.fn(),
  setCustomUserClaims: vi.fn(),
  getActivePlan: vi.fn(),
  subGet: vi.fn(),
  subGetTx: vi.fn(),
  pendientes: vi.fn(),
  ordenesFalsa: null as null | { collection: () => { where: () => unknown } },
  refUpdate: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({
    verifyIdToken: m.verifyIdToken,
    getUser: m.getUser,
    setCustomUserClaims: m.setCustomUserClaims,
  }),
  adminDb: () => ({
    collection: () => ({
      doc: () => ({ get: m.subGet }),
      where: () =>
        m.ordenesFalsa
          ? m.ordenesFalsa.collection().where()
          : { where: () => ({ orderBy: () => ({ limit: () => ({ get: m.pendientes }) }) }) },
    }),
    // La marca de vencida relee el documento dentro de una transacción.
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({ get: async () => m.subGetTx(), update: (_r: unknown, v: unknown) => m.refUpdate(v) }),
  }),
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.getActivePlan }));

import { GET } from "../route";
import { crearDbOrdenesFalsa } from "@/lib/testing/dbOrdenesFalsa";

const llamar = () =>
  GET(new NextRequest("http://localhost/api/billing/status", { headers: { Authorization: "Bearer t" } }));

beforeEach(() => {
  vi.clearAllMocks();
  m.ordenesFalsa = null;
  m.verifyIdToken.mockResolvedValue({ uid: "u1", organizationId: "o1", plan: "free" });
  m.getUser.mockResolvedValue({ customClaims: { organizationId: "o1", role: "owner", rolAplicacion: "SUPER_ADMIN", plan: "free" } });
  m.getActivePlan.mockResolvedValue("pro");
  m.subGet.mockResolvedValue({ exists: true, data: () => ({ plan: "pro", estado: "active" }) });
  m.pendientes.mockResolvedValue({ docs: [] });
  // Por omisión la relectura transaccional ve lo mismo que la primera lectura.
  m.subGetTx.mockImplementation(() => m.subGet());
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

describe("GET /api/billing/status — COB-11: estado coherente con lo que aplica el servidor", () => {
  const dia = 86_400_000;
  const sub = (over: Record<string, unknown>) => ({
    exists: true,
    ref: { update: m.refUpdate },
    data: () => ({ plan: "pro", estado: "active", venceEn: new Date(Date.now() + 10 * dia).toISOString(), ...over }),
  });

  it("al día: planEfectivo = plan contratado", async () => {
    m.subGet.mockResolvedValue(sub({}));
    const body = await (await llamar()).json();
    expect(body).toMatchObject({ plan: "pro", planEfectivo: "pro", fase: "vigente", estado: "active" });
  });

  it("vencida dentro de la gracia: estado past_due, sigue el plan y lo dice", async () => {
    m.subGet.mockResolvedValue(sub({ venceEn: new Date(Date.now() - dia).toISOString() }));
    const body = await (await llamar()).json();
    expect(body).toMatchObject({ plan: "pro", planEfectivo: "pro", estado: "past_due", enGracia: true });
    expect(body.graciaHasta).toBeTruthy();
    expect(m.refUpdate).toHaveBeenCalledWith(expect.objectContaining({ estado: "past_due" }));
  });

  it("vencida y pasada la gracia: planEfectivo free (aunque `plan` contratado sea pro)", async () => {
    m.subGet.mockResolvedValue(sub({ estado: "past_due", venceEn: new Date(Date.now() - 30 * dia).toISOString() }));
    const body = await (await llamar()).json();
    expect(body).toMatchObject({ plan: "pro", planEfectivo: "free", estado: "past_due", enGracia: false });
  });

  it("cancelada al vencer y ya vencida: estado cancelled y planEfectivo free", async () => {
    m.subGet.mockResolvedValue(sub({ cancelaAlVencer: true, venceEn: new Date(Date.now() - dia).toISOString() }));
    const body = await (await llamar()).json();
    expect(body).toMatchObject({ planEfectivo: "free", estado: "cancelled", cancelaAlVencer: true });
  });

  it("cancelada al vencer pero vigente: conserva el plan y avisa", async () => {
    m.subGet.mockResolvedValue(sub({ cancelaAlVencer: true }));
    const body = await (await llamar()).json();
    expect(body).toMatchObject({ planEfectivo: "pro", fase: "cancelada_vigente", cancelaAlVencer: true });
  });

  it("sin suscripción: free", async () => {
    m.subGet.mockResolvedValue({ exists: false });
    const body = await (await llamar()).json();
    expect(body).toMatchObject({ plan: "free", planEfectivo: "free" });
  });

  it("pagoEnCurso: true si hay una orden pendiente reciente (la pantalla no ofrece pagar)", async () => {
    m.subGet.mockResolvedValue(sub({}));
    m.pendientes.mockResolvedValue({ docs: [{ data: () => ({ creadoEn: new Date(Date.now() - 60_000).toISOString() }) }] });
    expect((await (await llamar()).json()).pagoEnCurso).toBe(true);
  });

  it("C-1 CARRERA: el pago se confirma entre la primera lectura y la marca de vencida: no se pisa y el cliente sigue con su plan", async () => {
    m.subGet.mockResolvedValue(sub({ venceEn: new Date(Date.now() - dia).toISOString() })); // foto vieja: vencida
    m.subGetTx.mockResolvedValue(sub({ venceEn: new Date(Date.now() + 30 * dia).toISOString() })); // ya renovó
    const body = await (await llamar()).json();
    expect(m.refUpdate).not.toHaveBeenCalled();
    expect(body).toMatchObject({ estado: "active", planEfectivo: "pro", fase: "vigente" });
  });
});

describe("GET /api/billing/status — pagoEnCurso con muchas órdenes abandonadas", () => {
  const viejas = Array.from({ length: 25 }, (_, i) => ({
    creadoEn: new Date(Date.now() - (5 + i) * 3_600_000).toISOString(),
  }));
  const reciente = { creadoEn: new Date(Date.now() - 2 * 60_000).toISOString() };

  it("con 25 órdenes viejas y 1 reciente, pagoEnCurso es true", async () => {
    m.ordenesFalsa = crearDbOrdenesFalsa([...viejas, reciente]).db;
    const body = await (await llamar()).json();
    expect(body.pagoEnCurso).toBe(true);
  });

  it("sin índice ordenado, el respaldo también marca pagoEnCurso", async () => {
    m.ordenesFalsa = crearDbOrdenesFalsa([...viejas, reciente], { sinIndice: true }).db;
    const body = await (await llamar()).json();
    expect(body.pagoEnCurso).toBe(true);
  });

  it("con solo órdenes viejas, pagoEnCurso es false", async () => {
    m.ordenesFalsa = crearDbOrdenesFalsa(viejas).db;
    const body = await (await llamar()).json();
    expect(body.pagoEnCurso).toBe(false);
  });
});

