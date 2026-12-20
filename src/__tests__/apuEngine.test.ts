import { describe, it, expect, vi } from "vitest";
import { APUService } from "../lib/services/APUService";
import { APUDetail } from "../types/apu";
import {
  LEYES_SOCIALES_PCT,
  LEYES_SOCIALES,
  APUEngine,
} from "../lib/engines/apuEngine";

vi.mock("../lib/firebase", () => ({
  db: {},
  auth: {},
  storage: {},
}));

describe("ObraPro Chile - APU Calculation Engine", () => {
  const apuService = new APUService();

  it("lanza error claro si el cálculo daría NaN (no devuelve NaN)", () => {
    const detail = {
      id: "det_nan",
      recurso: {
        recursoId: "mat_1",
        categoria: "MATERIAL",
        precioSnapshot: Number.NaN,
        codigo: "M01",
        descripcion: "Cemento",
        unidad: "bolsa",
      },
      rendimiento: 2,
      factorAjuste: 1,
      subtotal: 0,
    } as APUDetail;
    expect(() => apuService.calculateDetailCost(detail, 0)).toThrow(/Costo inválido/);
  });

  it("calcula costo puro sin merma ni leyes sociales", () => {
    const detail: APUDetail = {
      id: "det_1",
      recurso: {
        recursoId: "mat_1",
        categoria: "MATERIAL",
        precioSnapshot: 1000,
        codigo: "M01",
        descripcion: "Cemento",
        unidad: "bolsa",
      },
      rendimiento: 2,
      factorAjuste: 1,
      subtotal: 0,
    };

    const cost = apuService.calculateDetailCost(detail, 0);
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
        unidad: "m3",
      },
      rendimiento: 10,
      factorAjuste: 1.05, // 5% de merma
      subtotal: 0,
    };

    const cost = apuService.calculateDetailCost(detail, 0);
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
        unidad: "día",
      },
      rendimiento: 1,
      factorAjuste: 1.1, // 10% pérdida de eficiencia
      subtotal: 0,
    };

    const cost = apuService.calculateDetailCost(detail, 0);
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
        unidad: "día",
      },
      rendimiento: 2,
      factorAjuste: 1,
      subtotal: 0,
    };

    const costMO = apuService.calculateDetailCost(detailManoObra, 0.4); // 40% Leyes Sociales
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
        unidad: "día",
      },
      rendimiento: 2,
      factorAjuste: 1,
      subtotal: 0,
    };

    const costEQ = apuService.calculateDetailCost(detailEquipoIncorrecto, 0.4);
    // Base = 2 * 40000 = 80000. No se aplican leyes sociales.
    expect(costEQ).toBe(80000);
  });

  // ── Tests normativos leyes sociales ──────────────────────────────────────

  it("LEYES_SOCIALES_PCT default debe ser ≥ 60% (mínimo profesional CChC/ONDAC)", () => {
    expect(LEYES_SOCIALES_PCT).toBeGreaterThanOrEqual(
      LEYES_SOCIALES.minProfesional,
    );
    // El 30% y 20% son valores académicos — inaceptables en presupuestos reales
    expect(LEYES_SOCIALES_PCT).not.toBe(0.3);
    expect(LEYES_SOCIALES_PCT).not.toBe(0.2);
  });

  it("LEYES_SOCIALES.minProfesional debe ser 0.60", () => {
    expect(LEYES_SOCIALES.minProfesional).toBe(0.6);
  });

  it("APUEngine aplica leyes sociales correctamente con MO HD/UO", () => {
    // Maestro 1ª: $60.000/jornada, 0.50 HD/m² → 2 m²/jornada
    // Costo MO por m² = 60000 × 0.50 × (1 + 0.65) = 49500
    const mo = APUEngine.calcularManoObra(
      [
        {
          id: "mo1",
          cargo: "Maestro",
          sueldoDiarioCLP: 60000,
          rendimientoHD: 0.5,
        },
      ],
      0.65,
    );
    expect(mo[0].costoUnitario).toBeCloseTo(49500, 0);
  });

  it("APUEngine con LS 0.65: costo MO mayor que con 0.30 (validación regresión)", () => {
    const moBase = [
      {
        id: "mo1",
        cargo: "Maestro",
        sueldoDiarioCLP: 50000,
        rendimientoHD: 1.0,
      },
    ];
    const con65 = APUEngine.calcularManoObra(moBase, 0.65)[0].costoUnitario!;
    const con30 = APUEngine.calcularManoObra(moBase, 0.3)[0].costoUnitario!;
    expect(con65).toBeGreaterThan(con30);
    expect(con65).toBeCloseTo(82500, 0); // 50000 × 1 × 1.65
    expect(con30).toBeCloseTo(65000, 0); // 50000 × 1 × 1.30
  });

  it("calcula costo directo total sumando detalles", () => {
    const apuCalculado = apuService.calculateDirectCost({
      id: "apu_1",
      organizationId: "t_1",
      codigo: "APU01",
      descripcion: "Hormigón de fundaciones",
      unidad: "m3",
      creadoEn: "now",
      actualizadoEn: "now",
      rendimientoDiario: 1,
      leyesSocialesPct: 0.4, // 40% leyes sociales global
      version: 1,
      estado: "VIGENTE",
      recursosIds: [],
      costoDirecto: 0,
      detalles: [
        {
          id: "d_1",
          recurso: {
            recursoId: "m_1",
            categoria: "MATERIAL",
            precioSnapshot: 5000,
            codigo: "x",
            descripcion: "x",
            unidad: "x",
          },
          rendimiento: 10,
          factorAjuste: 1.05, // 5% merma -> 10.5 * 5000 = 52500
          subtotal: 0,
        },
        {
          id: "d_2",
          recurso: {
            recursoId: "mo_1",
            categoria: "MANO_OBRA",
            precioSnapshot: 30000,
            codigo: "y",
            descripcion: "y",
            unidad: "y",
          },
          rendimiento: 2,
          factorAjuste: 1,
          subtotal: 0,
        },
      ],
    });

    expect(apuCalculado.detalles[0].subtotal).toBe(52500);
    expect(apuCalculado.detalles[1].subtotal).toBe(84000);
    expect(apuCalculado.costoDirecto).toBe(136500);
  });
});
