import { describe, it, expect, vi, beforeEach } from "vitest";
import { ResourceService } from "../lib/services/ResourceService";
import { ResourceAdminRepository } from "../lib/repositories/ResourceAdminRepository";
import { APUAdminRepository } from "../lib/repositories/APUAdminRepository";
import { Resource } from "../types/apu";

vi.mock("../lib/firebaseAdmin", () => ({
  adminDb: vi.fn(),
}));

vi.mock("../lib/firebase", () => ({
  db: {},
  auth: {},
  storage: {},
}));

describe("Estudios MVP - Resource Service (Catálogo Maestro)", () => {
  let resourceService: ResourceService;

  beforeEach(() => {
    // Inject mocks by overriding prototype methods since we aren't using pure DI in the constructor for this test yet
    vi.spyOn(ResourceAdminRepository.prototype, "update").mockResolvedValue();
    vi.spyOn(ResourceAdminRepository.prototype, "create").mockResolvedValue();
    vi.spyOn(ResourceAdminRepository.prototype, "getNextCode").mockResolvedValue(
      "MAT-0001",
    );
    resourceService = new ResourceService();
  });

  it("crea un recurso generando su código y seteando activo por defecto", async () => {
    const resourceData: Omit<Resource, "codigo" | "activo"> = {
      id: "mat_1",
      organizationId: "t_1",
      descripcion: "Hormigón G25",
      categoria: "MATERIAL",
      unidad: "m3",
      precioBase: 75000,
      moneda: "CLP",
      actualizadoEn: "now",
    };

    const newResource = await resourceService.createResource(resourceData);

    expect(newResource.codigo).toBe("MAT-0001");
    expect(newResource.activo).toBe(true);
    expect(ResourceAdminRepository.prototype.create).toHaveBeenCalledWith(
      newResource,
    );
  });

  it("impide modificar estructuralmente un recurso si está en uso", async () => {
    vi.spyOn(APUAdminRepository.prototype, "isResourceUsed").mockResolvedValue(true);

    const updateAttempt = resourceService.updateResource("t_1", "mat_1", {
      descripcion: "Hormigón G30", // Cambio estructural
    });

    await expect(updateAttempt).rejects.toThrowError("RECURSO_EN_USO");
  });

  it("permite modificar precio o campos no estructurales aunque esté en uso", async () => {
    vi.spyOn(APUAdminRepository.prototype, "isResourceUsed").mockResolvedValue(true);

    await resourceService.updateResource("t_1", "mat_1", {
      precioBase: 80000,
      proveedor: "Melon",
      activo: false, // Soft delete
    });

    expect(ResourceAdminRepository.prototype.update).toHaveBeenCalledWith(
      "t_1",
      "mat_1",
      {
        precioBase: 80000,
        proveedor: "Melon",
        activo: false,
      },
    );
  });

  it("permite modificar estructuralmente un recurso si NO está en uso", async () => {
    vi.spyOn(APUAdminRepository.prototype, "isResourceUsed").mockResolvedValue(
      false,
    );

    await resourceService.updateResource("t_1", "mat_2", {
      descripcion: "Clavo 2 pulgadas", // Cambio estructural permitido
      unidad: "kg",
    });

    expect(ResourceAdminRepository.prototype.update).toHaveBeenCalledWith(
      "t_1",
      "mat_2",
      {
        descripcion: "Clavo 2 pulgadas",
        unidad: "kg",
      },
    );
  });
});
