import { describe, expect, it } from "vitest";
import { RrhhComplianceService } from "../RrhhComplianceService";

const validWorker = {
  id: "12345678-5",
  organizationId: "org_1",
  rut: "12.345.678-5",
  nombres: "Juan",
  apellidos: "Pérez",
  cargoId: "c-01",
  tipoContrato: "indefinido",
  fechaIngreso: { toMillis: () => Date.now() - 1000 } as any,
  sueldoBase: 1_000_000,
  afp: "Modelo",
  prevision: "fonasa",
  mutual: "museg",
  estado: "inactivo",
  datosBancarios: {
    banco: "Banco de Chile",
    tipoCuenta: "corriente",
    numeroCuenta: "12345678",
  },
  seguridad: {
    tieneODI: true,
    fechaODI: { toMillis: () => Date.now() - 1000 } as any,
    eppEntregado: true,
    fechaEntregaEPP: { toMillis: () => Date.now() - 1000 } as any,
  },
};

const validContrato = {
  id: "ct-001",
  organizationId: "org_1",
  trabajadorId: "12345678-9",
  trabajadorNombre: "Juan Pérez",
  trabajadorRut: "12.345.678-9",
  cargo: "Operario",
  tipoContrato: "indefinido",
  sueldoBase: 1_000_000,
  fechaInicio: { toMillis: () => Date.now() - 1000 } as any,
  firmado: true,
  codigoPrevired: "01",
  estadoContrato: "vigente",
};

const validLiquidation = {
  id: "12345678-9_2026-08",
  trabajadorId: "12345678-9",
  trabajadorNombre: "Juan Pérez",
  trabajadorRut: "12.345.678-9",
  periodo: "2026-08",
  sueldoBase: 1_000_000,
  horasExtrasMonto: 0,
  gratificacionLegal: 0,
  totalImponible: 1_000_000,
  asignacionMovilizacion: 0,
  asignacionColacion: 0,
  totalNoImponible: 0,
  totalHaberes: 1_000_000,
  descuentoAFP: { porcentaje: 10.58, monto: 105_800, institucion: "Modelo" },
  descuentoSalud: { porcentaje: 7, monto: 70_000, institucion: "fonasa" },
  descuentoSeguroCesantia: 6_000,
  totalDescuentos: 181_800,
  alcanceLiquido: 818_200,
  conceptos: [],
  codigoPrevired: "01",
  tipoContrato: "indefinido",
  mutual: "museg",
  estado: "borrador",
  organizationId: "org_1",
  generadaEn: new Date().toISOString(),
};

const mockRepo = {
  getSubcontrato: async (projectId: string, rut: string) => {
    if (rut !== "12345678-9") return null;
    return {
      id: "12345678-9",
      organizationId: "org_1",
      projectId,
      razonSocial: "Subcontratista Test",
      especialidad: "electrico",
      montoContratoNeto: 1000000,
      porcentajeRetencionGarantia: 5,
      tieneF30AlDia: true,
      tieneF30_1AlDia: true,
      vencimientoF30_1: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
      bloqueoEstadoPago: false,
      creadoPor: "user_1",
    };
  },
};

describe("RrhhComplianceService", () => {
  it("valida un trabajador antes de activarlo cuando cumple los requisitos", () => {
    expect(() => RrhhComplianceService.validateWorkerBeforeActivation(validWorker as any, validContrato as any)).not.toThrow();
  });

  it("lanza error cuando el trabajador tiene RUT inválido", () => {
    const invalidWorker = { ...validWorker, rut: "12.345.678-0" };
    expect(() => RrhhComplianceService.validateWorkerBeforeActivation(invalidWorker as any, validContrato as any)).toThrow();
  });

  it("lanza error cuando falta mutual en la liquidación Previred", () => {
    expect(() =>
      RrhhComplianceService.generatePreviredFile([
        { ...validLiquidation, mutual: undefined } as any,
      ], 80_000),
    ).toThrow();
  });

  it("genera un archivo Previred CSV válido para una liquidación correcta", () => {
    const csv = RrhhComplianceService.generatePreviredFile([validLiquidation as any], 80_000);
    expect(csv).toContain("12");
    expect(csv.split("\n")).toHaveLength(2); // Una línea más el salto
  });

  it("genera un archivo LRE válido", () => {
    const lre = RrhhComplianceService.generateLREFile([validLiquidation as any]);
    expect(lre.lineas[0]).toContain("RUT");
    expect(lre.lineas[1]).toContain("2026-08");
    expect(lre.lineas).toHaveLength(2);
  });

  it("lanza error si el subcontratista no existe al verificar cumplimiento", async () => {
    // La prueba real es con checkSubcontractorCompliance(projectId, subcontrato)
    expect(() => RrhhComplianceService.checkSubcontractorCompliance("proj_1", null as any)).toThrow(/no encontrado/i);
  });

  it("verifica un subcontratista con F30-1 vigente correctamente", async () => {
    const subcontrato = await mockRepo.getSubcontrato("proj_1", "12345678-9");
    expect(() => RrhhComplianceService.checkSubcontractorCompliance("proj_1", subcontrato as any)).not.toThrow();
  });
});
