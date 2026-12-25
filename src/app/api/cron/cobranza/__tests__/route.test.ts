import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Cron de cobranza: aviso en la campana + correo (SIEMPRE simulado aquí) a la
 * administración, solo por facturas emitidas vencidas, sin datos personales.
 */
const h = vi.hoisted(() => ({
  orgs: [] as { id: string; data: Record<string, unknown> }[],
  facturas: {} as Record<string, Record<string, unknown>[]>,
  plan: {} as Record<string, boolean>,
  notificar: vi.fn(async () => ({ creada: true })),
  correo: vi.fn(async () => ({ ok: true })),
  marcadorExiste: false,
  marcadorSet: vi.fn(async () => undefined),
  marcadorBorrar: vi.fn(async () => undefined),
  avisarFalla: vi.fn(async () => ({})),
  adminCorreo: null as string | null,
  secretoValido: true,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => ({
      get: async () => ({ docs: h.orgs.map((o) => ({ id: o.id, data: () => o.data })) }),
      doc: () => ({ create: async () => {
          if (h.marcadorExiste) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
        },
        set: h.marcadorSet,
        delete: h.marcadorBorrar, }),
      where: (_c: string, _o: string, org: string) => ({
        where: () => ({
          get: async () => ({
            docs: nombre === "finanzas_facturacion" ? (h.facturas[org] ?? []).map((f) => ({ data: () => f })) : [],
          }),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: async (orgId: string) =>
    h.plan[orgId] === false ? { ok: false, status: 402, error: "plan" } : { ok: true },
}));
vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: h.notificar }));
vi.mock("@/lib/services/email/avisoCobranza", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/services/email/avisoCobranza")>()),
  enviarAvisoCobranza: h.correo,
}));
vi.mock("@/lib/services/email/adminOrganizacion", () => ({ correoAdministradorOrganizacion: async () => h.adminCorreo }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => h.secretoValido }));

import { GET } from "../route";
import { asuntoAvisoCobranza, htmlAvisoCobranza } from "@/lib/services/email/avisoCobranza";

const vencida = { tipo: "Emitida", estado: "Pendiente", monto: 1_000_000, fechaVencimiento: "2020-01-10", entidad: "Cliente Secreto SpA", numeroFactura: "777" };

beforeEach(() => {
  vi.clearAllMocks();
  h.orgs = [{ id: "org-a", data: { emailAdmin: "admin@empresa.cl", nombre: "Constructora A" } }];
  h.facturas = { "org-a": [vencida] };
  h.plan = {};
  h.marcadorExiste = false;
  h.adminCorreo = null;
  h.secretoValido = true;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("GET /api/cron/cobranza", () => {
  it("sin el secreto del cron responde 401 y no revisa nada", async () => {
    h.secretoValido = false;
    expect((await GET({} as never)).status).toBe(401);
    expect(h.notificar).not.toHaveBeenCalled();
  });

  it("con facturas vencidas avisa en la campana y envía el correo a la administración", async () => {
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    const n = (h.notificar.mock.calls[0] as unknown[])[0] as Record<string, unknown> & { audiencia: { roles: string[] } };
    expect(n).toMatchObject({ organizationId: "org-a", evento: "cobranza_facturas_vencidas", enlace: "/dashboard/finanzas/cxc" });
    expect(n.audiencia.roles).toEqual(["SUPER_ADMIN", "ADMIN", "CONTADOR"]);
    expect(n.claveUnica).toMatch(/^cobranza_vencida:org-a:\d{4}-\d{2}-\d{2}$/);
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "admin@empresa.cl", organizationId: "org-a" });
    expect(h.marcadorSet).toHaveBeenCalledTimes(1);
    expect((await res.json()).correosEnviados).toBe(1);
  });

  it("sin facturas vencidas no avisa ni escribe nada", async () => {
    h.facturas = { "org-a": [{ ...vencida, fechaVencimiento: "2999-01-01" }, { ...vencida, tipo: "Recibida" }] };
    const res = await GET({} as never);
    expect(h.notificar).not.toHaveBeenCalled();
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).conVencidas).toBe(0);
  });

  it("organización sin el módulo Finanzas en su plan: se omite", async () => {
    h.plan["org-a"] = false;
    await GET({} as never);
    expect(h.notificar).not.toHaveBeenCalled();
    expect(h.correo).not.toHaveBeenCalled();
  });

  it("si el correo del día ya salió, no lo repite (la campana usa claveUnica)", async () => {
    h.marcadorExiste = true;
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).yaAvisadas).toBe(1);
  });

  it("sin correo de administración usa el de un administrador; sin ninguno solo queda la campana", async () => {
    h.orgs = [{ id: "org-a", data: { members: { u1: "owner" } } }];
    h.adminCorreo = "dueno@empresa.cl";
    await GET({} as never);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "dueno@empresa.cl" });
    vi.clearAllMocks();
    h.adminCorreo = null;
    const res = await GET({} as never);
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).sinCorreo).toBe(1);
  });

  it("un correo que falla se informa sin la dirección y no deja marcador", async () => {
    h.correo.mockResolvedValueOnce({ ok: false, error: "rechazado para admin@empresa.cl" } as never);
    const res = await GET({} as never);
    const cuerpo = await res.json();
    expect(JSON.stringify(cuerpo)).not.toContain("admin@empresa.cl");
    expect(h.marcadorSet).not.toHaveBeenCalled();
    // La reserva se libera para reintentar en la próxima corrida.
    expect(h.marcadorBorrar).toHaveBeenCalledTimes(1);
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
  });

  it("la campana y el correo no llevan clientes, folios ni nombre de la empresa", async () => {
    await GET({} as never);
    const n = JSON.stringify(h.notificar.mock.calls[0]);
    expect(n).not.toMatch(/Cliente Secreto|777|Constructora A/);
    const resumen = { cantidad: 2, monto: 1_150_000, diasMayorAtraso: 15 };
    const html = htmlAvisoCobranza({ destinatario: "x@y.cl", organizationId: "o", resumen, enlace: "https://obrapro.cl/dashboard/finanzas/cxc" });
    expect(asuntoAvisoCobranza(2)).toBe("Tienes 2 facturas vencidas sin cobrar");
    expect(html).not.toMatch(/Cliente Secreto|777|Constructora A/);
    expect(html).toContain("15 días");
  });

  it("si el envío lanza una excepción, libera la reserva del marcador", async () => {
    h.correo.mockRejectedValueOnce(new Error("sin red"));
    const res = await GET({} as never);
    expect((await res.json()).ok).toBe(true);
    expect(h.marcadorBorrar).toHaveBeenCalledTimes(1);
    expect(h.marcadorSet).not.toHaveBeenCalled();
  });
});
