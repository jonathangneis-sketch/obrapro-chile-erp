import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  crearPago: vi.fn(),
  orgGet: vi.fn(),
  subGet: vi.fn(),
  subDocId: vi.fn(),
  orderSet: vi.fn(),
  pendientes: vi.fn(),
  ordenesFalsa: null as null | { collection: () => { where: () => unknown } },
  FlowConfigErrorFalso: class FlowConfigErrorFalso extends Error {},
}));
const { FlowConfigErrorFalso } = m;

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaffPorIdToken: m.sesion }));
vi.mock("@/lib/services/flowService", () => ({
  flowConfigured: () => true,
  createFlowPayment: m.crearPago,
  FlowConfigError: m.FlowConfigErrorFalso,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => ({
      doc: (id?: string) => {
        if (nombre === "billing_orders") return { set: m.orderSet };
        if (nombre === "subscriptions") {
          m.subDocId(id);
          return { get: m.subGet };
        }
        return { get: m.orgGet };
      },
      where: () =>
        m.ordenesFalsa
          ? m.ordenesFalsa.collection().where()
          : { where: () => ({ orderBy: () => ({ limit: () => ({ get: m.pendientes }) }) }) },
    }),
  }),
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: true, resetIn: 0 }),
  EXPORT_RATE_LIMIT: {},
}));
vi.mock("@/lib/security/apiAuth", () => ({
  getClientIP: () => "1.1.1.1",
  rateLimitedResponse: () => new Response("rl", { status: 429 }),
}));

import { POST } from "../route";
import { crearDbOrdenesFalsa } from "@/lib/testing/dbOrdenesFalsa";

const llamar = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new NextRequest("http://localhost/api/billing/checkout", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );

const staff = (role: string, rolAplicacion: string) => ({
  ok: true,
  sesion: { uid: "u1", organizationId: "org_abc12345", role, rolAplicacion, email: "a@b.cl" },
});

beforeEach(() => {
  vi.clearAllMocks();
  m.ordenesFalsa = null;
  process.env.NEXT_PUBLIC_APP_URL = "https://app.ejemplo.cl";
  m.sesion.mockResolvedValue(staff("owner", "SUPER_ADMIN"));
  m.orgGet.mockResolvedValue({ exists: true });
  m.subGet.mockResolvedValue({ exists: false });
  m.crearPago.mockResolvedValue({ token: "ftok", redirectUrl: "https://flow.cl/pay" });
  m.pendientes.mockResolvedValue({ docs: [] });
});

const ordenPendiente = (over: Record<string, unknown> = {}) => ({
  data: () => ({
    plan: "pro",
    flowUrl: "https://flow.cl/pay?token=previo",
    creadoEn: new Date(Date.now() - 5 * 60_000).toISOString(),
    ...over,
  }),
});

