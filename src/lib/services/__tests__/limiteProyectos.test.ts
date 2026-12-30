import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  getActivePlan: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => m.db!.db }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.getActivePlan }));

import { comprobarLimiteProyectos } from "../limiteProyectos";

beforeEach(() => {
  m.getActivePlan.mockResolvedValue("free");
});

describe("comprobarLimiteProyectos", () => {
  it("Pro contratado antes de la oferta vigente: conserva proyectos ilimitados y no cuenta", async () => {
    m.getActivePlan.mockResolvedValue("pro");
    m.db = crearDbMemoria({ "subscriptions/org-1": { plan: "pro", estado: "active" } });
    expect(await comprobarLimiteProyectos("org-1")).toEqual({ ok: true });
    expect(m.db.consultas).toHaveLength(0);
  });

  it("Constructora contratada con la oferta vigente: tope de 5 obras activas", async () => {
    m.getActivePlan.mockResolvedValue("pro");
    const filas: Record<string, Record<string, unknown>> = {
      "subscriptions/org-1": { plan: "pro", estado: "active", ofertaPlanes: "una-metrica-2026-12" },
    };
    for (let i = 0; i < 4; i++) filas[`proyectos/p${i}`] = { organizationId: "org-1", estado: "ACTIVO" };
    m.db = crearDbMemoria(filas);
    expect(await comprobarLimiteProyectos("org-1")).toEqual({ ok: true });
    filas["proyectos/p4"] = { organizationId: "org-1", estado: "ACTIVO" };
    m.db = crearDbMemoria(filas);
    const r = await comprobarLimiteProyectos("org-1");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("5 proyectos activos");
  });

  it("Gratuito: un proyecto activo ocupa el único lugar y el mensaje ofrece archivar, Profesional OGUC o Constructora", async () => {
    m.db = crearDbMemoria({ "proyectos/a": { organizationId: "org-1", estado: "ACTIVO" } });
    const r = await comprobarLimiteProyectos("org-1");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.upgrade).toBe(true);
    expect(r.error).toContain("Gratuito");
    expect(r.error).toContain("archivar");
    expect(r.error).toContain("Profesional OGUC");
  });

  it("solo cuenta los activos: los finalizados y archivados liberan cupo", async () => {
    m.db = crearDbMemoria({
      "proyectos/a": { organizationId: "org-1", estado: "FINALIZADO" },
      "proyectos/b": { organizationId: "org-1", estado: "HISTORICO" },
      "proyectos/c": { organizationId: "org-1", estado: "cerrado" },
    });
    expect(await comprobarLimiteProyectos("org-1")).toEqual({ ok: true });
  });

  it("un proyecto antiguo sin estado cuenta como activo", async () => {
    m.db = crearDbMemoria({
      "proyectos/a": { organizationId: "org-1", nombre: "Obra antigua" },
      "proyectos/b": { organizationId: "org-1", estado: "HISTORICO" },
    });
    expect((await comprobarLimiteProyectos("org-1")).ok).toBe(false);
  });

  it("no cuenta proyectos de otra organización", async () => {
    m.db = crearDbMemoria({ "proyectos/x": { organizationId: "org-otra", estado: "ACTIVO" } });
    expect(await comprobarLimiteProyectos("org-1")).toEqual({ ok: true });
  });

  it("Estudio: con 5 activos y 3 archivados bloquea y sugiere Pro (no Estudio)", async () => {
    m.getActivePlan.mockResolvedValue("estudio");
    const filas: Record<string, Record<string, unknown>> = {};
    for (let i = 0; i < 5; i++) filas[`proyectos/v${i}`] = { organizationId: "org-1", estado: "ACTIVO" };
    for (let i = 0; i < 3; i++) filas[`proyectos/h${i}`] = { organizationId: "org-1", estado: "HISTORICO" };
    m.db = crearDbMemoria(filas);
    const r = await comprobarLimiteProyectos("org-1");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toContain("5 proyectos activos");
    expect(r.error).toContain("plan Constructora");
    expect(r.error).not.toContain("Actualiza a Pro para crear proyectos ilimitados");
  });

  it("Estudio: con 4 activos y varios archivados todavía deja crear", async () => {
    m.getActivePlan.mockResolvedValue("estudio");
    const filas: Record<string, Record<string, unknown>> = {};
    for (let i = 0; i < 4; i++) filas[`proyectos/v${i}`] = { organizationId: "org-1", estado: "ACTIVO" };
    for (let i = 0; i < 4; i++) filas[`proyectos/h${i}`] = { organizationId: "org-1", estado: "FINALIZADO" };
    m.db = crearDbMemoria(filas);
    expect(await comprobarLimiteProyectos("org-1")).toEqual({ ok: true });
  });
});
