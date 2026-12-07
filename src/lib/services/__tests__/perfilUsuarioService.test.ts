import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDoc, mockGetDoc, mockSetDoc } = vi.hoisted(() => ({
  mockDoc: vi.fn(),
  mockGetDoc: vi.fn(),
  mockSetDoc: vi.fn(),
}));

vi.mock("firebase/firestore", () => ({
  doc: mockDoc,
  getDoc: mockGetDoc,
  setDoc: mockSetDoc,
}));

vi.mock("@/lib/firebase", () => ({
  db: { __mockDb: true },
}));

import { perfilUsuarioService } from "../perfilUsuarioService";

describe("perfilUsuarioService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDoc.mockReturnValue("doc-ref-usuarios-u1");
  });

  it("retorna null si el documento de usuario no existe", async () => {
    mockGetDoc.mockResolvedValue({ exists: () => false });

    const res = await perfilUsuarioService.obtenerPerfil("u1");

    expect(mockDoc).toHaveBeenCalledWith({ __mockDb: true }, "usuarios", "u1");
    expect(res).toBeNull();
  });

  it("lee preferencias, cargo (con respaldo jobTitle) y biografía", async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        preferencias: {
          idioma: "Español",
          notificaciones: false,
          zonaHoraria: "GMT-4 (Santiago)",
        },
        jobTitle: "Administrador de Obra",
        biography: "Experiencia en edificación",
      }),
    });

    const res = await perfilUsuarioService.obtenerPerfil("u1");

    expect(res).toEqual({
      preferencias: {
        idioma: "Español",
        notificaciones: false,
        zonaHoraria: "GMT-4 (Santiago)",
      },
      cargo: "Administrador de Obra",
      biography: "Experiencia en edificación",
    });
  });

  it("prioriza cargo sobre jobTitle y omite valores con tipo inválido", async () => {
    mockGetDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({
        preferencias: { notificaciones: true, idioma: 123 },
        cargo: "Jefe de Terreno",
        jobTitle: "Antiguo",
        biography: 999,
      }),
    });

    const res = await perfilUsuarioService.obtenerPerfil("u1");

    expect(res).toEqual({
      preferencias: { notificaciones: true },
      cargo: "Jefe de Terreno",
    });
  });

  it("guarda el perfil haciendo merge sobre usuarios/{uid}", async () => {
    mockSetDoc.mockResolvedValue(undefined);
    const payload = {
      preferencias: {
        idioma: "Español",
        notificaciones: true,
        zonaHoraria: "GMT-4 (Santiago)",
      },
      cargo: "Visitador de Obras",
      jobTitle: "Visitador de Obras",
      biography: "Resumen",
    };

    await perfilUsuarioService.guardarPerfil("u1", payload);

    expect(mockDoc).toHaveBeenCalledWith({ __mockDb: true }, "usuarios", "u1");
    expect(mockSetDoc).toHaveBeenCalledWith("doc-ref-usuarios-u1", payload, {
      merge: true,
    });
  });
});
