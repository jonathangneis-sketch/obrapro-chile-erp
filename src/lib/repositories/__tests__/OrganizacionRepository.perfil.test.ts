import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ setDoc: vi.fn() }));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn((_db: unknown, ...ruta: string[]) => ({ ruta: ruta.join("/") })),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
  addDoc: vi.fn(),
  setDoc: m.setDoc,
  query: vi.fn(),
  orderBy: vi.fn(),
  serverTimestamp: () => "SERVER_TS",
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));

import { OrganizacionRepository } from "../OrganizacionRepository";

describe("OrganizacionRepository.updatePerfil (N-03)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.setDoc.mockResolvedValue(undefined);
  });

  it("no envía emailRrhh al SDK de cliente: las reglas lo bloquean y se cambia por /api/org/contactos", async () => {
    await new OrganizacionRepository().updatePerfil("org1", {
      razonSocial: "  Alfa SpA ",
      emailRrhh: "rrhh@alfa.cl",
      telefono: "+56 9 1111 1111",
    });
    expect(m.setDoc).toHaveBeenCalledTimes(1);
    const [, datos, opts] = m.setDoc.mock.calls[0];
    expect(datos).toEqual({ razonSocial: "Alfa SpA", telefono: "+56 9 1111 1111", actualizadoEn: "SERVER_TS" });
    expect(datos).not.toHaveProperty("emailRrhh");
    expect(datos).not.toHaveProperty("emailContacto");
    expect(datos).not.toHaveProperty("emailAdmin");
    expect(opts).toEqual({ merge: true });
  });
});
