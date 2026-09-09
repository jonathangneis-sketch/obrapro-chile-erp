import { Contrato } from "../db/schema_rrhh";

/**
 * ⚠ LEGACY — NO USADO en el flujo real de liquidaciones (auditoría 2026-08-21).
 *
 * Este motor solo es alcanzable desde `src/app/actions/rrhh.ts` →
 * `simularLiquidacion()`, un server action de MOCK (trabaja sobre un
 * `mockTrabajadorDB` hardcodeado, no consulta Firestore) que alimenta la
 * vista previa de `ExpedienteDrawer.tsx` en la ficha del trabajador — una
 * simulación rápida, nunca una liquidación real emitida ni persistida.
 *
 * La liquidación REAL (`LiquidacionFormModal.tsx`, cierre masivo en
 * `liquidaciones/page.tsx`) usa exclusivamente
 * `src/lib/domain/hr/liquidacionEngine.ts` (`calcularLiquidacionCompleta`),
 * que reutiliza las mismas tasas/topes de `previredIndicadores.ts` y el
 * mismo cálculo de hora extra de `costoManoObra.ts` — no la fórmula de
 * `valorHoraExtra` de este archivo, que quedó duplicada aquí antes de esa
 * unificación.
 *
 * Se deja este archivo como referencia histórica de la fórmula de horas
 * extra (Ley 40h) y del server action de simulación, pero NO debe ganar un
 * tercer punto de cálculo: cualquier cambio a la lógica real de liquidación
 * va en `liquidacionEngine.ts`, nunca aquí.
 *
 * Parámetros Mensuales del Sistema (Idealmente consultados desde DB o Previred API)
 * Actualizados a 2026.
 */
export interface ParametrosMensuales {
  uf: number;
  utm: number;
  imm: number; // Ingreso Mínimo Mensual
  topePrevisionalUF: number; // 85.7 (AFP y Salud)
  topeAfcUF: number;         // 128.5 (Seguro Cesantía)
}

/**
 * Datos de entrada para calcular el mes de un trabajador
 */
export interface InputLiquidacion {
  contrato: Contrato;
  diasTrabajados: number;
  horasExtras: number;
  tratosTerreno: number; // Monto ganado por avance físico de obra (Imponible)
  bonosImponibles: number;
  bonosNoImponibles: number; // Ej: Colación, Movilización, Viáticos
  tasaAfp: number; // Ej: 11.44 para Modelo (10% capitalización + 1.44% comisión)
  planIsapreUF?: number; // Si tiene Isapre, el valor pactado en UF. Si no, usa 7% Fonasa.
}

export class RemuneracionesEngine {
  private p: ParametrosMensuales;

  constructor(parametros: ParametrosMensuales) {
    this.p = parametros;
  }