describe("POST /api/billing/checkout", () => {
  it("un miembro sin rol de administración no puede iniciar el pago (403)", async () => {
    m.sesion.mockResolvedValue(staff("editor", "BODEGUERO"));
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(403);
    expect(m.crearPago).not.toHaveBeenCalled();
  });

  it("sesión inválida: se propaga el estado", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida o expirada." });
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(401);
  });

  it("el dueño inicia el pago y se guarda la orden", async () => {
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(200);
    expect(m.orderSet).toHaveBeenCalledTimes(1);
    expect((await res.json()).redirectUrl).toBe("https://flow.cl/pay");
  });

  it("las URL de confirmación y retorno salen de la configuración, no de la cabecera Origin", async () => {
    await llamar({ idToken: "t", plan: "pro" }, { origin: "https://atacante.example" });
    const args = m.crearPago.mock.calls[0][0] as { urlConfirmation: string; urlReturn: string };
    expect(args.urlConfirmation).toBe("https://app.ejemplo.cl/api/billing/webhook");
    expect(args.urlReturn.startsWith("https://app.ejemplo.cl/")).toBe(true);
    expect(JSON.stringify(args)).not.toContain("atacante");
  });

  it("un plan que no se paga online se rechaza (400)", async () => {
    const res = await llamar({ idToken: "t", plan: "free" });
    expect(res.status).toBe(400);
  });

  it("COB-07: urlReturn apunta a la ruta de retorno, que consulta el estado real", async () => {
    await llamar({ idToken: "t", plan: "pro" });
    const args = m.crearPago.mock.calls[0][0] as { urlReturn: string };
    expect(args.urlReturn).toBe("https://app.ejemplo.cl/api/billing/retorno");
  });

  it("guarda el enlace de pago en la orden para poder reutilizarlo", async () => {
    await llamar({ idToken: "t", plan: "pro" });
    expect(m.orderSet.mock.calls[0][0]).toMatchObject({ flowUrl: "https://flow.cl/pay", estado: "pending" });
  });

  it("COB-05: con una orden pendiente reciente del MISMO plan no crea otra: devuelve el enlace previo", async () => {
    m.pendientes.mockResolvedValue({ docs: [ordenPendiente()] });
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ redirectUrl: "https://flow.cl/pay?token=previo", reutilizada: true });
    expect(m.crearPago).not.toHaveBeenCalled();
    expect(m.orderSet).not.toHaveBeenCalled();
  });

  it("COB-05: con una orden pendiente reciente de OTRO plan responde 409 y no crea otra", async () => {
    m.pendientes.mockResolvedValue({ docs: [ordenPendiente({ plan: "estudio" })] });
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(409);
    expect((await res.json()).pagoPendiente).toBe(true);
    expect(m.crearPago).not.toHaveBeenCalled();
  });

  it("una orden pendiente vieja (abandonada, > 30 min) no bloquea un pago nuevo", async () => {
    m.pendientes.mockResolvedValue({
      docs: [ordenPendiente({ creadoEn: new Date(Date.now() - 3 * 3_600_000).toISOString() })],
    });
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(200);
    expect(m.crearPago).toHaveBeenCalledTimes(1);
  });

  it("COB-21: sin correo en la cuenta responde 400 claro y no llama a Flow", async () => {
    m.sesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u1", organizationId: "org_abc12345", role: "owner", rolAplicacion: "SUPER_ADMIN" },
    });
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(400);
    expect(m.crearPago).not.toHaveBeenCalled();
  });

  it("SEC-05: si Flow está mal configurado para producción responde 503 con mensaje claro (no 502 genérico)", async () => {
    m.crearPago.mockRejectedValue(new FlowConfigErrorFalso("config"));
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(503);
    expect(m.orderSet).not.toHaveBeenCalled();
  });

  describe("muchas órdenes pendientes abandonadas", () => {
    const viejas = Array.from({ length: 25 }, (_, i) => ({
      plan: "pro",
      flowUrl: `https://flow.cl/pay?token=vieja${i}`,
      creadoEn: new Date(Date.now() - (5 + i) * 3_600_000).toISOString(),
    }));
    const reciente = {
      plan: "pro",
      flowUrl: "https://flow.cl/pay?token=reciente",
      creadoEn: new Date(Date.now() - 2 * 60_000).toISOString(),
    };

    it("con 25 órdenes viejas y 1 reciente, detecta la reciente y no deja pagar dos veces", async () => {
      // La reciente queda al final del orden de inserción: sin ordenar, quedaba fuera del tope de 20.
      m.ordenesFalsa = crearDbOrdenesFalsa([...viejas, reciente]).db;
      const res = await llamar({ idToken: "t", plan: "pro" });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ redirectUrl: "https://flow.cl/pay?token=reciente", reutilizada: true });
      expect(m.crearPago).not.toHaveBeenCalled();
      expect(m.orderSet).not.toHaveBeenCalled();
    });

    it("si falta el índice ordenado, usa la lectura de respaldo y también detecta la reciente", async () => {
      m.ordenesFalsa = crearDbOrdenesFalsa([...viejas, reciente], { sinIndice: true }).db;
      const res = await llamar({ idToken: "t", plan: "pro" });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ reutilizada: true });
      expect(m.crearPago).not.toHaveBeenCalled();
    });
  });
});


