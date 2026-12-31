/**
 * OBRAPRO CHILE — Resumen previsional de un período a partir de las
 * liquidaciones REALES (no desde el sueldo base de la ficha).
 *
 * La pantalla Previred/Mutual estimaba todo desde `Trabajador.sueldoBase`
 * (30 días, sin horas extra, bonos ni gratificación), mientras que el archivo
 * Previred que descarga el mismo botón se arma desde las liquidaciones
 * emitidas: la pantalla y el archivo mostraban cifras distintas para el mismo
 * período. Esta función usa la misma fuente y el mismo criterio de
 * "declarable" que `PreviredService` (`esLiquidacionDeclarable`) y, como él,
 * prefiere el snapshot `costoEmpleador` guardado al emitir antes que
 * recalcular con tasas de hoy.
 */
import type { LiquidacionSueldo } from "./remuneracionesTypes";
import { esLiquidacionDeclarable } from "./obligacionPrevisional";
import { sisPagadoAparte } from "./costoEmpleador";
import {
  aplicarTopeImponible,
  calcularAporteReformaEmpleador,
  calcularTasaMutualTotal,
  getTasaAFP,
  getTasaCesantiaEmpleador,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  getTasaSIS,
  sisIncluidoEnReforma,
  resolverTopesPrevisionales,
  type TopesPrevisionales,
} from "./previredIndicadores";

export interface FilaPrevisional {
  id: string;
  rut: string;
  nombre: string;
  dias: number;
  rentaImponible: number;
  afp: number;
  salud: number;
  cesantiaTrab: number;
  cesantiaEmp: number;
  mutual: number;
  /**
   * SIS que se paga APARTE (períodos anteriores a ago-2026). Desde ago-2026 es
   * 0 porque el SIS ya está dentro de `reforma` (seguro social del 3,5 %);
   * el monto informativo va en `sisEnReforma`.
   */
  sis: number;
  /** SIS contenido en `reforma` (informativo, no se suma de nuevo). */
  sisEnReforma: number;
  /**
   * Cotización del empleador de la reforma previsional (Ley 21.735): se
   * declara en el mismo archivo (campos 28, 29, 94 y 95) y se paga en Previred.
   */
  reforma: number;
  /** AFP + salud + cesantía del trabajador (lo descontado en la liquidación). */
  totalDescuentos: number;
  liquido: number;
  afpReconocida: boolean;
}

export function filasPrevisionalesDesdeLiquidaciones(
  liquidaciones: readonly LiquidacionSueldo[],
  valorUF: number | null,
  topesVivos?: Partial<TopesPrevisionales> | null,
): FilaPrevisional[] {
  return liquidaciones
    .filter(esLiquidacionDeclarable)
    .map((liq) => {
      const topes = resolverTopesPrevisionales(topesVivos, liq.periodo);
      const tasaAdicional = liq.tasaMutualAdicional ?? TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL;
      const baseAFP = valorUF
        ? aplicarTopeImponible(liq.totalImponible, topes.topeImponibleUF, valorUF)
        : liq.totalImponible;
      const baseAFC = valorUF
        ? aplicarTopeImponible(liq.totalImponible, topes.topeCesantiaUF, valorUF)
        : liq.totalImponible;

      const afp = liq.descuentoAFP?.monto ?? 0;
      const salud = liq.descuentoSalud?.monto ?? 0;
      const cesantiaTrab = liq.descuentoSeguroCesantia ?? 0;

      return {
        id: liq.id,
        rut: liq.trabajadorRut,
        nombre: liq.trabajadorNombre,
        dias: liq.diasTrabajados ?? 30,
        rentaImponible: liq.totalImponible,
        afp,
        salud,
        cesantiaTrab,
        cesantiaEmp:
          liq.costoEmpleador?.afcEmpleador ??
          Math.round(baseAFC * getTasaCesantiaEmpleador(liq.tipoContrato)),
        mutual:
          liq.costoEmpleador?.mutual ??
          Math.round(baseAFP * calcularTasaMutualTotal(tasaAdicional)),
        sis: sisPagadoAparte(
          liq.periodo,
          liq.costoEmpleador?.sis ?? Math.round(baseAFP * getTasaSIS(liq.periodo)),
        ),
        sisEnReforma: sisIncluidoEnReforma(liq.periodo)
          ? (liq.costoEmpleador?.sis ?? Math.round(baseAFP * getTasaSIS(liq.periodo)))
          : 0,
        reforma:
          liq.costoEmpleador?.reformaPrevisional?.total ??
          calcularAporteReformaEmpleador(baseAFP, liq.periodo).total,
        totalDescuentos: afp + salud + cesantiaTrab,
        liquido: liq.alcanceLiquido,
        afpReconocida: Boolean(getTasaAFP(liq.descuentoAFP?.institucion)) || afp > 0,
      };
    });
}

