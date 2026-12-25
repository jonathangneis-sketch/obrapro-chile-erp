/**
 * OBRAPRO CHILE — Costo mensual proyectado de la nómina (cifra agregada).
 *
 * Es lo que necesita el Flujo de Caja: un solo número, no la ficha de cada
 * trabajador. Antes la pantalla leía la ficha completa (sueldo incluido) y las
 * liquidaciones desde el navegador solo para sumar; ahora el servidor suma y
 * entrega únicamente el total.
 *
 * Regla (la misma que tenía la pantalla): por cada trabajador activo se toma su
 * última liquidación (periodo más reciente); si no tiene, su sueldo base; si
 * tampoco, se cuenta como "sin sueldo". Sobre ese imponible se aplica el costo
 * empleador con el tramo conservador de contrato indefinido.
 */
import { calcularCostoEmpleador } from "./costoEmpleador";
import { evaluarCesantiaOnceAnios } from "./antiguedadServicio";
import { periodoActualYYYYMM } from "./previredIndicadores";

export interface TrabajadorParaNomina {
  id: string;
  sueldoBase?: number;
  /**
   * Fecha de ingreso "YYYY-MM-DD" (hora de Chile). Con ella se aplica la regla
   * de cesantía de los 11 años; sin ella se estima con 2,4 % (puede sobrestimar
   * hasta 1,6 puntos del imponible por trabajador con 11 o más años).
   */
  fechaIngresoISO?: string;
}

export interface LiquidacionParaNomina {
  trabajadorId: string;
  periodo?: string;
  totalImponible: number;
  totalNoImponible?: number;
}

export interface NominaProyectada {
  totalMensual: number;
  trabajadoresActivos: number;
  sinSueldo: number;
}

export function proyectarNominaMensual(
  trabajadores: readonly TrabajadorParaNomina[],
  liquidaciones: readonly LiquidacionParaNomina[],
  periodo: string = periodoActualYYYYMM(),
): NominaProyectada {
  const ultimaPorTrabajador = new Map<string, LiquidacionParaNomina>();
  for (const liq of liquidaciones) {
    const previa = ultimaPorTrabajador.get(liq.trabajadorId);
    if (!previa || (liq.periodo ?? "") > (previa.periodo ?? "")) {
      ultimaPorTrabajador.set(liq.trabajadorId, liq);
    }
  }

  let totalMensual = 0;
  let sinSueldo = 0;

  for (const t of trabajadores) {
    const liq = ultimaPorTrabajador.get(t.id);
    let imponible = 0;
    let noImponible = 0;
    if (liq) {
      imponible = liq.totalImponible;
      noImponible = liq.totalNoImponible ?? 0;
    } else if (t.sueldoBase) {
      imponible = t.sueldoBase;
    } else {
      sinSueldo++;
    }
    if (imponible > 0 || noImponible > 0) {
      totalMensual += calcularCostoEmpleador({
        totalImponible: imponible,
        totalNoImponible: noImponible,
        tipoContrato: "indefinido",
        periodo,
        cumpleOnceAniosCesantia:
          evaluarCesantiaOnceAnios(t.fechaIngresoISO, periodo).estado === "aplica",
      }).costoTotalEmpleador;
    }
  }

  return { totalMensual, trabajadoresActivos: trabajadores.length, sinSueldo };
}
