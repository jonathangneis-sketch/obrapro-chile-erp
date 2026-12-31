import { beforeEach, describe, expect, it, vi } from "vitest";

/** Aviso diario de garantías por vencer: solo campana, solo cantidades. */
const h = vi.hoisted(() => ({
  autorizado: true,
  seguimiento: [] as Record<string, unknown>[],
  legales: [] as Record<string, unknown>[],
  falla: false,
  notificar: vi.fn(async () => ({ creada: true })),
  avisarFalla: vi.fn(async () => ({})),
}));

const sumarDias = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(d);
};

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => ({
      get: async () => ({ docs: [{ id: "org-a", data: () => ({}) }] }),
      where: () => ({
        get: async () => {
          if (h.falla) throw new Error("fallo de lectura");
          return { docs: h.legales.map((d, i) => ({ id: `l${i}`, data: () => d })) };
        },
      }),
      doc: () => ({
        collection: () => ({
          get: async () => ({ docs: h.seguimiento.map((d, i) => ({ id: `s${i}`, data: () => d })) }),
        }),
      }),
      _n: nombre,
    }),
  }),
}));
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => h.autorizado }));
// El recorrido por tandas se prueba en su propio archivo.
vi.mock("@/lib/services/recorrerOrganizaciones", () => ({
  recorrerOrganizaciones: async ({ procesar }: { procesar: (o: unknown) => Promise<void> }) => {
    await procesar({ id: "org-a", data: () => ({}) });
    return { procesadas: 1, conError: 0, terminado: true, yaTerminado: false };
  },
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));
vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: h.notificar }));

import { GET } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  h.autorizado = true;
  h.seguimiento = [];
  h.legales = [];
  h.falla = false;
});

describe("GET /api/cron/garantias", () => {
  it("sin secreto responde 401 y no notifica", async () => {
    h.autorizado = false;
    const res = await GET({} as never);
    expect(res.status).toBe(401);
    expect(h.notificar).not.toHaveBeenCalled();
  });

  it("garantía de licitación por vencer: una campana con cantidades, sin datos de la garantía", async () => {
    h.seguimiento = [
      { garantias: [{ estado: "emitida", vencimiento: sumarDias(3), numero: "BG-12345", banco: "Banco X", monto: 9_999_999 }] },
    ];
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    expect(h.notificar).toHaveBeenCalledTimes(1);
    const arg = (h.notificar.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(arg).toMatchObject({
      organizationId: "org-a",
      evento: "garantias_por_vencer",
      tipo: "error",
      audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"] },
    });
    const texto = JSON.stringify(arg);
    expect(texto).not.toMatch(/BG-12345|Banco X|9999999/);
    expect(String(arg.claveUnica)).toMatch(/^garantias_por_vencer:org-a:\d{4}-\d{2}-\d{2}$/);
    const cuerpo = await res.json();
    expect(cuerpo).toMatchObject({ ok: true, conAvisos: 1 });
  });

  it("garantía legal vencida cuenta y deja el aviso en rojo", async () => {
    h.legales = [{ estado: "Vigente", fechaVencimiento: sumarDias(-5) }];
    await GET({} as never);
    const arg = (h.notificar.mock.calls[0] as unknown[])[0] as { titulo: string; cuerpo: string; tipo: string };
    expect(arg.tipo).toBe("error");
    expect(arg.cuerpo).toMatch(/1 vencida/);
  });

  it("solo por vencer (más de 7 días) avisa como advertencia", async () => {
    h.seguimiento = [{ garantias: [{ estado: "presentada", vencimiento: sumarDias(20) }] }];
    await GET({} as never);
    expect((h.notificar.mock.calls[0] as unknown[])[0]).toMatchObject({ tipo: "warning" });
  });

  it("sin garantías por vencer no avisa", async () => {
    h.seguimiento = [{ garantias: [{ estado: "liberada", vencimiento: sumarDias(1) }, { estado: "emitida", vencimiento: sumarDias(200) }] }];
    h.legales = [{ estado: "Devuelta", fechaVencimiento: sumarDias(-30) }];
    const res = await GET({} as never);
    expect(h.notificar).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({ ok: true, conAvisos: 0 });
  });

  it("si falla la lectura de una organización lo informa sin romper y sin filtrar correos", async () => {
    h.falla = true;
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    const cuerpo = await res.json();
    expect(cuerpo.errores).toHaveLength(1);
    expect(h.avisarFalla).toHaveBeenCalledWith(expect.objectContaining({ origen: "garantias", gravedad: "aviso" }));
  });
});
