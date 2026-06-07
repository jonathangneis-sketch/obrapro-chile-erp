import { describe, it, expect, vi } from "vitest";
import { APUService } from "../lib/services/APUService";
import { APUDetail, ResourceSnapshot } from "../types/apu";

vi.mock("../lib/firebase", () => ({
  db: {},
  auth: {},
  storage: {}
}));

describe("Estudios MVP - APU Calculation Engine", () => {
  const apuService = new APUService();

  it("calcula costo puro sin merma ni leyes sociales", () => {
    const detail: APUDetail = {
      id: "det_1",
      recurso: {
        recursoId: "mat_1",
        categoria: "MATERIAL",
        precioSnapshot: 1000,
        codigo: "M01",
        descripcion: "Cemento",
        unidad: "bolsa"
      },
      cantidad: 2,
      subtotal: 0
    };

    const cost = apuService.calculateDetailCost(detail);
    expect(cost).toBe(2000);
  });

  it("calcula factor de ajuste (merma) en un material", () => {
    const detail: APUDetail = {
      id: "det_2",
      recurso: {
        recursoId: "mat_2",
        categoria: "MATERIAL",
        precioSnapshot: 1000,
        codigo: "M02",
        descripcion: "Arena",
        unidad: "m3"
      },
      cantidad: 10,
      factorAjustePorcentaje: 5, // 5% de merma
      subtotal: 0
    };

    const cost = apuService.calculateDetailCost(detail);
    // Cantidad = 10 * 1.05 = 10.5
    // Costo = 10.5 * 1000 = 10500
    expect(cost).toBe(10500);
  });

  it("calcula factor de ajuste en equipo (Aprobado en revisión)", () => {
    const detail: APUDetail = {
      id: "det_3",
      recurso: {
        recursoId: "eq_1",
        categoria: "EQUIPO",
        precioSnapshot: 50000,
        codigo: "E01",
        descripcion: "Retroexcavadora",
        unidad: "día"
      },
      cantidad: 1,
      factorAjustePorcentaje: 10, // 10% pérdida de eficiencia
      subtotal: 0
    };

    const cost = apuService.calculateDetailCost(detail);
    // 1 * 1.1 = 1.1
    // 1.1 * 50000 = 55000
    expect(cost).toBe(55000);
  });

  it("calcula leyes sociales SOLO para MANO_OBRA matemáticamente", () => {
    const detailManoObra: APUDetail = {
      id: "det_4",
      recurso: {
        recursoId: "mo_1",
        categoria: "MANO_OBRA",
        precioSnapshot: 40000,
        codigo: "MO01",
        descripcion: "Albañil",
        unidad: "día"
      },
      cantidad: 2,
      leyesSociales: 40, // 40% Leyes Sociales
      subtotal: 0
    };

    const costMO = apuService.calculateDetailCost(detailManoObra);
    // Base = 2 * 40000 = 80000
    // + 40% Leyes Sociales = 80000 * 1.4 = 112000
    expect(costMO).toBe(112000);

    const detailEquipoIncorrecto: APUDetail = {
      id: "det_5",
      recurso: {
        recursoId: "eq_2",
        categoria: "EQUIPO",
        precioSnapshot: 40000,
        codigo: "E02",
        descripcion: "Generador",
        unidad: "día"
      },
      cantidad: 2,
      leyesSociales: 40, // Debería ser ignorado porque es EQUIPO
      subtotal: 0
    };

    const costEQ = apuService.calculateDetailCost(detailEquipoIncorrecto);
    // Base = 2 * 40000 = 80000. No se aplican leyes sociales.
    expect(costEQ).toBe(80000);
  });

  it("calcula costo directo total sumando detalles", () => {
    const apuCalculado = apuService.calculateDirectCost({
      id: "apu_1",
      tenantId: "t_1",
      codigo: "APU01",
      descripcion: "Hormigón de fundaciones",
      unidad: "m3",
      creadoEn: "now",
      actualizadoEn: "now",
      costoDirecto: 0,
      detalles: [
        {
          id: "d_1",
          recurso: { recursoId: "m_1", categoria: "MATERIAL", precioSnapshot: 5000, codigo: "x", descripcion: "x", unidad: "x" },
          cantidad: 10,
          factorAjustePorcentaje: 5, // 5% merma -> 10.5 * 5000 = 52500
          subtotal: 0
        },
        {
          id: "d_2",
          recurso: { recursoId: "mo_1", categoria: "MANO_OBRA", precioSnapshot: 30000, codigo: "y", descripcion: "y", unidad: "y" },
          cantidad: 2,
          leyesSociales: 40, // 40% leyes soc -> 2 * 30000 = 60000 * 1.4 = 84000
          subtotal: 0
        }
      ]
    });

    expect(apuCalculado.detalles[0].subtotal).toBe(52500);
    expect(apuCalculado.detalles[1].subtotal).toBe(84000);
    expect(apuCalculado.costoDirecto).toBe(136500);
  });
});
