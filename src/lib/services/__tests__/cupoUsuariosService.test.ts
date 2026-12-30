import { describe, it, expect, vi, beforeEach } from "vitest";

const getActivePlan = vi.fn();
const get = vi.fn();
const where = vi.fn();
vi.mock("@/lib/services/planService", () => ({ getActivePlan: (...a: unknown[]) => getActivePlan(...a) }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (c: string) => {
      const q: { where: (...a: unknown[]) => unknown; get: () => unknown } = {
        where: (...a: unknown[]) => {
          where(c, ...a);
          return q;
        },
        get: () => get(),
      };
      return q;
    },
  }),
}));

import { verificarCupoUsuarios } from "../cupoUsuariosService";

const miembros = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`u${i}`, "member"]));

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ size: 0 });
});

describe("verificarCupoUsuarios", () => {
  it("enterprise no tiene tope y no consulta invitaciones", async () => {
    getActivePlan.mockResolvedValue("enterprise");
    expect(await verificarCupoUsuarios("org1", miembros(500))).toEqual({ ok: true });
    expect(get).not.toHaveBeenCalled();
  });

  it("el plan gratuito (1 usuario) no deja invitar: el dueño ya ocupa el cupo", async () => {
    getActivePlan.mockResolvedValue("free");
    const r = await verificarCupoUsuarios("org1", miembros(1));
    expect(r).toMatchObject({ ok: false, plan: "free", maxUsuarios: 1 });
    expect(!r.ok && r.mensaje).toContain("máximo de 1 usuario interno (miembros");
    expect(!r.ok && r.mensaje).toContain("Actualiza tu plan");
    expect(!r.ok && r.mensaje).toContain("Tu plan Gratuito");
  });

  it("las invitaciones pendientes también ocupan cupo", async () => {
    getActivePlan.mockResolvedValue("estudio"); // 3 usuarios
    get.mockResolvedValue({ size: 1 });
    expect((await verificarCupoUsuarios("org1", miembros(2))).ok).toBe(false);
    get.mockResolvedValue({ size: 0 });
    expect((await verificarCupoUsuarios("org1", miembros(2))).ok).toBe(true);
  });

  it("el mensaje usa plural cuando el tope es mayor que 1", async () => {
    getActivePlan.mockResolvedValue("estudio");
    const r = await verificarCupoUsuarios("org1", miembros(3));
    expect(!r.ok && r.mensaje).toContain("máximo de 3 usuarios internos");
  });

  it("usa el plan efectivo (una suscripción vencida degrada a free)", async () => {
    getActivePlan.mockResolvedValue("free");
    expect((await verificarCupoUsuarios("org1", miembros(1))).ok).toBe(false);
    expect(getActivePlan).toHaveBeenCalledWith("org1");
  });

  it("un invitado de solo lectura (lector) entra aunque el cupo esté lleno", async () => {
    getActivePlan.mockResolvedValue("free");
    expect(await verificarCupoUsuarios("org1", miembros(1), "lector")).toEqual({ ok: true });
    expect((await verificarCupoUsuarios("org1", miembros(1), "editor")).ok).toBe(false);
  });

  it("los lectores ya presentes y sus invitaciones pendientes no ocupan cupo", async () => {
    getActivePlan.mockResolvedValue("estudio"); // 3 usuarios internos
    const members = { ...miembros(2), ito: "lector", mandante: "lector", sub: "lector" };
    get.mockResolvedValue({
      size: 2,
      docs: [{ data: () => ({ rol: "lector" }) }, { data: () => ({ rol: "lector" }) }],
    });
    expect((await verificarCupoUsuarios("org1", members, "editor")).ok).toBe(true);
    get.mockResolvedValue({ size: 1, docs: [{ data: () => ({ rol: "editor" }) }] });
    expect((await verificarCupoUsuarios("org1", members, "editor")).ok).toBe(false);
  });

  it("una invitación vencida no ocupa cupo aunque siga pendiente", async () => {
    getActivePlan.mockResolvedValue("estudio"); // 3 usuarios internos
    get.mockResolvedValue({
      size: 1,
      docs: [{ data: () => ({ rol: "editor", expiresAt: "2020-01-01T00:00:00.000Z" }) }],
    });
    expect((await verificarCupoUsuarios("org1", miembros(2), "editor")).ok).toBe(true);
  });

  it("Constructora (pro) no tiene tope de usuarios internos", async () => {
    getActivePlan.mockResolvedValue("pro");
    expect(await verificarCupoUsuarios("org1", miembros(80), "editor")).toEqual({ ok: true });
  });

  it("solo cuenta invitaciones pendientes de la organización", async () => {
    getActivePlan.mockResolvedValue("estudio");
    await verificarCupoUsuarios("org1", {});
    expect(where).toHaveBeenCalledWith("invitaciones", "organizationId", "==", "org1");
    expect(where).toHaveBeenCalledWith("invitaciones", "estado", "==", "pendiente");
  });
});
