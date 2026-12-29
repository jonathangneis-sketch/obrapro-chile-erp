import { describe, it, expect, vi, beforeEach } from "vitest";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";

const verificar = vi.hoisted(() => vi.fn());
vi.mock("@/lib/services/verificarRutClient", () => ({ verificarRutTrabajador: verificar }));

// Mock the repository
vi.mock("@/lib/repositories/RRHHDocumentosRepository", () => {
  return {
    RRHHDocumentosRepository: {
      listTrabajadoresActivos: vi.fn(),
      listTrabajadores: vi.fn(),
      crearTrabajador: vi.fn(),
      marcarTrabajadorInactivo: vi.fn(),
      crearFiniquito: vi.fn(),
    },
  };
});

describe("RRHH Documentos Application Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verificar.mockResolvedValue({ estado: "libre" });
  });

  describe("crearTrabajador", () => {
    it("debe lanzar un error si el RUT está vacío", async () => {
      const orgId = "test-org";
      const data = {
        nombres: "Juan",
        apellidos: "Perez",
        rut: "   ",
        cargo: "Jornal",
        tipoContrato: "indefinido" as const,
        estado: "activo" as const,
      } as unknown as Parameters<
        typeof rrhhDocumentosApplicationService.crearTrabajador
      >[1];

      await expect(
        rrhhDocumentosApplicationService.crearTrabajador(orgId, data)
      ).rejects.toThrow("El trabajador debe tener un RUT válido.");

      expect(RRHHDocumentosRepository.crearTrabajador).not.toHaveBeenCalled();
    });

    it("debe llamar al repositorio si el RUT es válido", async () => {
      const orgId = "test-org";
      const data = {
        nombres: "Juan",
        apellidos: "Perez",
        rut: "12345678-9",
        cargo: "Jornal",
        tipoContrato: "indefinido" as const,
        estado: "activo" as const,
      } as unknown as Parameters<
        typeof rrhhDocumentosApplicationService.crearTrabajador
      >[1];

      vi.mocked(RRHHDocumentosRepository.crearTrabajador).mockResolvedValue("new-id");

      const result = await rrhhDocumentosApplicationService.crearTrabajador(orgId, data);
      
      expect(result).toBe("new-id");
      expect(RRHHDocumentosRepository.crearTrabajador).toHaveBeenCalledWith(orgId, data);
    });
  });

  describe("RUT duplicado", () => {
    const data = { rut: "12345678-5", nombres: "Ana" } as unknown as Parameters<
      typeof rrhhDocumentosApplicationService.crearTrabajador
    >[1];
    const crear = () => rrhhDocumentosApplicationService.crearTrabajador("org", data);

    it("no crea si ya hay un trabajador vigente, ni aunque insista", async () => {
      verificar.mockResolvedValue({ estado: "vigente", nombre: "Ana Soto" });
      await expect(crear()).rejects.toThrow("Ya existe un trabajador con ese RUT: Ana Soto");
      await expect(crear()).rejects.toThrow("Ya existe");
      expect(RRHHDocumentosRepository.crearTrabajador).not.toHaveBeenCalled();
    });

    it("con ficha desvinculada avisa una vez y el segundo guardado crea", async () => {
      verificar.mockResolvedValue({ estado: "desvinculado", nombre: "Ana Soto" });
      await expect(crear()).rejects.toThrow("guarda otra vez");
      expect(RRHHDocumentosRepository.crearTrabajador).not.toHaveBeenCalled();
      await crear();
      expect(RRHHDocumentosRepository.crearTrabajador).toHaveBeenCalledTimes(1);
    });
  });

  describe("crearFiniquito", () => {
    it("debe llamar al repositorio para crear el finiquito", async () => {
      const orgId = "test-org";
      const trabajadorId = "trab-1";
      const data = {
        causal: "159_1" as const,
        total: 100000,
        firmado: false,
      };

      vi.mocked(RRHHDocumentosRepository.crearFiniquito).mockResolvedValue("fin-1");

      const result = await rrhhDocumentosApplicationService.crearFiniquito(orgId, trabajadorId, data);
      
      expect(result).toBe("fin-1");
      expect(RRHHDocumentosRepository.crearFiniquito).toHaveBeenCalledWith(orgId, trabajadorId, data);
    });
  });
});
