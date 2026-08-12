import { describe, test, expect } from 'vitest';
import { RrhhComplianceService } from "@/lib/services/RrhhComplianceService";
import { Trabajador, ContratoTrabajo, AsistenciaDiaria } from "@/types/rrhh";
import { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { Subcontrato } from "@/types/rrhh/subcontratos";
import { TOPE_IMPONIBLE_UF } from "@/lib/domain/hr/previredIndicadores";
import { Timestamp } from "firebase/firestore";

describe("RRHH Compliance Service", () => {
  const getMockWorker = (): Trabajador => ({
    id: "12345678-5",
    organizationId: "org-1",
    rut: "12.345.678-5",
    nombres: "Juan",
    apellidos: "Perez",
    cargoId: "cargo-1",
    tipoContrato: "indefinido",
    fechaIngreso: Timestamp.now(),
    sueldoBase: 500000,
    afp: "Habitat",
    prevision: "fonasa",
    mutual: "achs",
    estado: "activo",
    datosBancarios: { banco: "Estado", tipoCuenta: "rut", numeroCuenta: "12345678" },
    seguridad: {
      tieneODI: true,
      fechaODI: Timestamp.now(),
      eppEntregado: true,
      fechaEntregaEPP: Timestamp.now(),
    }
  });

  const getMockContrato = (): ContratoTrabajo => ({
    id: "contrato-1",
    organizationId: "org-1",
    trabajadorId: "12345678-9",
    trabajadorNombre: "Juan Perez",
    trabajadorRut: "12345678-9",
    cargo: "Maestro",
    tipoContrato: "indefinido",
    sueldoBase: 500000,
    fechaInicio: Timestamp.now(),
    firmado: true,
    codigoPrevired: "01",
    estadoContrato: "vigente"
  });

  test("Activar trabajador sin contrato lanza error", () => {
    const worker = getMockWorker();
    expect(() => {
      RrhhComplianceService.validateWorkerBeforeActivation(worker, undefined);
    }).toThrow("ComplianceError: El trabajador no tiene contrato asociado.");
  });

  test("Activar trabajador con AFP inválida lanza error", () => {
    const worker = getMockWorker();
    worker.afp = "";
    const contrato = getMockContrato();
    expect(() => {
      RrhhComplianceService.validateWorkerBeforeActivation(worker, contrato);
    }).toThrow("ComplianceError: AFP inválida o no seleccionada.");
  });

  test("Activar trabajador con visa vencida lanza error", () => {
    const worker = getMockWorker();
    worker.tipoVisa = "temporal";
    // Visa vencida ayer
    worker.vencimientoVisa = Timestamp.fromDate(new Date(Date.now() - 86400000));
    const contrato = getMockContrato();
    expect(() => {
      RrhhComplianceService.validateWorkerBeforeActivation(worker, contrato);
    }).toThrow("ComplianceError: La visa del trabajador está vencida.");
  });

  /**
   * ⚠ CORREGIDO 08-ago-2026 — este test se llamaba "tope 90 UF (84.3 UF
   * actuales)" y verificaba 84,3. El propio nombre admitía la contradicción:
   * sabía que el tope legal es 90 UF y aun así fijaba el valor del código.
   *
   * Es el antipatrón de escribir el test contra la implementación en vez de
   * contra la norma: en vez de detectar que la constante estaba desactualizada,
   * la blindaba. Mientras existió, cualquiera que corrigiera el tope a su valor
   * legal veía fallar la suite y podía concluir que su corrección estaba mal.
   *
   * El esperado ahora sale de la fuente única (`previredIndicadores`), que a su
   * vez está pineada contra el monto legal en `previredIndicadores.test.ts`.
   */
  test("el descuento AFP se calcula sobre el tope imponible legal vigente", () => {
    const worker = getMockWorker();
    const contrato = getMockContrato();
    contrato.sueldoBase = 5000000; // Supera el tope imponible
    const valorUF = 38000;

    const asistencia: AsistenciaDiaria[] = Array(30).fill({ estado: "presente" });

    const liquidacion = RrhhComplianceService.calculatePayroll(worker, contrato, asistencia, "2024-10", valorUF);

    // Tope vigente: 90 UF (no 84,3). Ver previredIndicadores.TOPE_IMPONIBLE_UF.
    const topeEsperado = TOPE_IMPONIBLE_UF * valorUF;
    expect(liquidacion.totalImponible).toBeGreaterThan(5000000);
    expect(liquidacion.descuentoAFP.monto).toBe(Math.round(topeEsperado * 0.10));
  });

  test("contrato normativo: el tope imponible general vigente es 90 UF", () => {
    // Pin explícito. Si cambia por ley, este test debe actualizarse a
    // conciencia — no recalcularse solo desde la constante.
    expect(TOPE_IMPONIBLE_UF).toBe(90.0);
  });

  test("Calcular cesantía para plazo fijo es 0% trabajador", () => {
    const worker = getMockWorker();
    const contrato = getMockContrato();
    contrato.tipoContrato = "plazo_fijo";
    contrato.fechaTermino = Timestamp.fromDate(new Date(Date.now() + 86400000 * 30));
    const valorUF = 38000;
    
    const asistencia: AsistenciaDiaria[] = Array(30).fill({ estado: "presente" });

    const liquidacion = RrhhComplianceService.calculatePayroll(worker, contrato, asistencia, "2024-10", valorUF);
    
    expect(liquidacion.descuentoSeguroCesantia).toBe(0); // El trabajador no paga seguro si es plazo fijo
  });

  test("Generar Previred sin valor UF lanza error", () => {
    expect(() => {
      RrhhComplianceService.generatePreviredFile([{ id: "liq-1", trabajadorId: "12345678-9" } as LiquidacionSueldo], 0);
    }).toThrow("ComplianceError: No se puede generar Previred sin el valor UF del periodo.");
  });

  test("Generar LRE con liquidación sin RUT lanza error", () => {
    expect(() => {
      RrhhComplianceService.generateLREFile([{ id: "liq-1", trabajadorId: "SINVALIDRUT" } as LiquidacionSueldo]);
    }).toThrow("ComplianceError: Liquidación sin RUT válido detectada (liq-1).");
  });

  test("Aprobar pago subcontrato con F30-1 vencido lanza error", () => {
    const subcontrato: Subcontrato = {
      id: "sub-1",
      organizationId: "org-1",
      proyectoId: "p-1",
      rutEmpresa: "77.777.777-7",
      razonSocial: "Sub SpA",
      especialidad: "Pintura",
      montoTotal: 10000,
      fechaInicio: Timestamp.now(),
      estado: "vigente",
      retencionAplicada: 5,
      bloqueoEstadoPago: false,
      vencimientoF30_1: "2023-01-01", // Fecha pasada
      creadoEn: new Date().toISOString()
    };

    expect(() => {
      RrhhComplianceService.checkSubcontractorCompliance("p-1", subcontrato);
    }).toThrow("ComplianceError: Certificado F30-1 vencido. Se debe aplicar Responsabilidad Solidaria o bloquear pago.");
  });

  test("Marcar asistencia sin ODI lanza error", () => {
    const worker = getMockWorker();
    worker.seguridad.tieneODI = false; // Sin charla ODI
    expect(() => {
      RrhhComplianceService.validateAttendanceBeforeMark(worker, "p-1");
    }).toThrow("ComplianceError: No se puede registrar asistencia sin ODI firmada.");
  });

  test("Marcar asistencia fuera de geocerca lanza error", () => {
    const worker = getMockWorker();
    const centroObra = { lat: -33.4372, lng: -70.6506, radio: 100 }; // Obra en santiago centro
    
    // El trabajador marca a 5 km de distancia
    const ubicacionTrabajador = { lat: -33.4800, lng: -70.6506 };

    expect(() => {
      RrhhComplianceService.validateAttendanceBeforeMark(worker, "p-1", ubicacionTrabajador.lat, ubicacionTrabajador.lng, centroObra);
    }).toThrow("ComplianceError: Marcaje fuera de geocerca permitida.");
  });
});
