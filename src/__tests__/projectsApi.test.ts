import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Test de integración de POST /api/projects — enforcement del límite de plan.
 * free = 1 proyecto (server-side, no-burlable); pro/enterprise = ilimitado.
 */
const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store: Record<string, Record<string, Doc>> = { proyectos: {} };
  let auto = 0;

  function docRef(coll: string, id: string) {
    return {
      id,
      set: async (v: Doc) => {
        store[coll] ??= {};
        store[coll][id] = v;
      },
    };
  }
  function makeQuery(coll: string, filters: { f: string; v: unknown }[]) {
    return {
      where: (f: string, _op: string, v: unknown) =>
        makeQuery(coll, [...filters, { f, v }]),
      get: async () => {
        const docs = Object.entries(store[coll] ?? {})
          .filter(([, d]) => filters.every((fl) => (d as Doc)[fl.f] === fl.v))
          .map(([id, d]) => ({ id, data: () => d }));
        return { empty: docs.length === 0, docs };
      },
    };
  }
  const collection = (coll: string) => ({
    doc: (id?: string) => docRef(coll, id ?? `auto_${++auto}`),
    where: (f: string, _op: string, v: unknown) => makeQuery(coll, [{ f, v }]),
  });
  const adminDb = () => ({ collection });
  const adminAuth = () => ({
    verifyIdToken: async (t: string) => {
      if (!t || t === "bad") throw new Error("invalid");
      // Formato del token de prueba: uid|organización|rol de tenancy|rol de aplicación.
      // Sin rol de aplicación, un miembro de la empresa es GERENTE_PROYECTO.
      const [uid, org, role, rolApp] = t.split("|");
      return {
        uid,
        organizationId: org || undefined,
        role: role || undefined,
        rolAplicacion: rolApp || (org ? "GERENTE_PROYECTO" : undefined),
      };
    },
  });
  const getActivePlan = vi.fn();
  const reset = () => {
    store.proyectos = {};
    auto = 0;
    getActivePlan.mockReset();
  };
  return { store, adminDb, adminAuth, getActivePlan, reset };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: h.adminAuth,
  adminDb: h.adminDb,
}));
vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));

import { POST as createProject } from "@/app/api/projects/route";

const req = (body: unknown) =>
  new NextRequest("http://localhost/api/projects", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => h.reset());

describe("POST /api/projects — límite de plan", () => {
  it("plan free con 0 proyectos: crea (201) y estampa organizationId", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    const res = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "Obra Norte" } }),
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.id).toBeTruthy();
    expect(Object.values(h.store.proyectos)).toHaveLength(1);
    expect(Object.values(h.store.proyectos)[0]).toMatchObject({
      organizationId: "org_A",
      nombre: "Obra Norte",
    });
  });

  it("plan free con 1 proyecto existente: 403 con upgrade (no crea)", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    h.store.proyectos["p1"] = { organizationId: "org_A", nombre: "Existente" };
    const res = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "Segundo" } }),
    );
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.upgrade).toBe(true);
    expect(Object.values(h.store.proyectos)).toHaveLength(1); // no se creó el segundo
  });

  it("plan pro: crea aunque ya existan varios (ilimitado)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    h.store.proyectos["p1"] = { organizationId: "org_A" };
    h.store.proyectos["p2"] = { organizationId: "org_A" };
    h.store.proyectos["p3"] = { organizationId: "org_A" };
    const res = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "Cuarto" } }),
    );
    expect(res.status).toBe(201);
    expect(Object.values(h.store.proyectos)).toHaveLength(4);
  });

  it("rechaza si falta el nombre (400)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await createProject(
      req({ idToken: "u1|org_A", data: { tipo: "edificacion" } }),
    );
    expect(res.status).toBe(400);
  });

  it("el conteo es por organización: proyectos de otra org no cuentan", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    h.store.proyectos["pX"] = {
      organizationId: "org_B",
      nombre: "De otra empresa",
    };
    const res = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "Primero de A" } }),
    );
    expect(res.status).toBe(201); // org_A tiene 0, el de org_B no cuenta
  });

  // H1 (auditoría 06-ago-2026): esta ruta escribe con Admin SDK sin chequear
  // el rol — un "lector" podía crear proyectos pese a que la UI de Equipo
  // anuncia "Lector: solo visualización". Corregido con denyIfReadOnly().
  it("H1: un lector NO puede crear proyectos (403), aunque el plan lo permita", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await createProject(
      req({ idToken: "u1|org_A|lector", data: { nombre: "Intento de lector" } }),
    );
    expect(res.status).toBe(403);
    expect(Object.values(h.store.proyectos)).toHaveLength(0);
  });

  it("un editor sí puede crear proyectos", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await createProject(
      req({ idToken: "u1|org_A|editor", data: { nombre: "Obra de editor" } }),
    );
    expect(res.status).toBe(201);
  });

  it("acepta los campos del modelo de dominio `Proyecto` (pantalla Nuevo proyecto)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await createProject(
      req({
        idToken: "u1|org_A",
        data: {
          nombre: "Liceo",
          estado: "EN_ESTUDIO",
          mandante: "MOP",
          presupuestoVenta: 1000000,
          moneda: "UF",
          plazoDias: 120,
          ubicacion: { comuna: "Talca", region: "Maule", direccion: "Calle 1" },
          organizationId: "org_EVIL", // nunca se acepta del cliente
        },
      }),
    );
    expect(res.status).toBe(201);
    expect(Object.values(h.store.proyectos)[0]).toMatchObject({
      organizationId: "org_A",
      estado: "EN_ESTUDIO",
      mandante: "MOP",
      presupuestoVenta: 1000000,
      moneda: "UF",
    });
  });

  it("rechaza montos no numéricos o negativos y estados inventados (400)", async () => {
    h.getActivePlan.mockResolvedValue("pro");
    const malo = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "X", presupuestoVenta: "mucho" } }),
    );
    expect(malo.status).toBe(400);
    const negativo = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "X", plazoDias: -5 } }),
    );
    expect(negativo.status).toBe(400);
    const estado = await createProject(
      req({ idToken: "u1|org_A", data: { nombre: "X", estado: "FINALIZADO" } }),
    );
    expect(estado.status).toBe(400);
    expect(Object.values(h.store.proyectos)).toHaveLength(0);
  });
});