export interface TotalesPrevisionales {
  totalTrabajadores: number;
  totalImponible: number;
  totalAFP: number;
  totalSalud: number;
  totalCesantia: number;
  totalMutual: number;
  /** SIS pagado aparte (solo períodos anteriores a ago-2026; después está en `totalReforma`). */
  totalSIS: number;
  /** SIS contenido en `totalReforma` (informativo). */
  totalSISEnReforma: number;
  /** Cotización del empleador Ley 21.735 (0 antes de su vigencia). */
  totalReforma: number;
  totalAPagar: number;
  trabajadoresAfpNoReconocida: number;
}

export function totalizarFilasPrevisionales(filas: readonly FilaPrevisional[]): TotalesPrevisionales {
  const t: TotalesPrevisionales = {
    totalTrabajadores: filas.length,
    totalImponible: 0,
    totalAFP: 0,
    totalSalud: 0,
    totalCesantia: 0,
    totalMutual: 0,
    totalSIS: 0,
    totalSISEnReforma: 0,
    totalReforma: 0,
    totalAPagar: 0,
    trabajadoresAfpNoReconocida: 0,
  };
  for (const f of filas) {
    t.totalImponible += f.rentaImponible;
    t.totalAFP += f.afp;
    t.totalSalud += f.salud;
    t.totalCesantia += f.cesantiaTrab + f.cesantiaEmp;
    t.totalMutual += f.mutual;
    t.totalSIS += f.sis;
    t.totalSISEnReforma += f.sisEnReforma;
    t.totalReforma += f.reforma;
    if (!f.afpReconocida) t.trabajadoresAfpNoReconocida += 1;
  }
  t.totalAPagar =
    t.totalAFP + t.totalSalud + t.totalCesantia + t.totalMutual + t.totalSIS + t.totalReforma;
  return t;
}

export interface ResumenPrevisionalObra extends TotalesPrevisionales {
  /** `null` = liquidaciones sin obra asignada (se reportan aparte, nunca se ocultan). */
  proyectoId: string | null;
}

/**
 * Agrupa por obra el resumen previsional de UN período, con el mismo criterio
 * (liquidaciones no borrador, snapshot `costoEmpleador` antes que recalcular)
 * que la pantalla Previred/Mutual y que el archivo Previred. La obra sale del
 * snapshot de la liquidación (`proyectoId` al emitir); solo si falta se usa la
 * obra actual del trabajador (`obraActualDeTrabajador`). Antes se usaba SIEMPRE
 * la obra actual: un trabajador trasladado re-asignaba retroactivamente el
 * costo de meses ya cerrados a otra obra.
 */
export function resumenPrevisionalPorObra(
  liquidaciones: readonly LiquidacionSueldo[],
  valorUF: number | null,
  obraActualDeTrabajador?: (trabajadorId: string) => string | undefined,
  topesVivos?: Partial<TopesPrevisionales> | null,
): ResumenPrevisionalObra[] {
  const grupos = new Map<string, { proyectoId: string | null; liqs: LiquidacionSueldo[] }>();
  for (const liq of liquidaciones) {
    if (!esLiquidacionDeclarable(liq)) continue;
    const proyectoId = liq.proyectoId || obraActualDeTrabajador?.(liq.trabajadorId) || null;
    const clave = proyectoId ?? "__sin_obra__";
    const g = grupos.get(clave);
    if (g) g.liqs.push(liq);
    else grupos.set(clave, { proyectoId, liqs: [liq] });
  }
  return Array.from(grupos.values())
    .map((g) => ({
      proyectoId: g.proyectoId,
      ...totalizarFilasPrevisionales(filasPrevisionalesDesdeLiquidaciones(g.liqs, valorUF, topesVivos)),
    }))
    .sort((a, b) => b.totalAPagar - a.totalAPagar);
}
