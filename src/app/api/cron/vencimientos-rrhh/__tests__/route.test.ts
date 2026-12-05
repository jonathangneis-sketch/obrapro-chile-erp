import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Parte 24 (20-nov-2026): el cron deja el aviso en la campana aunque la
 * organización no tenga correo, y no lo duplica si corre dos veces el mismo día.
 */
const h = vi.hoisted(() => ({
  orgs: [] as { id: string; data: Record<string, unknown> }[],
  notificar: vi.fn(async () => ({ creada: true })),
  correo: vi.fn(async () => ({ ok: true })),
  alertas: [] as Record<string, unknown>[],
  marcadorExiste: false,
  marcadorSet: vi.fn(async () => undefined),
  avisarFalla: vi.fn(async () => ({})),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => ({
      get: async () => ({ docs: h.orgs.map((o) => ({ id: o.id, data: () => o.data })) }),
      doc: () => ({ get: async () => ({ exists: h.marcadorExiste }), set: h.marcadorSet }),
      where: () => ({
        get: async () => ({
          docs: nombre === "trabajadores" ? [{ id: "t1", data: () => ({ nombre: "Ana" }) }] : [],
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/services/vencimientosRRHHService", () => ({
  calcularVencimientosNomina: () => h.alertas,
}));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    diasFeriadoUsadosPorOrganizacion: async () => ({}),
    contratosPreviosPorOrganizacion: async () => ({}),
  },
}));
vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: h.notificar }));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarVencimientosEmpleador: h.correo }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => true }));

import { GET } from "../route";

const alerta = (nivel: string) => ({
  trabajadorNombre: "Ana",
  rut: "1-9",
  tipo: "contrato",
  detalle: "vence",
  diasRestantes: 3,
  nivel,
  accionSugerida: "renovar",
});

beforeEach(() => {
  vi.clearAllMocks();
  h.alertas = [alerta("vencido"), alerta("critico"), alerta("urgente"), alerta("proximo")];
  h.orgs = [{ id: "org-a", data: { nombre: "Constructora A" } }];
  h.marcadorExiste = false;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("GET /api/cron/vencimientos-rrhh", () => {
  it("sin correo configurado igual avisa en la aplicación (a RRHH y administración) y no manda correo", async () => {
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    expect(h.notificar).toHaveBeenCalledTimes(1);
    const n = (h.notificar.mock.calls[0] as unknown[])[0] as {
      organizationId: string;
      tipo: string;
      cuerpo: string;
      audiencia: { roles: string[] };
      claveUnica: string;
    };
    expect(n.organizationId).toBe("org-a");
    expect(n.audiencia.roles).toEqual(["SUPER_ADMIN", "ADMIN", "RRHH"]);
    expect(n.tipo).toBe("error");
    expect(n.cuerpo).toContain("1 vencido(s), 1 crítico(s) y 1 urgente(s)");
    expect(n.claveUnica).toMatch(/^vencimientos_rrhh:org-a:\d{4}-\d{2}-\d{2}$/);
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).sinCorreo).toBe(1);
    // A4: ya no es solo un log: avisa al sistema, una vez por organización y día.
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    expect(h.avisarFalla.mock.calls[0]).toEqual([
      expect.objectContaining({ origen: "vencimientos-rrhh", claveExtra: "org-a", gravedad: "aviso" }),
    ]);
  });

  it("un emailRrhh vacío o con espacios no gana sobre emailContacto (A5)", async () => {
    h.orgs = [{ id: "org-a", data: { emailRrhh: "   ", emailContacto: " contacto@empresa.cl " } }];
    const res = await GET({} as never);
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "contacto@empresa.cl" });
    expect((await res.json()).sinCorreo).toBe(0);
    expect(h.avisarFalla).not.toHaveBeenCalled();
  });

  it("si el correo del día ya salió (marcador), no lo repite aunque el cron corra de nuevo", async () => {
    h.orgs = [{ id: "org-a", data: { emailRrhh: "rrhh@empresa.cl" } }];
    h.marcadorExiste = true;
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).yaAvisadas).toBe(1);
  });

  it("tras un envío exitoso deja el marcador del día", async () => {
    h.orgs = [{ id: "org-a", data: { emailRrhh: "rrhh@empresa.cl" } }];
    await GET({} as never);
    expect(h.marcadorSet).toHaveBeenCalledTimes(1);
  });

  it("con correo configurado, avisa en la aplicación y además envía el correo", async () => {
    h.orgs = [{ id: "org-a", data: { emailRrhh: "rrhh@empresa.cl" } }];
    const res = await GET({} as never);
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((await res.json()).correosEnviados).toBe(1);
  });

  it("si no hay alertas urgentes no avisa ni escribe a nadie", async () => {
    h.alertas = [alerta("proximo")];
    await GET({} as never);
    expect(h.notificar).not.toHaveBeenCalled();
    expect(h.correo).not.toHaveBeenCalled();
  });
});
