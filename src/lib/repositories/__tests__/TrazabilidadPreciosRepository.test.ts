import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAdd = vi.fn(async (_data: Record<string, unknown>) => ({ id: "mock-doc-id" }));
const mockUpdate = vi.fn(async () => undefined);
const mockGetDocs = vi.fn(async () => ({ docs: [] }));
const mockPresDoc = {
  exists: true,
  data: () => ({ organizationId: "org-test" }),
};
const mockProyDoc = {
  exists: true,
  data: () => ({ organizationId: "org-test" }),
};

const mockPresGet = vi.fn(async () => mockPresDoc);
const mockProyGet = vi.fn(async () => mockProyDoc);

const mockCollection = vi.fn((name: string) => {
  if (name === "presupuestos") {
    return {
      doc: vi.fn((_id: string) => ({
        get: mockPresGet,
        collection: vi.fn((_sub: string) => ({
          add: mockAdd,
          orderBy: vi.fn(() => ({
            where: vi.fn(() => ({ get: mockGetDocs })),
            get: mockGetDocs,
          })),
        })),
      })),
    };
  }
  if (name === "proyectos") {
    return {
      doc: vi.fn((_id: string) => ({
        get: mockProyGet,
        collection: vi.fn((_sub: string) => ({
          add: mockAdd,
          doc: vi.fn((_adId: string) => ({
            get: vi.fn(async () => ({ exists: true, data: () => ({ estado: "solicitado" }) })),
            update: mockUpdate,
          })),
          orderBy: vi.fn(() => ({ get: mockGetDocs })),
        })),
      })),
    };
  }
  return { doc: vi.fn() };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: mockCollection,
  }),
}));

import { TrazabilidadPreciosRepository } from "../TrazabilidadPreciosRepository";

describe("TrazabilidadPreciosRepository (Admin SDK)", () => {
  let repo: TrazabilidadPreciosRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    repo = new TrazabilidadPreciosRepository();
  });

  describe("registrarCambioPrecio", () => {
    it("registra un cambio append-only y devuelve el ID generado", async () => {
      const id = await repo.registrarCambioPrecio("pres-1", "org-test", {
        partidaId: "part-1",
        precioAnterior: 50000,
        precioNuevo: 55000,
        fecha: "2026-10-25T14:00:00.000Z",
        usuarioId: "user-1",
        motivo: "Reajuste contractual por índice CAC",
      });

      expect(id).toBe("mock-doc-id");
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          partidaId: "part-1",
          precioAnterior: 50000,
          precioNuevo: 55000,
          motivo: "Reajuste contractual por índice CAC",
        }),
      );
    });

    it("rechaza si hay discordancia de organización", async () => {
      await expect(
        repo.registrarCambioPrecio("pres-1", "org-diferente", {
          partidaId: "part-1",
          precioAnterior: 50000,
          precioNuevo: 55000,
          fecha: "2026-10-25T14:00:00.000Z",
          usuarioId: "user-1",
          motivo: "Reajuste contractual por índice CAC",
        }),
      ).rejects.toThrow("mismatch de organización");
    });
  });

  describe("crearAdicional", () => {
    it("crea un adicional y devuelve su ID", async () => {
      const id = await repo.crearAdicional("proy-1", "org-test", {
        numero: 1,
        descripcion: "Muro de contención adicional en sector poniente",
        montoNeto: 8000000,
        fechaPactada: "2026-10-26",
        estado: "solicitado",
      });

      expect(id).toBe("mock-doc-id");
      expect(mockAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          numero: 1,
          descripcion: "Muro de contención adicional en sector poniente",
          montoNeto: 8000000,
          estado: "solicitado",
        }),
      );
    });
  });

  describe("cambiarEstadoAdicional", () => {
    it("actualiza el estado a aprobado con el aprobador registrado", async () => {
      await repo.cambiarEstadoAdicional("proy-1", "ad-1", "org-test", "aprobado", "user-director");

      expect(mockUpdate).toHaveBeenCalledWith({
        estado: "aprobado",
        aprobadoPor: "user-director",
      });
    });
  });
});