  public calcularLiquidacion(input: InputLiquidacion) {
    const { contrato, diasTrabajados, horasExtras, tratosTerreno, bonosImponibles, bonosNoImponibles, tasaAfp, planIsapreUF } = input;

    // 1. Sueldo Base Proporcional a días trabajados
    const sueldoBaseProporcional = (contrato.sueldoBase / 30) * diasTrabajados;

    // 2. Cálculo Horas Extras (Ley 40h) - Factor dinámico
    const sueldoMensual = contrato.sueldoBase;
    // Factor legal: (Sueldo / 30) * 28 / jornada_semanal * 1.5 (El 1.5 es el 50% de recargo)
    const valorHoraExtra = (sueldoMensual / 30) * 28 / contrato.jornadaSemanalHoras * 1.5;
    const totalHorasExtras = valorHoraExtra * horasExtras;

    // 3. Gratificación Legal Mensual (Art. 50, Tope 4.75 IMM)
    let gratificacion = 0;
    if (contrato.tipoGratificacion === 'art_50_25_con_tope') {
      const topeMensual = (this.p.imm * 4.75) / 12; // Ej 2026: 500.000 * 4.75 / 12 = 197.917
      const gratificacionCalculada = (sueldoBaseProporcional + totalHorasExtras + tratosTerreno + bonosImponibles) * 0.25;
      gratificacion = Math.min(gratificacionCalculada, topeMensual);
    }

    // 4. Total Haberes Imponibles
    const totalImponible = Math.round(sueldoBaseProporcional + totalHorasExtras + tratosTerreno + bonosImponibles + gratificacion);

    // 5. Aplicación de Topes Previsionales (El Imponible real no puede exceder el tope en pesos)
    const topePrevisionalPesos = this.p.topePrevisionalUF * this.p.uf;
    const topeAfcPesos = this.p.topeAfcUF * this.p.uf;
    
    const imponibleAfpSalud = Math.min(totalImponible, topePrevisionalPesos);
    const imponibleAfc = Math.min(totalImponible, topeAfcPesos);

    // 6. Descuentos Legales (AFP, Salud, AFC, Trabajo Pesado)
    const dsctoAfp = Math.round(imponibleAfpSalud * (tasaAfp / 100));
    
    let dsctoSalud = 0;
    if (planIsapreUF && planIsapreUF > 0) {
      const isaprePesos = planIsapreUF * this.p.uf;
      const fonasa7 = imponibleAfpSalud * 0.07;
      dsctoSalud = Math.round(Math.max(isaprePesos, fonasa7)); // Se descuenta el mayor entre plan o 7% legal
    } else {
      dsctoSalud = Math.round(imponibleAfpSalud * 0.07); // Fonasa
    }

    // AFC Cargo Empleado (0.6% solo si es indefinido, Obra Faena / Plazo Fijo es 0% cargo trabajador)
    let dsctoAfc = 0;
    if (contrato.tipoContrato === 'indefinido') {
      dsctoAfc = Math.round(imponibleAfc * 0.006);
    }

    // Trabajo Pesado (Descuento al trabajador)
    let dsctoTrabajoPesado = 0;
    if (contrato.trabajoPesado && contrato.porcentajeTrabajoPesado > 0) {
      dsctoTrabajoPesado = Math.round(imponibleAfpSalud * (contrato.porcentajeTrabajoPesado / 100));
    }

    const totalDescuentosLegales = dsctoAfp + dsctoSalud + dsctoAfc + dsctoTrabajoPesado;

    // 7. Base Tributable e Impuesto Único de Segunda Categoría (SII)
    // Tributable = Imponible - (AFP + Salud + Seguro Cesantía + Trabajo Pesado)
    const baseTributable = totalImponible - totalDescuentosLegales;
    const impuestoUnico = this.calcularImpuestoUnicoSII(baseTributable, this.p.utm);

    // 8. Alcance Líquido Final
    const totalNoImponible = Math.round(bonosNoImponibles); // Movilización, Colación, etc.
    const liquidoAPagar = Math.round((totalImponible + totalNoImponible) - (totalDescuentosLegales + impuestoUnico));

    return {
      haberes: {
        sueldoBaseProporcional,
        totalHorasExtras,
        tratosTerreno,
        gratificacion,
        totalImponible,
        totalNoImponible
      },
      descuentos: {
        dsctoAfp,
        dsctoSalud,
        dsctoAfc,
        dsctoTrabajoPesado,
        totalDescuentosLegales,
        impuestoUnico
      },
      baseTributable,
      liquidoAPagar
    };
  }

  /**
   * Cálculo Impuesto Único 2da Categoría - Tramos SII
   * Los valores límite de los tramos se fijan en UTM mensuales.
   */
  private calcularImpuestoUnicoSII(base: number, utm: number): number {
    const bUtm = base / utm;
    let factor = 0;
    let rebajaUtm = 0;

    // Tramos Vigentes (Referenciales del SII)
    if (bUtm <= 13.5) { factor = 0.00; rebajaUtm = 0; }
    else if (bUtm <= 30) { factor = 0.04; rebajaUtm = 0.54; }
    else if (bUtm <= 50) { factor = 0.08; rebajaUtm = 1.74; }
    else if (bUtm <= 70) { factor = 0.135; rebajaUtm = 4.49; }
    else if (bUtm <= 90) { factor = 0.23; rebajaUtm = 11.14; }
    else if (bUtm <= 120) { factor = 0.304; rebajaUtm = 17.80; }
    else if (bUtm <= 150) { factor = 0.35; rebajaUtm = 23.32; }
    else { factor = 0.40; rebajaUtm = 30.82; }

    if (factor === 0) return 0;
    
    // (Base * Factor) - Cantidad a Rebajar
    const impuestoMonto = (base * factor) - (rebajaUtm * utm);
    return Math.round(Math.max(0, impuestoMonto));
  }
}
