/**
 * Regresión (16-dic-2026): la pantalla de propuestas exige elegir un cliente,
 * pero nada en la app permitía crearlo. Al conectar "Nuevo cliente" el
 * repositorio debe guardar sin campos `undefined` (Firestore los rechaza).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const escrituras: Array<{ ref: { col: string; id: string }; data: Record<string, unknown> }> = [];

vi.mock("../../firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  updateDoc: vi.fn(),
  setDoc: vi.fn(async (ref: { col: string; id: string }, data: Record<string, unknown>) => {
    escrituras.push({ ref, data });
  }),
}));

import { ClienteRepository } from "../ClienteRepository";

describe("ClienteRepository.crearCliente", () => {
  beforeEach(() => {
    escrituras.length = 0;
  });

  it("guarda en crm_clientes con organizationId y archivado=false", async () => {
    const c = await ClienteRepository.crearCliente("org-1", {
      razonSocial: "Constructora Demo SpA",
      rut: "76123456-0",
      tipo: "Empresa",
      email: "",
      telefono: "",
      contactoPrincipal: "",
      comuna: "",
    });
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0].ref.col).toBe("crm_clientes");
    expect(escrituras[0].data).toMatchObject({
      organizationId: "org-1",
      archivado: false,
      razonSocial: "Constructora Demo SpA",
    });
    expect(c.id).toBe(escrituras[0].ref.id);
  });

  it("no envía campos undefined (región, dirección, notas)", async () => {
    await ClienteRepository.crearCliente("org-1", {
      razonSocial: "Cliente Demo",
      rut: "76123456-0",
      tipo: "Empresa",
      email: "",
      telefono: "",
      contactoPrincipal: "",
      comuna: "",
      region: undefined,
      direccion: undefined,
      notas: undefined,
    });
    const claves = Object.entries(escrituras[0].data);
    expect(claves.every(([, v]) => v !== undefined)).toBe(true);
    expect(escrituras[0].data).not.toHaveProperty("region");
  });
});
