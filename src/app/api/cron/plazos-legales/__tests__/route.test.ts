import { beforeEach, describe, expect, it, vi } from "vitest";

/** R03-02: el cron avisa de plazos Ley Karin / ARCOP por vencer o vencidos. */
const h = vi.hoisted(() => ({
  autorizado: true,
  org: {} as Record<string, unknown>,
  karin: [] as Record<string, unknown>[],
  arcop: [] as Record<string, unknown>[],
  marcadorExiste: false,
  correo: vi.fn(async (...args: unknown[]) => ({ ok: args.length >= 0 })),
  notificar: vi.fn(async () => ({ creada: true })),
  avisarFalla: vi.fn(async () => ({})),
  marcadorSet: vi.fn(async () => undefined),
  marcadorBorrar: vi.fn(async () => undefined),
  /** false = el plan de esa organización no incluye Capital Humano. */
  plan: {} as Record<string, boolean>,
}));

const ts = (d: Date) => ({ toDate: () => d });
const haceDias = (n: number) => new Date(Date.now() - n * 86_400_000);

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => ({
      get: async () => ({ docs: [{ id: "org-a", data: () => h.org }] }),
      where: () => ({
        get: async () => ({
          docs: (nombre === "denuncias_karin" ? h.karin : h.arcop).map((d, i) => ({
            id: `doc${i}`,
            data: () => d,
          })),
        }),
      }),
      doc: () => ({
        create: async () => {
          if (h.marcadorExiste) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
        },
        set: h.marcadorSet,
        delete: h.marcadorBorrar,
      }),
    }),
  }),
}));
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => h.autorizado }));
// El recorrido por tandas se prueba en su propio archivo.
vi.mock("@/lib/services/recorrerOrganizaciones", () => ({
  recorrerOrganizaciones: async ({ procesar }: { procesar: (o: unknown) => Promise<void> }) => {
    await procesar({ id: "org-a", data: () => h.org });
    return { procesadas: 1, conError: 0, terminado: true, yaTerminado: false };
  },
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));
vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: h.notificar }));
vi.mock("@/lib/services/email/plazosLegales", () => ({ notificarPlazosLegales: h.correo }));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: async (orgId: string) =>
    h.plan[orgId] === false ? { ok: false, status: 402, error: "plan" } : { ok: true },
}));

import { GET } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  h.autorizado = true;
  h.org = { emailRrhh: "rrhh@empresa.cl", nombre: "Constructora A" };
  h.karin = [];
  h.arcop = [];
  h.marcadorExiste = false;
  h.plan = {};
});

describe("GET /api/cron/plazos-legales", () => {
  it("sin secreto responde 401 y no hace nada", async () => {
    h.autorizado = false;
    const res = await GET({} as never);
    expect(res.status).toBe(401);
    expect(h.correo).not.toHaveBeenCalled();
  });

  it("denuncia Karin vencida: envía un correo con código y tipo, sin descripción ni nombres", async () => {
    h.karin = [
      {
        estado: "ingresada",
        fechaDenuncia: ts(haceDias(40)),
        tokenSeguimiento: "KARIN-2026-ABC",
        tipo: "acoso_laboral",
        descripcion: "texto sensible",
        denuncianteNombre: "Ana Pérez",
      },
    ];
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    expect(h.correo).toHaveBeenCalledTimes(1);
    const p = (h.correo.mock.calls[0] as unknown[])[0] as { items: Record<string, unknown>[]; destinatario: string };
    expect(p.destinatario).toBe("rrhh@empresa.cl");
    expect(p.items).toHaveLength(1);
    expect(p.items[0]).toMatchObject({ origen: "karin", codigo: "KARIN-2026-ABC", severidad: "vencido" });
    expect(JSON.stringify(p)).not.toMatch(/Ana|sensible/);
    expect(h.marcadorSet).toHaveBeenCalledTimes(1);
  });

  it("si el correo falla, libera la reserva del marcador para reintentar", async () => {
    h.arcop = [{ derecho: "rectificacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    h.correo.mockResolvedValueOnce({ ok: false, error: "rechazado" } as never);
    await GET({} as never);
    expect(h.marcadorBorrar).toHaveBeenCalledTimes(1);
    expect(h.marcadorSet).not.toHaveBeenCalled();
  });

  it("si otra corrida ya reservó el marcador, no envía el correo", async () => {
    h.arcop = [{ derecho: "rectificacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    h.marcadorExiste = true;
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).yaAvisadas).toBe(1);
  });

  it("organización sin Capital Humano en su plan: se omite, sin campana ni correo", async () => {
    h.plan["org-a"] = false;
    h.arcop = [{ derecho: "rectificacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect(h.notificar).not.toHaveBeenCalled();
    expect((await res.json()).organizacionesRevisadas).toBe(0);
  });

  it("solicitud ARCOP vencida entra al resumen", async () => {
    h.arcop = [{ derecho: "rectificacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    await GET({} as never);
    const p = (h.correo.mock.calls[0] as unknown[])[0] as { items: Record<string, unknown>[] };
    expect(p.items[0]).toMatchObject({ origen: "arcop", severidad: "vencido" });
  });

  it("nada pendiente (denuncia resuelta, ARCOP respondida o con plazo holgado): no envía", async () => {
    h.karin = [{ estado: "resuelta", fechaDenuncia: ts(haceDias(90)), tipo: "acoso_laboral" }];
    h.arcop = [
      { derecho: "oposicion", estado: "respondida", creadoEn: ts(haceDias(90)) },
      { derecho: "oposicion", estado: "pendiente", creadoEn: ts(haceDias(1)) },
    ];
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect(h.notificar).not.toHaveBeenCalled();
    expect((await res.json()).sinAlertas).toBe(1);
  });

  it("sin destinatario: avisarFalla crítica y no envía correo", async () => {
    h.org = { nombre: "Sin correo" };
    h.arcop = [{ derecho: "cancelacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect(h.avisarFalla).toHaveBeenCalledWith(
      expect.objectContaining({ origen: "plazos-legales", gravedad: "critica" }),
    );
  });

  it("sin destinatario: la alerta lleva la organización como discriminador (no tapa a otra org)", async () => {
    h.org = { nombre: "Sin correo" };
    h.arcop = [{ derecho: "cancelacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    await GET({} as never);
    expect(h.avisarFalla).toHaveBeenCalledWith(expect.objectContaining({ claveExtra: "org-a" }));
  });

  it("emailRrhh vacío cae a emailContacto (misma regla que los demás avisos de RRHH)", async () => {
    h.org = { emailRrhh: "  ", emailContacto: "contacto@empresa.cl" };
    h.arcop = [{ derecho: "cancelacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    await GET({} as never);
    expect((h.correo.mock.calls[0] as unknown[])[0]).toMatchObject({ destinatario: "contacto@empresa.cl" });
  });

  it("si ya se avisó hoy, no reenvía", async () => {
    h.marcadorExiste = true;
    h.arcop = [{ derecho: "cancelacion", estado: "pendiente", creadoEn: ts(haceDias(45)) }];
    const res = await GET({} as never);
    expect(h.correo).not.toHaveBeenCalled();
    expect((await res.json()).yaAvisadas).toBe(1);
  });
});
