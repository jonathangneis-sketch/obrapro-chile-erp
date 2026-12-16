import { beforeEach, describe, expect, it, vi } from "vitest";

/** COB-02/03: recordatorios a 7, 3, 1 días y al vencer, idempotentes, sin datos personales en asunto. */
const h = vi.hoisted(() => ({
  autorizado: true,
  subs: [] as { id: string; data: Record<string, unknown> }[],
  org: { members: { u1: "owner", u2: "editor", u3: "editor" } } as Record<string, unknown>,
  roles: [{ uid: "u2", rolAplicacion: "ADMIN" }, { uid: "u3", rolAplicacion: "BODEGUERO" }] as Record<string, unknown>[],
  usuarios: { u1: "dueno@ejemplo.cl", u2: "admin@ejemplo.cl", u3: "bodega@ejemplo.cl" } as Record<string, string>,
  marcadores: new Set<string>(),
  trasListar: undefined as (() => void) | undefined,
  marcadorSet: vi.fn<(v: unknown) => Promise<undefined>>(async () => undefined),
  marcadorDelete: vi.fn<(id: string) => Promise<undefined>>(async () => undefined),
  subUpdate: vi.fn<(v: unknown) => Promise<undefined>>(async () => undefined),
  enviar: vi.fn(async (p: { destinatario: string; tramo?: string }) => ({ ok: p.destinatario.length > 0 })),
  notificar: vi.fn<(n: unknown) => Promise<{ creada: boolean }>>(async () => ({ creada: true })),
  avisar: vi.fn<(f: unknown) => Promise<object>>(async () => ({})),
}));

vi.mock("@/lib/firebaseAdmin", () => {
  const refDe = (nombre: string, id: string) => ({
    get: async () =>
      nombre === "organizaciones"
        ? { exists: true, data: () => h.org }
        : nombre === "subscriptions"
          ? { exists: true, data: () => h.subs.find((x) => x.id === id)!.data }
          : { exists: h.marcadores.has(id) },
    set: async (v: unknown) => {
      h.marcadores.add(id);
      return h.marcadorSet(v);
    },
    delete: async () => {
      h.marcadores.delete(id);
      return h.marcadorDelete(id);
    },
    update: async (v: Record<string, unknown>) => {
      const s = h.subs.find((x) => x.id === id);
      if (s) s.data = { ...s.data, ...v };
      return h.subUpdate(v);
    },
    _nombre: nombre,
    _id: id,
  });
  return {
    adminAuth: () => ({
      getUsers: async (ids: { uid: string }[]) => ({
        users: ids.filter((i) => h.usuarios[i.uid]).map((i) => ({ uid: i.uid, email: h.usuarios[i.uid], disabled: false })),
      }),
    }),
    adminDb: () => ({
      collection: (nombre: string) => ({
        get: async () => {
          // Foto de la colección al inicio; luego un hook simula un pago que llega después.
          const docs = h.subs.map((s) => {
            const foto = { ...s.data };
            return { id: s.id, data: () => foto, ref: refDe("subscriptions", s.id) };
          });
          h.trasListar?.();
          return { docs };
        },
        where: () => ({ get: async () => ({ docs: h.roles.map((r) => ({ data: () => r })) }) }),
        doc: (id: string) => refDe(nombre, id),
      }),
      runTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          get: (r: { get: () => Promise<unknown> }) => r.get(),
          set: (r: { set: (v: unknown) => Promise<unknown> }, v: unknown) => r.set(v),
          update: (r: { update: (v: Record<string, unknown>) => Promise<unknown> }, v: Record<string, unknown>) => r.update(v),
        }),
    }),
  };
});
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => h.autorizado }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisar }));
vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: h.notificar }));
vi.mock("@/lib/services/email/avisoSuscripcion", () => ({ enviarAvisoSuscripcion: h.enviar }));

import { GET } from "../route";

