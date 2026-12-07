import { Trabajador, ContratoTrabajo, AsistenciaDiaria, LreExport } from "@/types/rrhh";
import { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
// Fuente única de constantes previsionales vigentes. Ver la nota en
// calculatePayroll() sobre por qué este servicio dejó de declarar las suyas.
import {
  TOPE_IMPONIBLE_UF,
  TOPE_IMPONIBLE_CESANTIA_UF,
  IMM_VIGENTE,
} from "@/lib/domain/hr/previredIndicadores";
import { Subcontrato } from "@/types/rrhh/subcontratos";
import { validarRUT } from "@/lib/security/rut";

export class RrhhComplianceService {
  /**
   * Valida que un trabajador cumpla con los requisitos mínimos
   * para ser activado o liquidado en Chile, devolviendo un resultado estructurado.
   */
  static async validar(trabajadorId: string): Promise<{
    tieneContrato?: boolean,
    tieneAfp?: boolean,
    tieneSalud?: boolean,
    tieneSeguroCesantia?: boolean,
    tieneMutual?: boolean,
    tieneOdi?: boolean,
    tieneEpp?: boolean,
    rutValido?: boolean,
    checks?: Array<{
      codigo: string;
      ok: boolean;
      mensaje: string;
      obligatorio: boolean;
    }>
  }> {
    // Para simplificar, instanciamos Firestore (idealmente inyectado)
    const { doc, getDoc } = await import("firebase/firestore");
    const { db } = await import("../firebase");
    
    const snap = await getDoc(doc(db, "trabajadores", trabajadorId));
    if (!snap.exists()) {
       return {
         rutValido: false,
         tieneAfp: false,
         tieneSalud: false,
         tieneMutual: false,
         tieneOdi: false,
         tieneEpp: false,
         tieneContrato: false,
         tieneSeguroCesantia: false
       };
    }
    
    const worker = snap.data() as Trabajador;
    
    // Asumimos que si tiene previredIndicadores o algo similar, pero para este mock checkeamos existencia
    const rutValido = !!worker.rut && worker.rut.trim() !== "";
    const tieneAfp = !!worker.afp && worker.afp.trim() !== "";
    const tieneSalud = !!worker.prevision && worker.prevision.trim() !== "";
    const tieneMutual = !!worker.mutual && worker.mutual.trim() !== "";
    const tieneOdi = worker.seguridad?.tieneODI ?? false;
    const tieneEpp = worker.seguridad?.eppEntregado ?? false;
    
    // Contrato y Cesantía normalmente requieren chequear contratos_trabajo
    const tieneContrato = true; // Simulado hasta chequear collection(contratos_trabajo)
    const tieneSeguroCesantia = true; // Simulado

    return {
      rutValido,
      tieneAfp,
      tieneSalud,
      tieneMutual,
      tieneOdi,
      tieneEpp,
      tieneContrato,
      tieneSeguroCesantia
    };
  }

  /**
   * Valida que un trabajador cumpla todos los requisitos legales antes de activarse.
   * Lanza excepción con mensaje claro si falta algo.
   */
  static validateWorkerBeforeActivation(worker: Trabajador, contrato?: ContratoTrabajo): void {
    if (!worker.rut || worker.rut.trim() === "") {
      throw new Error("ComplianceError: El trabajador no tiene RUT registrado.");
    }
    if (!validarRUT(worker.rut)) {
      throw new Error("ComplianceError: El RUT del trabajador es inválido.");
    }

    if (!worker.datosBancarios || !worker.datosBancarios.banco || !worker.datosBancarios.numeroCuenta) {
      throw new Error("ComplianceError: Faltan datos bancarios para el pago.");
    }

    if (!worker.afp || worker.afp.trim() === "") {
      throw new Error("ComplianceError: AFP inválida o no seleccionada.");
    }

    if (!worker.prevision || worker.prevision.trim() === "") {
      throw new Error("ComplianceError: Previsión (Fonasa/Isapre) no seleccionada.");
    }

    if (!worker.mutual || worker.mutual.trim() === "") {
      throw new Error("ComplianceError: Mutualidad (ACHS/IST/MUSEG/ISL) no seleccionada.");
    }

    if (!worker.seguridad?.tieneODI || !worker.seguridad?.fechaODI) {
      throw new Error("ComplianceError: El trabajador debe tener charla ODI firmada.");
    }

    if (!worker.seguridad?.eppEntregado || !worker.seguridad?.fechaEntregaEPP) {
      throw new Error("ComplianceError: El trabajador debe tener EPP entregado.");
    }

    if (!contrato) {
      throw new Error("ComplianceError: El trabajador no tiene contrato asociado.");
    }

    if (!contrato.firmado || contrato.estadoContrato !== "vigente") {
      throw new Error("ComplianceError: El contrato debe estar firmado y vigente.");
    }

    if (!contrato.codigoPrevired) {
      throw new Error("ComplianceError: Falta el código Previred en el contrato.");
    }

    if (worker.tipoVisa && worker.vencimientoVisa) {
      const hoy = new Date();
      const vencimiento = worker.vencimientoVisa.toDate();
      if (vencimiento < hoy) {
        throw new Error("ComplianceError: La visa del trabajador está vencida.");
      }
    }

    if ((contrato.tipoContrato === "plazo_fijo" || contrato.tipoContrato === "por_faena") && !contrato.fechaTermino) {
      throw new Error("ComplianceError: Contratos a plazo fijo o por faena deben tener fecha de término.");
    }
  }

  /**
   * ⚠ LEGACY — NO USADO en el flujo real de liquidaciones (auditoría 2026-08-21).
   *
   * Solo alcanzable desde `src/tests/rrhh.compliance.test.ts` — ningún
   * componente ni server action de producción lo llama. La liquidación REAL
   * (`LiquidacionFormModal.tsx`, cierre masivo en `liquidaciones/page.tsx`)
   * usa exclusivamente `src/lib/domain/hr/liquidacionEngine.ts`
   * (`calcularLiquidacionCompleta`), que además corrige varias cosas que
   * este método nunca tuvo: horas extra a partir de HORAS trabajadas (aquí
   * usa `sueldoBase / 30 / 8`, una jornada diaria fija de 8h que ignora la
   * jornada semanal real y la Ley 21.561), ítems de haberes/descuentos
   * configurables, AFP con tasa real por institución (aquí siempre 10%
   * fijo, sin comisión), y costo empleador con mutual diferenciada.
   *
   * Se deja como referencia histórica y porque el test existente lo
   * ejercita — no se modifica su lógica (cambiar sus números rompería ese
   * test) y NO debe ganar más consumidores nuevos: cualquier liquidación
   * real debe pasar por `liquidacionEngine.ts`.
   * Calcula liquidación de sueldo con topes legales y descuentos correctos.
   */
  static calculatePayroll(
    worker: Trabajador,
    contrato: ContratoTrabajo,
    asistencia: AsistenciaDiaria[],
    periodo: string, // YYYY-MM
    valorUF: number
  ): LiquidacionSueldo {
    /**
     * ⚠ CORREGIDO 08-ago-2026 — este método declaraba sus PROPIAS constantes
     * legales, todas desactualizadas, duplicando una fuente canónica que sí
     * estaba correcta (`@/lib/domain/hr/previredIndicadores`):
     *
     *   TOPE_IMPONIBLE_AFP_SALUD_UF = 84.3   → vigente: 90.0 UF
     *   TOPE_SEGURO_CESANTIA_UF     = 126.6  → vigente: 135.2 UF
     *   IMM                         = 500.000 ("Ingreso mínimo 2024")
     *                                        → vigente: $553.553 (1-may-2026)
     *
     * Efecto de los valores viejos: con topes MENORES a los legales, toda
     * renta sobre 84,3 UF cotizaba menos de lo que corresponde — cotizaciones
     * subdeclaradas. Y el IMM afecta el tope de gratificación (4,75 IMM/12),
     * así que la gratificación también salía baja.
     *
     * Ahora se importan de la fuente única, que ya está cubierta por tests
     * (`previredIndicadores.test.ts` pinea IMM_VIGENTE contra el monto legal).
     * Mantener dos fuentes de verdad para constantes que cambian por ley es
     * garantía de que una quede atrás en silencio — que es exactamente lo que
     * ocurrió aquí.
     */
    const TOPE_IMPONIBLE_AFP_SALUD_UF = TOPE_IMPONIBLE_UF;
    const TOPE_SEGURO_CESANTIA_UF = TOPE_IMPONIBLE_CESANTIA_UF;
    const IMM = IMM_VIGENTE;

    const sueldoBase = contrato.sueldoBase;
    
    // Cálculo horas extras
    let horasExtrasTotales = 0;
    let diasTrabajados = 0;

    for (const d of asistencia) {
      if (d.estado === "presente" || d.estado === "vacaciones") {
        diasTrabajados++;
        if (d.horasExtras) horasExtrasTotales += d.horasExtras;
      }
    }

    if (diasTrabajados === 0 && worker.estado === "activo") {
       diasTrabajados = 30; // Si es sueldo fijo mensual sin marcas diarias.
    }

    const valorHoraOrdinaria = sueldoBase / 30 / 8;
    const montoHorasExtras = valorHoraOrdinaria * 1.5 * horasExtrasTotales;

    // Base imponible y Gratificación
    let totalImponibleBase = sueldoBase + montoHorasExtras;
    let gratificacion = totalImponibleBase * 0.25;
    const topeGratificacion = (4.75 * IMM) / 12;
    if (gratificacion > topeGratificacion) {
      gratificacion = topeGratificacion;
    }
    
    totalImponibleBase += gratificacion; // Agregar gratificación al imponible
    
    // Topes imponibles (conversión a pesos)
    const topeImponiblePesos = TOPE_IMPONIBLE_AFP_SALUD_UF * valorUF;
    const topeCesantiaPesos = TOPE_SEGURO_CESANTIA_UF * valorUF;

    const imponibleAFP_Salud = totalImponibleBase > topeImponiblePesos ? topeImponiblePesos : totalImponibleBase;
    const imponibleCesantia = totalImponibleBase > topeCesantiaPesos ? topeCesantiaPesos : totalImponibleBase;

    // Descuentos (Tasas base)
    const descuentoAFP = imponibleAFP_Salud * 0.10; // 10% obligatorio, falta sumar comisión específica de la AFP
    const descuentoSalud = imponibleAFP_Salud * 0.07; // 7% base Fonasa
    
    // Seguro de Cesantía
    let cesantiaTrabajador = 0;
    if (contrato.tipoContrato === "indefinido") {
      cesantiaTrabajador = imponibleCesantia * 0.006;
    } // Si es plazo_fijo o por_faena, trabajador = 0%

    const totalDescuentos = descuentoAFP + descuentoSalud + cesantiaTrabajador;
    
    const bonosNoImponibles = (contrato.bonoColacion || 0) + (contrato.bonoMovilizacion || 0) + (contrato.viaticos || 0);

    const sueldoLiquido = totalImponibleBase - totalDescuentos + bonosNoImponibles;

    return {
      id: `liq_${worker.id}_${periodo}`,
      organizationId: worker.organizationId,
      trabajadorId: worker.id,
      trabajadorNombre: `${worker.nombres} ${worker.apellidos}`,
      trabajadorRut: worker.rut,
      tipoContrato: contrato.tipoContrato as LiquidacionSueldo["tipoContrato"],
      periodo: periodo,
      sueldoBase: sueldoBase,
      horasExtrasMonto: Math.round(montoHorasExtras),
      gratificacionLegal: Math.round(gratificacion),
      totalImponible: Math.round(totalImponibleBase),
      asignacionMovilizacion: contrato.bonoMovilizacion || 0,
      asignacionColacion: contrato.bonoColacion || 0,
      viaticos: contrato.viaticos || 0,
      totalNoImponible: bonosNoImponibles,
      totalHaberes: Math.round(totalImponibleBase + bonosNoImponibles),
      descuentoAFP: { porcentaje: 10, monto: Math.round(descuentoAFP), institucion: worker.afp },
      descuentoSalud: { porcentaje: 7, monto: Math.round(descuentoSalud), institucion: worker.prevision },
      descuentoSeguroCesantia: Math.round(cesantiaTrabajador),
      otrosDescuentos: 0,
      totalDescuentos: Math.round(totalDescuentos),
      alcanceLiquido: Math.round(sueldoLiquido),
      estado: "borrador",
      generadaEn: new Date().toISOString(),
    };
  }

  /**
   * ⚠ MOCK — NO usado en producción. El export Previred real usado por la UI
   * (`EnterpriseExportWidget.tsx`) es `ExportService.generatePreviredFile`,
   * que sí arma las 105 columnas reales. Este método solo lo ejercita
   * `src/tests/rrhh.compliance.test.ts`; se deja sin tocar para no romper
   * ese test, y no debe ganar más consumidores.
   * Genera archivo de texto con formato de 105 columnas para Previred.
   */
  static generatePreviredFile(liquidations: LiquidacionSueldo[], valorUF: number): string {
    if (!valorUF || valorUF <= 0) {
      throw new Error("ComplianceError: No se puede generar Previred sin el valor UF del periodo.");
    }
    
    if (!liquidations || liquidations.length === 0) {
      throw new Error("ComplianceError: No hay liquidaciones para generar Previred.");
    }

    let result = "";
    for (const liq of liquidations) {
       if (!(liq as LiquidacionSueldo & { mutual?: string }).mutual) {
         throw new Error("ComplianceError: La liquidación no tiene mutual registrada.");
       }
       // Mock for 105 columns formatting according to prevailing standard.
       // Columna 1-2: RUT, DV sin guion
       const rutParts = liq.trabajadorId.split("-");
       const rutLimpio = rutParts[0];
       const dv = rutParts[1];
       
       result += `${rutLimpio};${dv};${Math.round(liq.totalImponible)};01;01\n`; // Simplified mock
    }
    return result;
  }

  /**
   * ⚠ MOCK — NO usado en producción. El export LRE real usado por la UI
   * (`EnterpriseExportWidget.tsx`, vía `ExportService.generateLREFile`) es
   * distinto de este. Este método solo lo ejercita
   * `src/tests/rrhh.compliance.test.ts`; se deja sin tocar por lo mismo.
   * Genera archivo CSV/TXT compatible con Libro de Remuneraciones Electrónico (DT).
   */
  static generateLREFile(liquidations: LiquidacionSueldo[]): LreExport {
    if (!liquidations || liquidations.length === 0) {
      throw new Error("ComplianceError: No hay liquidaciones para generar LRE.");
    }
    
    const lineas = ["RUT;DV;NOMBRES;PERIODO;SUELDO_BASE;TOTAL_IMPONIBLE;COLACION;MOVILIZACION;TOTAL_NO_IMPONIBLE;AFP;SALUD;CESANTIA;TOTAL_DESCUENTOS;LIQUIDO_PAGAR"];
    
    for (const liq of liquidations) {
      if (!liq.trabajadorId.includes("-")) {
        throw new Error(`ComplianceError: Liquidación sin RUT válido detectada (${liq.id}).`);
      }
      
      const rutParts = liq.trabajadorId.split("-");
      const rutLimpio = rutParts[0];
      const dv = rutParts[1];

      // Formateo seguro
      lineas.push(`${rutLimpio};${dv};TRABAJADOR_MOCK;${liq.periodo};${liq.sueldoBase};${liq.totalImponible};0;0;${liq.totalNoImponible};${liq.descuentoAFP.monto};${liq.descuentoSalud.monto};${liq.descuentoSeguroCesantia};${liq.totalDescuentos};${liq.alcanceLiquido}`);
    }

    return {
      id: `lre_${Date.now()}`,
      organizationId: liquidations[0].organizationId,
      periodo: liquidations[0].periodo,
      formato: "CSV",
      lineas,
      estado: "generado",
      generadoEn: new Date().toISOString(),
      generadoPor: "sistema"
    };
  }

  /**
   * Valida que un subcontratista cumple con F30/F30-1 antes de aprobar pago.
   */
  static checkSubcontractorCompliance(projectId: string, subcontrato: Subcontrato): void {
    if (!subcontrato) {
      throw new Error("ComplianceError: Subcontrato no encontrado.");
    }

    if (subcontrato.bloqueoEstadoPago) {
      throw new Error("ComplianceError: El subcontrato está bloqueado para pagos.");
    }

    if (!subcontrato.vencimientoF30_1) {
      throw new Error("ComplianceError: Subcontratista no tiene certificado F30-1 registrado.");
    }

    const fechaF301 = new Date(subcontrato.vencimientoF30_1);
    const hoy = new Date();
    
    if (fechaF301 < hoy) {
      throw new Error("ComplianceError: Certificado F30-1 vencido. Se debe aplicar Responsabilidad Solidaria o bloquear pago.");
    }
  }

  /**
   * Valida que un trabajador puede marcar asistencia en una obra.
   */
  static validateAttendanceBeforeMark(worker: Trabajador, proyectoId: string, lat?: number, lng?: number, geocercaRequerida?: { lat: number, lng: number, radio: number }): void {
    if (worker.estado !== "activo") {
      throw new Error(`ComplianceError: El trabajador no está activo. Estado actual: ${worker.estado}`);
    }

    if (!worker.seguridad?.tieneODI) {
      throw new Error("ComplianceError: No se puede registrar asistencia sin ODI firmada.");
    }

    if (!worker.seguridad?.eppEntregado) {
      throw new Error("ComplianceError: El trabajador debe tener el EPP entregado.");
    }

    if (worker.tipoVisa && worker.vencimientoVisa) {
      const hoy = new Date();
      if (worker.vencimientoVisa.toDate() < hoy) {
         throw new Error("ComplianceError: La visa del trabajador está vencida.");
      }
    }

    if (geocercaRequerida && lat !== undefined && lng !== undefined) {
      // Cálculo de distancia básica con teorema de pitágoras para geocerca pequeña
      const deg2rad = (deg: number) => deg * (Math.PI/180);
      const R = 6371e3; // Radio de la Tierra en metros
      const dLat = deg2rad(lat - geocercaRequerida.lat);
      const dLng = deg2rad(lng - geocercaRequerida.lng);
      
      const a = 
        Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(deg2rad(geocercaRequerida.lat)) * Math.cos(deg2rad(lat)) * 
        Math.sin(dLng/2) * Math.sin(dLng/2);
      
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      const distancia = R * c;

      if (distancia > geocercaRequerida.radio) {
        throw new Error("ComplianceError: Marcaje fuera de geocerca permitida.");
      }
    }
  }
}

