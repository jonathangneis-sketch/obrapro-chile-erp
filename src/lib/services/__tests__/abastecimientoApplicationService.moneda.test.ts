import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  procesarAprobacionCascade: vi.fn(async () => undefined),
  reversarCompromiso: vi.fn(async () => undefined),
  updateOrdenCompra: vi.fn(async () => undefined),
}));

vi.mock("@/lib/repositories/abastecimientoRepository", () => ({
  createOrdenCompra: vi.fn(),
  updateOrdenCompra: m.updateOrdenCompra,
  getOrdenCompra: vi.fn(),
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
    estado: "PENDIENTE_APROBACION",
    items: [],
    subtotal: 500,
    iva: 95,
    total: 595,
    moneda: "CLP",
    compromisoAplicado: false,
    creadoPor: "u-otro",
    ...patch,
  }) as unknown as OrdenCompra;

describe("transicionarEstadoOC — compromiso presupuestario según moneda", () => {
  beforeEach(() => vi.clearAllMocks());

  it("una OC en CLP al aprobarse compromete el presupuesto", async () => {
    await new AbastecimientoApplicationService().transicionarEstadoOC(oc(), "APROBADA", "aprobador");
    expect(m.procesarAprobacionCascade).toHaveBeenCalledTimes(1);
  });

  it.each(["UF", "USD"] as const)(
    "una OC en %s NO compromete el presupuesto (no suma UF/USD como si fueran pesos)",
    async (moneda) => {
      await new AbastecimientoApplicationService().transicionarEstadoOC(
        oc({ moneda }),
        "APROBADA",
        "aprobador",
      );
      expect(m.procesarAprobacionCascade).not.toHaveBeenCalled();
      // La OC sí queda aprobada.
      expect(m.updateOrdenCompra).toHaveBeenCalledWith(
        "org1",
        "oc1",
        expect.objectContaining({ estado: "APROBADA" }),
      );
    },
  );
});