const dia = 86_400_000;
const en = (dias: number) => new Date(Date.now() + dias * dia).toISOString();
const poner = (data: Record<string, unknown>, id = "org_A") => {
  h.subs = [{ id, data: { plan: "pro", estado: "active", ...data } }];
};

beforeEach(() => {
  vi.clearAllMocks();
  h.autorizado = true;
  h.marcadores.clear();
  h.trasListar = undefined;
  h.subs = [];
  h.org = { members: { u1: "owner", u2: "editor", u3: "editor" } };
  h.usuarios = { u1: "dueno@ejemplo.cl", u2: "admin@ejemplo.cl", u3: "bodega@ejemplo.cl" };
});

const correr = async () => (await GET({} as never)).json();

describe("GET /api/cron/suscripciones", () => {
  it("sin secreto: 401 y no toca nada", async () => {
    h.autorizado = false;
    const res = await GET({} as never);
    expect(res.status).toBe(401);
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it.each([
    [6.5, "7d"],
    [2.5, "3d"],
    [0.5, "1d"],
    [-1, "vence"],
  ])("faltan %s días → correo del tramo %s a dueño y administradores (no a otros roles)", async (dias, tramo) => {
    poner({ venceEn: en(dias as number) });
    const r = await correr();
    expect(r.ok).toBe(true);
    const destinos = h.enviar.mock.calls.map((c) => c[0].destinatario).sort();
    expect(destinos).toEqual(["admin@ejemplo.cl", "dueno@ejemplo.cl"]);
    expect(h.enviar.mock.calls[0][0].tramo).toBe(tramo);
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect(r.correosEnviados).toBe(2);
  });

  it("lejos de vencer, o gratuita: no envía nada", async () => {
    poner({ venceEn: en(20) });
    await correr();
    poner({ plan: "free", venceEn: en(1) });
    await correr();
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("idempotente: correrlo dos veces el mismo día no repite el correo", async () => {
    poner({ venceEn: en(2.5) });
    await correr();
    h.enviar.mockClear();
    const r2 = await correr();
    expect(h.enviar).not.toHaveBeenCalled();
    expect(r2.yaAvisadas).toBe(1);
  });

  it("el marcador es por ciclo: con otra fecha de vencimiento (ciclo nuevo) el mismo tramo vuelve a avisar", async () => {
    poner({ venceEn: en(2.5) });
    await correr();
    expect(h.enviar).toHaveBeenCalledTimes(2);
    h.enviar.mockClear();
    poner({ venceEn: en(2.5 + 30) }); // renovó: aún lejos de vencer
    await correr();
    expect(h.enviar).not.toHaveBeenCalled();
    poner({ venceEn: en(1.5) }); // otro ciclo que vence antes: marcador distinto
    await correr();
    expect(h.enviar).toHaveBeenCalledTimes(2);
  });

  it("al vencer deja el estado past_due (sin esperar a que alguien abra la pantalla); no cambia plan", async () => {
    poner({ venceEn: en(-1) });
    const r = await correr();
    expect(h.subUpdate).toHaveBeenCalledWith(expect.objectContaining({ estado: "past_due" }));
    expect(h.subUpdate.mock.calls[0][0]).not.toHaveProperty("plan");
    expect(r.estadosActualizados).toBe(1);
  });

  it("cancelada al vencer: queda cancelled y NO recibe recordatorios", async () => {
    poner({ venceEn: en(-1), cancelaAlVencer: true });
    await correr();
    expect(h.subUpdate).toHaveBeenCalledWith(expect.objectContaining({ estado: "cancelled" }));
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("pasada la gracia: un último aviso 'corte' (no antes)", async () => {
    poner({ estado: "past_due", venceEn: en(-5) });
    await correr();
    expect(h.enviar.mock.calls[0][0].tramo).toBe("corte");
  });

  it("sin ningún correo a quien avisar: aviso en la campana + avisarFalla, sin marcador", async () => {
    poner({ venceEn: en(0.5) });
    h.usuarios = {};
    const r = await correr();
    expect(h.enviar).not.toHaveBeenCalled();
    expect(h.notificar).toHaveBeenCalledTimes(1);
    expect(h.avisar).toHaveBeenCalledTimes(1);
    expect(r.sinDestinatario).toBe(1);
    expect(h.marcadores.size).toBe(0); // reserva liberada: se reintenta mañana
  });

  it("usa el correo de contacto de la organización si el dueño no tiene correo", async () => {
    poner({ venceEn: en(0.5) });
    h.usuarios = {};
    h.org = { ...h.org, emailContacto: "contacto@ejemplo.cl" };
    await correr();
    expect(h.enviar.mock.calls[0][0].destinatario).toBe("contacto@ejemplo.cl");
  });

  it("si el envío falla no deja marcador (se reintenta mañana) y reporta el error sin datos personales", async () => {
    poner({ venceEn: en(0.5) });
    h.enviar.mockResolvedValue({ ok: false, error: "rechazado" } as never);
    const r = await correr();
    expect(h.marcadores.size).toBe(0); // reserva liberada: se reintenta mañana
    expect(r.errores.join(" ")).not.toContain("@");
  });

  it("el aviso en la campana es solo para administradores y lleva enlace interno a facturación", async () => {
    poner({ venceEn: en(0.5) });
    await correr();
    const n = h.notificar.mock.calls[0][0] as { audiencia: { roles: string[] }; enlace: string; titulo: string; claveUnica: string };
    expect(n.audiencia.roles).toEqual(["SUPER_ADMIN", "ADMIN"]);
    expect(n.enlace).toBe("/dashboard/billing");
    expect(n.claveUnica).toContain("org_A");
  });

  it("el marcador se RESERVA antes de enviar: durante el envío ya existe (un reintento o una segunda corrida no duplica)", async () => {
    poner({ venceEn: en(0.5) });
    let existiaAlEnviar = false;
    h.enviar.mockImplementationOnce(async (p: { destinatario: string }) => {
      existiaAlEnviar = h.marcadores.size === 1;
      return { ok: p.destinatario.length > 0 };
    });
    await correr();
    expect(existiaAlEnviar).toBe(true);
  });

  it("si el proceso muere a mitad del envío (marcador reservado), la corrida siguiente NO repite el correo", async () => {
    poner({ venceEn: en(0.5) });
    h.enviar.mockRejectedValueOnce(new Error("proceso cortado"));
    await correr(); // falla antes de enviar nada: libera la reserva y reintenta
    expect(h.marcadores.size).toBe(0);
    // Simula una reserva que quedó de un corte duro:
    h.marcadores.add(`org_A_1d_${(h.subs[0].data.venceEn as string).slice(0, 10)}`);
    h.enviar.mockClear();
    const r = await correr();
    expect(h.enviar).not.toHaveBeenCalled();
    expect(r.yaAvisadas).toBe(1);
  });

  it("si ya salió un correo y otro falla, el marcador se conserva (no se reenvía al que ya lo recibió)", async () => {
    poner({ venceEn: en(0.5) });
    h.enviar.mockResolvedValueOnce({ ok: true });
    h.enviar.mockResolvedValueOnce({ ok: false, error: "rechazado" } as never);
    const r = await correr();
    expect(h.marcadores.size).toBe(1);
    expect(r.correosEnviados).toBe(1);
    expect(r.errores).toHaveLength(1);
  });

  it("C-1 CARRERA: el cliente paga después de que el cron tomó la foto: no se pisa a past_due y no se le avisa 'venció'", async () => {
    poner({ venceEn: en(-1) }); // en la foto: vencida y activa
    h.trasListar = () => {
      // el webhook confirma el pago y renueva
      h.subs[0].data = { plan: "pro", estado: "active", venceEn: en(30), ultimoPagoOrden: "OP-9" };
    };
    const r = await correr();
    expect(h.subUpdate).not.toHaveBeenCalled();
    expect(h.subs[0].data.estado).toBe("active");
    expect(r.estadosActualizados).toBe(0);
    expect(h.enviar).not.toHaveBeenCalled();
  });
});
