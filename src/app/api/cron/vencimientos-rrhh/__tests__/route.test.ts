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
  marcadorBorrar: vi.fn(async () => undefined),
  avisarFalla: vi.fn(async () => ({})),
  /** Correo del administrador que devuelve el respaldo (null = no hay administrador). */
  adminCorreo: null as string | null,
  /** Si se define, cada organización tiene SU administrador (prueba de aislamiento). */
  adminPorOrg: null as Record<string, string | null> | null,
  consultadas: [] as string[],
  /** false = el plan de esa organización no incluye Capital Humano. */
  plan: {} as Record<string, boolean>,
  /** Lo que informa el recorrido por tandas (false = el tiempo no alcanzó). */
  terminado: true,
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
      where: () => ({
        get: async () => ({
          docs: nombre === "trabajadores" ? [{ id: "t1", data: () => ({ nombre: "Ana" }) }] : [],
        }),
      }),
    }),
  }),
}));
// El recorrido por tandas se prueba en su propio archivo; aquí basta con que
// entregue las organizaciones en orden.
vi.mock("@/lib/services/recorrerOrganizaciones", () => ({
  recorrerOrganizaciones: async ({ procesar }: { procesar: (o: unknown) => Promise<void> }) => {
    for (const o of h.orgs) await procesar({ id: o.id, data: () => o.data });
    return { procesadas: h.orgs.length, conError: 0, terminado: h.terminado, yaTerminado: false };
  },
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
vi.mock("@/lib/services/email/adminOrganizacion", () => ({
  correoAdministradorOrganizacion: async (orgId: string) => {
    h.consultadas.push(orgId);
    return h.adminPorOrg ? (h.adminPorOrg[orgId] ?? null) : h.adminCorreo;
  },
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => true }));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: async (orgId: string) =>
    h.plan[orgId] === false ? { ok: false, status: 402, error: "plan" } : { ok: true },
}));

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
  h.adminCorreo = null;
  h.adminPorOrg = null;
  h.consultadas = [];
  h.plan = {};
  h.terminado = true;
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
    expect(n.cuerpo).toContain("no salió ningún correo");
    const resumen = await res.json();
    expect(resumen.sinCorreo).toBe(1);
    expect(resumen.conRespaldoAdmin).toBe(0);
    expect(resumen.orgsSinCorreoRrhh).toEqual(["org-a"]);
    // A4: ya no es solo un log: avisa al sistema, con UN aviso resumen por corrida.
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    expect(h.avisarFalla.mock.calls[0]).toEqual([
      expect.objectContaining({ origen: "vencimientos-rrhh", claveExtra: "sin-destino", gravedad: "aviso" }),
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

  it("sin correo de RR.HH. pero con administrador: el correo sale al administrador y se deja dicho", async () => {
    h.orgs = [{ id: "org-a", data: { nombre: "Constructora A", members: { u1: "owner" } } }];
    h.adminCorreo = "admin@empresa.cl";
    const res = await GET({} as never);
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "admin@empresa.cl" });
    // La campana avisa que se usó el respaldo para que el dueño cargue el correo.
    const n = (h.notificar.mock.calls[0] as unknown[])[0] as { cuerpo: string };
    expect(n.cuerpo).toContain("No hay correo de RR.HH. cargado: el correo salió al administrador");
    // El resumen del cron también.
    const resumen = await res.json();
    expect(resumen).toMatchObject({ correosEnviados: 1, sinCorreo: 0, conRespaldoAdmin: 1, orgsSinCorreoRrhh: ["org-a"] });
    expect(h.marcadorSet).toHaveBeenCalledWith(expect.objectContaining({ origenDestinatario: "adminOrg" }));
    // El equipo (ALERTAS_EMAIL) también se entera de que falta cargar el correo,
    // sin datos personales: ni el correo del administrador ni nombres.
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    expect((h.avisarFalla.mock.calls[0] as unknown[])[0]).toMatchObject({ origen: "vencimientos-rrhh", gravedad: "aviso" });
    expect(JSON.stringify(h.avisarFalla.mock.calls[0])).not.toContain("admin@empresa.cl");
  });

  it("dos organizaciones sin correo: cada una usa SU administrador y nunca el de la otra", async () => {
    h.orgs = [
      { id: "org-a", data: { nombre: "A", members: { ua: "owner" } } },
      { id: "org-b", data: { nombre: "B", members: { ub: "owner" } } },
    ];
    h.adminPorOrg = { "org-a": "admin-a@a.cl", "org-b": null };
    await GET({} as never);
    expect(h.consultadas).toEqual(["org-a", "org-b"]);
    // Solo la A tiene a quién escribirle: el correo de la A no se usa para la B.
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "admin-a@a.cl" });
    const avisos = h.avisarFalla.mock.calls.map((c) => (c as unknown as [{ titulo: string; detalle: string[] }])[0]);
    const sinDestino = avisos.find((a) => a.titulo.includes("con vencimientos urgentes"));
    expect(sinDestino).toBeDefined();
    expect(sinDestino!.detalle.join(" ")).toContain("org-b");
    expect(sinDestino!.detalle.join(" ")).not.toContain("org-a");
  });

  it("con correo de RR.HH. no usa el respaldo ni lo anota en el resumen", async () => {
    h.orgs = [{ id: "org-a", data: { emailRrhh: "rrhh@empresa.cl" } }];
    h.adminCorreo = "admin@empresa.cl";
    const res = await GET({} as never);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "rrhh@empresa.cl" });
    const n = (h.notificar.mock.calls[0] as unknown[])[0] as { cuerpo: string };
    expect(n.cuerpo).not.toContain("No hay correo de RR.HH.");
    expect(await res.json()).toMatchObject({ conRespaldoAdmin: 0, orgsSinCorreoRrhh: [] });
  });

  it("sin correo y sin administrador: solo campana + avisarFalla, sin PII (solo orgId y conteos)", async () => {
    h.adminCorreo = null;
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect((await res.json()).sinCorreo).toBe(1);
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    const falla = (h.avisarFalla.mock.calls[0] as unknown[])[0] as { titulo: string; detalle: string[] };
    expect(falla.titulo).toContain("Falta correo de RR.HH.");
    const texto = [falla.titulo, ...falla.detalle].join(" | ");
    expect(texto).toContain("org-a");
    expect(texto).not.toMatch(/Ana|1-9|@/);
  });

  it("los errores de envío no devuelven correos en el resumen", async () => {
    h.orgs = [{ id: "org-a", data: { emailRrhh: "rrhh@empresa.cl" } }];
    h.correo.mockResolvedValueOnce({ ok: false, error: "dirección rechazada: rrhh@empresa.cl" } as never);
    const res = await GET({} as never);
    const cuerpo = await res.json();
    expect(cuerpo.errores).toEqual(["org org-a: dirección rechazada: [correo]"]);
    // El envío falló: la reserva se libera para reintentar, no queda marcador de "enviado".
    expect(h.marcadorBorrar).toHaveBeenCalledTimes(1);
    expect(h.marcadorSet).not.toHaveBeenCalled();
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(h.avisarFalla.mock.calls[0])).not.toContain("rrhh@empresa.cl");
  });

  it("organización sin Capital Humano en su plan: se omite (ni campana ni correo con nombres y RUT)", async () => {
    h.orgs = [
      { id: "org-a", data: { emailRrhh: "rrhh@a.cl" } },
      { id: "org-b", data: { emailRrhh: "rrhh@b.cl" } },
    ];
    h.plan["org-a"] = false;
    const res = await GET({} as never);
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "rrhh@b.cl" });
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect((h.notificar.mock.calls[0] as unknown[])[0]).toMatchObject({ organizationId: "org-b" });
    expect((await res.json()).organizacionesRevisadas).toBe(1);
  });

  it("las empresas de prueba (conocidas o con esPrueba) se saltan: ni campana ni correo", async () => {
    h.orgs = [
      { id: "demo-org-001", data: { emailRrhh: "demo@a.cl" } },
      { id: "org-prueba", data: { emailRrhh: "x@a.cl", esPrueba: true } },
      { id: "org-b", data: { emailRrhh: "rrhh@b.cl" } },
    ];
    const res = await GET({} as never);
    expect(h.correo).toHaveBeenCalledTimes(1);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "rrhh@b.cl" });
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect((h.notificar.mock.calls[0] as unknown[])[0]).toMatchObject({ organizationId: "org-b" });
    expect(h.avisarFalla).not.toHaveBeenCalled();
    expect((await res.json()).organizacionesRevisadas).toBe(1);
  });

  it("muchas organizaciones sin correo: un solo aviso resumen, no uno por organización", async () => {
    h.orgs = Array.from({ length: 30 }, (_, i) => ({ id: `org-${i}`, data: { nombre: `E${i}` } }));
    await GET({} as never);
    expect(h.notificar).toHaveBeenCalledTimes(30);
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
    const falla = (h.avisarFalla.mock.calls[0] as unknown[])[0] as { titulo: string; detalle: string[] };
    expect(falla.titulo).toContain("30 organización(es)");
    expect(falla.detalle.join(" ")).toContain("y 10 más");
  });

  it("si el tiempo no alcanzó lo informa, para que la próxima corrida del día siga", async () => {
    h.terminado = false;
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    expect((await res.json()).terminado).toBe(false);
  });

  it("si no hay alertas urgentes no avisa ni escribe a nadie", async () => {
    h.alertas = [alerta("proximo")];
    await GET({} as never);
    expect(h.notificar).not.toHaveBeenCalled();
    expect(h.correo).not.toHaveBeenCalled();
  });
});
