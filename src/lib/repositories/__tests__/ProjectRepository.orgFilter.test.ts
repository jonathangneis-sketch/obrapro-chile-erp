/**
 * Regresión (QA reglas vs cliente, dic-2026, hallazgo M3): la búsqueda global
 * (CommandCenter) y el puente legado consultaban `proyectos where userId == uid`
 * SIN organizationId. firestore.rules solo deja listar `proyectos` si la
 * consulta va acotada por organización, así que Firestore la rechazaba entera
 * y la búsqueda nunca encontraba proyectos.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  wheres: [] as Array<[string, string, unknown]>,
  limite: null as number | null,
  getDocs: vi.fn(),
}));

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, nombre: string) => ({ nombre }),
  doc: vi.fn(),
  getDoc: vi.fn(),
  deleteDoc: vi.fn(),
  where: (campo: string, op: string, valor: unknown) => ({ campo, op, valor }),
  limit: (n: number) => ({ limite: n }),
  query: (_col: unknown, ...restricciones: Array<Record<string, unknown>>) => {
    h.wheres = restricciones
      .filter((r) => "campo" in r)
      .map((r) => [r.campo as string, r.op as string, r.valor]);
    h.limite = (restricciones.find((r) => "limite" in r)?.limite as number) ?? null;
    return { restricciones };
  },
  getDocs: (...a: unknown[]) => h.getDocs(...a),
}));

import { ProjectRepository } from "../ProjectRepository";

beforeEach(() => {
  h.wheres = [];
  h.limite = null;
  h.getDocs.mockReset();
  h.getDocs.mockResolvedValue({ docs: [{ id: "p1", data: () => ({ nombre: "Obra", organizationId: "org1" }) }] });
});

describe("ProjectRepository — consultas por usuario acotadas por organización", () => {
  it("searchByUserId con organizationId filtra por userId Y organizationId (y respeta el límite)", async () => {
    const r = await new ProjectRepository().searchByUserId("u1", 10, "org1");
    expect(h.wheres).toEqual([
      ["userId", "==", "u1"],
      ["organizationId", "==", "org1"],
    ]);
    expect(h.limite).toBe(10);
    expect(r).toEqual([{ id: "p1", nombre: "Obra", organizationId: "org1" }]);
  });

  it("listByUserId con organizationId filtra por userId Y organizationId", async () => {
    await new ProjectRepository().listByUserId("u1", "org1");
    expect(h.wheres).toEqual([
      ["userId", "==", "u1"],
      ["organizationId", "==", "org1"],
    ]);
  });

  it("sin organizationId se conserva la consulta anterior (solo userId)", async () => {
    await new ProjectRepository().listByUserId("u1");
    expect(h.wheres).toEqual([["userId", "==", "u1"]]);
    await new ProjectRepository().searchByUserId("u1", 5);
    expect(h.wheres).toEqual([["userId", "==", "u1"]]);
    expect(h.limite).toBe(5);
  });

  it("listByOrganization (vía canónica) no cambia: solo organizationId", async () => {
    await new ProjectRepository().listByOrganization("org1");
    expect(h.wheres).toEqual([["organizationId", "==", "org1"]]);
  });
});
