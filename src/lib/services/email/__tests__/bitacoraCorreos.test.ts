import { beforeEach, describe, expect, it, vi } from "vitest";

/** Bitácora `correos_salientes`: registra sin estorbar y no cruza organizaciones. */
const h = vi.hoisted(() => ({
  credenciales: true,
  set: vi.fn(async () => undefined),
  docs: [] as Record<string, unknown>[],
  falla: null as Error | null,
  coleccion: vi.fn(),
}));

vi.mock("@/lib/infrastructure/credencialesAdmin", () => ({
  hayCredencialesAdmin: () => h.credenciales,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    if (h.falla) throw h.falla;
    return {
      collection: (nombre: string) => {
        h.coleccion(nombre);
        return {
          doc: (id?: string) => ({ id: id ?? "auto-1", set: h.set }),
          orderBy: () => ({
            limit: () => ({ get: async () => ({ docs: h.docs.map((d) => ({ data: () => d })) }) }),
          }),
        };
      },
    };
  },
}));

import { abrirRegistroCorreo, cerrarRegistroCorreo, resumenCorreos } from "../bitacoraCorreos";

const DATOS = {
  evento: "liquidacion_emitida",
  etiqueta: "email:liquidacion",
  destinatario: "ana@correo.cl",
  destinatarioTipo: "trabajador" as const,
  asunto: "Tu liquidación",
  remitente: "ObraPro <no-reply@obrapro.cl>",
  organizationId: "org-a",
};

beforeEach(() => {
  vi.clearAllMocks();
  h.credenciales = true;
  h.docs = [];
  h.falla = null;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("abrir y cerrar el registro", () => {
  it("abre en estado pendiente ANTES del envío y devuelve el id", async () => {
    const id = await abrirRegistroCorreo(DATOS, "2026-11-18T10:00:00.000Z");
    expect(id).toBe("auto-1");
    expect(h.coleccion).toHaveBeenCalledWith("correos_salientes");
    expect(h.set).toHaveBeenCalledWith(
      expect.objectContaining({ estado: "pendiente", intentos: 0, organizationId: "org-a", creadoEn: "2026-11-18T10:00:00.000Z" }),
    );
  });

  it("cierra como enviado con la fecha de envío; un fallo deja el error recortado", async () => {
    await cerrarRegistroCorreo("r1", { estado: "enviado", intentos: 1, proveedorId: "m1" }, "T1");
    expect(h.set).toHaveBeenLastCalledWith(
      expect.objectContaining({ estado: "enviado", proveedorId: "m1", enviadoEn: "T1" }),
      { merge: true },
    );
    await cerrarRegistroCorreo("r1", { estado: "fallido", intentos: 3, motivo: "rechazado", ultimoError: "x".repeat(2_000) }, "T2");
    const ultimo = (h.set.mock.calls.at(-1) as unknown[])[0] as { ultimoError: string; enviadoEn: unknown };
    expect(ultimo.ultimoError.length).toBeLessThanOrEqual(501);
    expect(ultimo.enviadoEn).toBeNull();
  });

  it("sin credenciales de Admin SDK no toca Firestore (no se queda esperando) y no lanza", async () => {
    h.credenciales = false;
    expect(await abrirRegistroCorreo(DATOS)).toBeNull();
    await cerrarRegistroCorreo("r1", { estado: "enviado", intentos: 1 });
    expect(h.coleccion).not.toHaveBeenCalled();
  });

  it("si Firestore falla, devuelve null y el envío sigue (nunca lanza)", async () => {
    h.falla = new Error("UNAVAILABLE");
    await expect(abrirRegistroCorreo(DATOS)).resolves.toBeNull();
    await expect(cerrarRegistroCorreo("r1", { estado: "enviado", intentos: 1 })).resolves.toBeUndefined();
  });

  it("sin id de registro no intenta cerrar nada", async () => {
    await cerrarRegistroCorreo(null, { estado: "enviado", intentos: 1 });
    expect(h.set).not.toHaveBeenCalled();
  });
});

describe("resumenCorreos — acotado a una organización", () => {
  const fila = (o: Record<string, unknown>) => ({
    evento: "liquidacion_emitida",
    asunto: "Liquidación de Ana",
    estado: "enviado",
    creadoEn: "2026-11-17T10:00:00.000Z",
    actualizadoEn: "2026-11-17T10:00:01.000Z",
    organizationId: "org-a",
    ...o,
  });

  it("cuenta por estado solo los de la organización y nunca expone asuntos de otra", async () => {
    h.docs = [
      fila({ estado: "fallido", asunto: "Liquidación de Ana", motivo: "remitente_de_prueba", ultimoError: "403" }),
      fila({}),
      fila({ organizationId: "org-b", estado: "fallido", asunto: "Secreto de otra empresa" }),
      fila({ organizationId: null, estado: "fallido", asunto: "Restablece tu contraseña" }),
      fila({ creadoEn: "2026-11-01T00:00:00.000Z", estado: "fallido" }), // fuera de la ventana
    ];
    const r = await resumenCorreos("2026-11-11T00:00:00.000Z", "org-a");
    expect(r.disponible).toBe(true);
    expect(r.total).toBe(2);
    expect(r.porEstado).toEqual({ pendiente: 0, enviado: 1, fallido: 1 });
    expect(r.ultimoFallo).toMatchObject({ asunto: "Liquidación de Ana", motivo: "remitente_de_prueba" });
    expect(r.sinOrganizacion).toBe(1);
    expect(r.sinOrganizacionFallidos).toBe(1);
    const json = JSON.stringify(r);
    expect(json).not.toContain("Secreto de otra empresa");
    expect(json).not.toContain("Restablece tu contraseña");
  });

  it("sin credenciales o con Firestore caído responde vacío y no disponible", async () => {
    h.credenciales = false;
    expect(await resumenCorreos("2026-11-11T00:00:00.000Z", "org-a")).toMatchObject({ disponible: false, total: 0 });
    h.credenciales = true;
    h.falla = new Error("UNAVAILABLE");
    expect(await resumenCorreos("2026-11-11T00:00:00.000Z", "org-a")).toMatchObject({ disponible: false });
  });
});
