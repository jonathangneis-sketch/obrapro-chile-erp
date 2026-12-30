import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAdd = vi.fn(async () => ({ id: "mock-doc-id" }));
const estadoAdicionalActual = { valor: "solicitado" };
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
      doc: vi.fn(() => ({
        get: mockPresGet,
        collection: vi.fn(() => ({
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
      doc: vi.fn(() => ({
        get: mockProyGet,
        collection: vi.fn(() => ({
          add: mockAdd,
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ exists: true, data: () => ({ estado: estadoAdicionalActual.valor }) })),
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

    it("quien no aprueba no puede sacar de «aprobado» un adicional", async () => {
      estadoAdicionalActual.valor = "aprobado";
      mockUpdate.mockClear();
      await expect(
        repo.cambiarEstadoAdicional("proy-1", "ad-1", "org-test", "rechazado", undefined, { puedeCambiarAprobado: false }),
      ).rejects.toThrow(/ya aprobado/);
      expect(mockUpdate).not.toHaveBeenCalled();
      estadoAdicionalActual.valor = "solicitado";
    });

    it("al dejar de estar aprobado se borra el aprobador", async () => {
      estadoAdicionalActual.valor = "aprobado";
      await repo.cambiarEstadoAdicional("proy-1", "ad-1", "org-test", "rechazado", undefined, { puedeCambiarAprobado: true });
      expect(mockUpdate).toHaveBeenLastCalledWith({ estado: "rechazado", aprobadoPor: null });
      estadoAdicionalActual.valor = "solicitado";
    });

    it("rechaza un estado inválido", async () => {
      await expect(
        repo.cambiarEstadoAdicional("proy-1", "ad-1", "org-test", "pagado" as never),
      ).rejects.toThrow(/no válido/);
    });
  });
});

