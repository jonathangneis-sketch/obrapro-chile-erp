import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  create: vi.fn(async () => undefined),
  doc: vi.fn(),
  credenciales: true,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: (id: string) => {
        h.doc(id);
        return { create: h.create };
      },
    }),
  }),
}));
vi.mock("@/lib/infrastructure/credencialesAdmin", () => ({
  hayCredencialesAdmin: () => h.credenciales,
}));

import { enlaceInterno, idNotificacion, notificar, prefijoDia } from "../notificar";

const base = {
  organizationId: "org-a",
  evento: "vencimientos_rrhh",
  titulo: "Vencimientos",
  cuerpo: "2 vencidos",
  audiencia: { roles: ["ADMIN"] },
  claveUnica: "vencimientos_rrhh:org-a:2026-11-20",
};
const dia = new Date("2026-11-20T12:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  h.credenciales = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("notificar", () => {
  it("el día más nuevo ordena primero por id y la misma clave el mismo día da el mismo id", () => {
    expect(prefijoDia(new Date("2026-11-21T00:00:00Z")) < prefijoDia(new Date("2026-11-20T00:00:00Z"))).toBe(true);
    expect(idNotificacion("a", dia)).toBe(idNotificacion("a", dia));
    expect(idNotificacion("a", dia)).not.toBe(idNotificacion("b", dia));
    expect(idNotificacion("a", dia)).not.toBe(idNotificacion("a", new Date("2026-11-21T12:00:00Z")));
  });

  it("guarda la notificación con la audiencia y sin leer", async () => {
    const r = await notificar({ ...base, enlace: "/dashboard/rrhh/vencimientos" }, dia);
    expect(r.creada).toBe(true);
    expect(h.create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-a",
        audienciaRoles: ["ADMIN"],
        audienciaUids: [],
        leidaPor: [],
        tipo: "info",
        enlace: "/dashboard/rrhh/vencimientos",
        creadaEn: dia.toISOString(),
      }),
    );
  });

  it("una repetida (ALREADY_EXISTS) no es error: devuelve creada=false sin ruido", async () => {
    h.create.mockRejectedValueOnce(Object.assign(new Error("exists"), { code: 6 }));
    expect((await notificar(base, dia)).creada).toBe(false);
    expect(console.error).not.toHaveBeenCalled();
  });

  it("un fallo real se registra y no lanza", async () => {
    h.create.mockRejectedValueOnce(new Error("unavailable"));
    await expect(notificar(base, dia)).resolves.toEqual({ creada: false });
    expect(console.error).toHaveBeenCalled();
  });

  it("sin credenciales, sin organización o sin audiencia no escribe", async () => {
    h.credenciales = false;
    expect((await notificar(base, dia)).creada).toBe(false);
    h.credenciales = true;
    expect((await notificar({ ...base, organizationId: "" }, dia)).creada).toBe(false);
    expect((await notificar({ ...base, audiencia: { roles: [] } }, dia)).creada).toBe(false);
    expect(h.create).not.toHaveBeenCalled();
  });

  it("recorta textos largos y solo acepta enlaces internos", async () => {
    await notificar({ ...base, titulo: "t".repeat(300), cuerpo: "c".repeat(900), enlace: "https://malo.cl" }, dia);
    const doc = (h.create.mock.calls[0] as unknown[])[0] as { titulo: string; cuerpo: string; enlace: string | null };
    expect(doc.titulo.length).toBe(120);
    expect(doc.cuerpo.length).toBe(400);
    expect(doc.enlace).toBeNull();
    expect(enlaceInterno("//otro.sitio")).toBeUndefined();
    expect(enlaceInterno("/dashboard")).toBe("/dashboard");
  });
});
