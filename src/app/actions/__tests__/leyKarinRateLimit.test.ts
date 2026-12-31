import { describe, expect, it, vi } from "vitest";

const rl = vi.hoisted(() => vi.fn());
const add = vi.hoisted(() => vi.fn(async () => ({ id: "d" })));
const consultaGet = vi.hoisted(() => vi.fn(async () => ({ empty: true, docs: [] })));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "9.9.9.9" }) }));
vi.mock("@/lib/infrastructure/rateLimiter", async () => ({
  checkRateLimit: rl,
  getClientIp: () => "9.9.9.9",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: vi.fn() }),
  adminDb: () => ({
    collection: () => ({
      add,
      doc: () => ({ get: async () => ({ exists: empresaExiste.si }) }),
      where: () => ({ limit: () => ({ get: consultaGet }) }),
    }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

const empresaExiste = vi.hoisted(() => ({ si: true }));
const campana = vi.hoisted(() => vi.fn());
vi.mock("@/lib/services/notificaciones/avisoCasoLegal", () => ({ avisarCasoLegalEnCampana: campana }));

import { consultarEstadoPublicoAction, createDenunciaAction } from "../leyKarinActions";

const datos = { organizacionId: "o1", tipo: "acoso_laboral", descripcion: "hechos", anonima: true } as never;

describe("createDenunciaAction — rate limit", () => {
  it("rechaza cuando se excede el tope por IP", async () => {
    rl.mockResolvedValue({ allowed: false });
    await expect(createDenunciaAction(null, datos)).rejects.toThrow(/Demasiadas/);
    expect(add).not.toHaveBeenCalled();
  });
  it("registra cuando está dentro del tope", async () => {
    rl.mockResolvedValue({ allowed: true });
    expect(await createDenunciaAction(null, datos)).toMatch(/^KARIN-/);
    // La empresa se entera en la campana aunque el correo falle.
    expect(campana).toHaveBeenCalledWith({ caso: "ley_karin", organizationId: "o1", registroId: "d" });
  });
});

describe("createDenunciaAction — empresa de destino", () => {
  it.each(["no-existe", "o1/otra/ruta"])("no registra nada para «%s»", async (organizacionId) => {
    rl.mockResolvedValue({ allowed: true });
    add.mockClear();
    empresaExiste.si = organizacionId !== "no-existe";
    await expect(
      createDenunciaAction(null, { ...(datos as object), organizacionId } as never),
    ).rejects.toThrow(/no existe/);
    expect(add).not.toHaveBeenCalled();
    empresaExiste.si = true;
  });
});

describe("consultarEstadoPublicoAction — rate limit", () => {
  it("rechaza cuando se excede el tope por IP, sin consultar Firestore", async () => {
    rl.mockResolvedValue({ allowed: false });
    await expect(consultarEstadoPublicoAction("KARIN-2026-ABCDE")).rejects.toThrow(/Demasiadas/);
    expect(consultaGet).not.toHaveBeenCalled();
    expect(rl).toHaveBeenCalledWith("karin-consulta:9.9.9.9", expect.any(Object));
  });
  it("consulta cuando está dentro del tope", async () => {
    rl.mockResolvedValue({ allowed: true });
    expect(await consultarEstadoPublicoAction("KARIN-2026-ABCDE")).toBeNull();
    expect(consultaGet).toHaveBeenCalledTimes(1);
  });
  it("un código con formato inválido ni siquiera gasta el tope", async () => {
    rl.mockClear();
    expect(await consultarEstadoPublicoAction("hola")).toBeNull();
    expect(rl).not.toHaveBeenCalled();
  });
});