describe("POST /api/billing/checkout: baja de plan con el actual vigente", () => {
  const enDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
  const subscripcion = (over: Record<string, unknown> = {}) => ({
    exists: true,
    data: () => ({ plan: "pro", estado: "active", venceEn: enDias(20), ...over }),
  });

  it("Pro vigente -> Estudio sin confirmar: se rechaza con 409 y no se crea el pago", async () => {
    m.subGet.mockResolvedValue(subscripcion());
    const res = await llamar({ idToken: "t", plan: "estudio" });
    expect(res.status).toBe(409);
    const cuerpo = await res.json();
    expect(cuerpo.codigo).toBe("baja_de_plan_requiere_confirmacion");
    expect(cuerpo.error).toContain("no se devuelve lo ya pagado");
    expect(cuerpo.planActual).toBe("pro");
    expect(m.crearPago).not.toHaveBeenCalled();
    expect(m.orderSet).not.toHaveBeenCalled();
  });

  it("una confirmación que no es el booleano true (texto, 1) tampoco sirve", async () => {
    m.subGet.mockResolvedValue(subscripcion());
    for (const valor of ["true", 1, "si"]) {
      const res = await llamar({ idToken: "t", plan: "estudio", confirmarBajaDePlan: valor });
      expect(res.status).toBe(409);
    }
    expect(m.crearPago).not.toHaveBeenCalled();
  });

  it("Pro vigente -> Estudio con confirmarBajaDePlan true: sigue y crea el pago", async () => {
    m.subGet.mockResolvedValue(subscripcion());
    const res = await llamar({ idToken: "t", plan: "estudio", confirmarBajaDePlan: true });
    expect(res.status).toBe(200);
    expect(m.crearPago).toHaveBeenCalledTimes(1);
    expect(m.orderSet.mock.calls[0][0]).toMatchObject({ plan: "estudio" });
  });

  it("Pro cancelada al vencer pero aún vigente también exige confirmación", async () => {
    m.subGet.mockResolvedValue(subscripcion({ cancelaAlVencer: true }));
    const res = await llamar({ idToken: "t", plan: "estudio" });
    expect(res.status).toBe(409);
  });

  it("Estudio vigente -> Pro (mejora) no pide confirmación", async () => {
    m.subGet.mockResolvedValue(subscripcion({ plan: "estudio" }));
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(200);
    expect(m.crearPago).toHaveBeenCalledTimes(1);
  });

  it("renovar el mismo plan vigente no pide confirmación", async () => {
    m.subGet.mockResolvedValue(subscripcion());
    const res = await llamar({ idToken: "t", plan: "pro" });
    expect(res.status).toBe(200);
  });

  it("Pro vencido y fuera de gracia -> Estudio: no hay nada pagado que perder, sigue", async () => {
    m.subGet.mockResolvedValue(subscripcion({ venceEn: enDias(-30), estado: "past_due" }));
    const res = await llamar({ idToken: "t", plan: "estudio" });
    expect(res.status).toBe(200);
  });

  it("Pro en gracia -> Estudio: no se trata como vigente, sigue", async () => {
    m.subGet.mockResolvedValue(subscripcion({ venceEn: enDias(-1), estado: "past_due" }));
    const res = await llamar({ idToken: "t", plan: "estudio" });
    expect(res.status).toBe(200);
  });

  it("sin suscripción (plan gratuito) -> Estudio no pide confirmación", async () => {
    m.subGet.mockResolvedValue({ exists: false });
    const res = await llamar({ idToken: "t", plan: "estudio" });
    expect(res.status).toBe(200);
  });

  it("la organización sale del token verificado: un orgId en el body no cambia la suscripción leída", async () => {
    m.subGet.mockResolvedValue(subscripcion());
    const res = await llamar({
      idToken: "t",
      plan: "estudio",
      organizationId: "org_ajena999",
      orgId: "org_ajena999",
      planActual: "free",
    });
    expect(res.status).toBe(409);
    expect(m.subDocId).toHaveBeenCalledWith("org_abc12345");
    expect(m.subDocId).not.toHaveBeenCalledWith("org_ajena999");
  });

  it("si no se puede leer la suscripción, no se cobra (503)", async () => {
    m.subGet.mockRejectedValue(new Error("firestore caido"));
    const res = await llamar({ idToken: "t", plan: "estudio" });
    expect(res.status).toBe(503);
    expect(m.crearPago).not.toHaveBeenCalled();
  });
});
