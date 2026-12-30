import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  procesarAprobacionCascade: vi.fn(async () => undefined),
  reversarCompromiso: vi.fn(async () => undefined),
  updateOrdenCompra: vi.fn(async () => undefined),
  getOrdenCompra: vi.fn(async (): Promise<unknown> => null),
}));

vi.mock("@/lib/repositories/abastecimientoRepository", () => ({
  createOrdenCompra: vi.fn(),
  updateOrdenCompra: m.updateOrdenCompra,
  getOrdenCompra: m.getOrdenCompra,
}));
vi.mock("@/lib/services/abastecimientoService", () => ({
  calcularItemOC: vi.fn(),
  calcularTotalesOC: vi.fn(),
  procesarAprobacionCascade: m.procesarAprobacionCascade,
  reversarCompromiso: m.reversarCompromiso,
}));
vi.mock("@/lib/services/organizacionService", () => ({
  organizacionService: { obtener: vi.fn(async () => ({ members: [] })) },
}));
vi.mock("@/lib/services/presupuestoMaestroService", () => ({ presupuestoMaestroService: {} }));

import { AbastecimientoApplicationService } from "../abastecimientoApplicationService";
import type { OrdenCompra } from "@/types/abastecimiento";

const oc = (patch: Partial<OrdenCompra> = {}): OrdenCompra =>
  ({
    id: "oc1",
    numero: "OC-2026-0001",
    organizationId: "org1",
    proyectoId: "p1",
    estado: "APROBADA",
    items: [{ id: "i1", cantidad: 10, total: 1_000_000, partidaId: "pt1" }],
    subtotal: 1_000_000,
    iva: 190_000,
    total: 1_190_000,
    moneda: "CLP",
    compromisoAplicado: true,
    creadoPor: "u-otro",
    ...patch,
  }) as unknown as OrdenCompra;

describe("transicionarEstadoOC — anulación", () => {
  beforeEach(() => vi.clearAllMocks());

  it("anula una OC aprobada sin recepciones y revierte su compromiso", async () => {
    m.getOrdenCompra.mockResolvedValueOnce(oc());
    await new AbastecimientoApplicationService().transicionarEstadoOC(oc(), "ANULADA", "owner");
    expect(m.getOrdenCompra).toHaveBeenCalledWith("org1", "oc1");
    expect(m.reversarCompromiso).toHaveBeenCalledTimes(1);
    expect(m.updateOrdenCompra).toHaveBeenCalledWith(
      "org1",
      "oc1",
      expect.objectContaining({ estado: "ANULADA", compromisoAplicado: false }),
    );
  });

  it("rechaza anular si la OC releída ya tiene material recepcionado (lista de la UI desactualizada)", async () => {
    // La UI todavía la ve APROBADA y sin recepciones, pero en Firestore ya se recibió una parte.
    m.getOrdenCompra.mockResolvedValueOnce(
      oc({
        estado: "APROBADA",
        items: [
          { id: "i1", cantidad: 10, total: 1_000_000, partidaId: "pt1", cantidadRecibidaAcumulada: 4 },
        ] as unknown as OrdenCompra["items"],
      }),
    );
    await expect(
      new AbastecimientoApplicationService().transicionarEstadoOC(oc(), "ANULADA", "owner"),
    ).rejects.toThrow(/material recepcionado/);
    expect(m.reversarCompromiso).not.toHaveBeenCalled();
    expect(m.updateOrdenCompra).not.toHaveBeenCalled();
  });

  it("rechaza anular una OC con recepción parcial (transición no permitida)", async () => {
    // Aunque los ítems no reflejaran la recepción, el estado releído lo impide.
    m.getOrdenCompra.mockResolvedValueOnce(oc({ estado: "RECEPCIONADA_PARCIAL" }));
    await expect(
      new AbastecimientoApplicationService().transicionarEstadoOC(oc(), "ANULADA", "owner"),
    ).rejects.toThrow(/Transición de estado inválida/);
    expect(m.reversarCompromiso).not.toHaveBeenCalled();
    expect(m.updateOrdenCompra).not.toHaveBeenCalled();
  });

  it("rechaza anular si la OC ya no existe en Firestore", async () => {
    m.getOrdenCompra.mockResolvedValueOnce(null);
    await expect(
      new AbastecimientoApplicationService().transicionarEstadoOC(oc(), "ANULADA", "owner"),
    ).rejects.toThrow(/ya no existe/);
    expect(m.reversarCompromiso).not.toHaveBeenCalled();
  });
});
