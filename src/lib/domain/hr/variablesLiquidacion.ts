/**
 * Puente entre la remuneración variable (tratos) y la liquidación.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * `tratoProduccion.ts` calcula lo ganado por un trato, pero ese monto no
 * llegaba a la liquidación del trabajador. Este módulo arma las líneas de
 * haber imponible que la liquidación debe llevar —los tratos validados del
 * período y la semana corrida (Art. 45 CT) sobre ellos— usando las piezas de
 * dominio ya existentes. Es PURO: no lee Firestore ni la fecha.
 *
 * ── Cómo se evita contar dos veces ──────────────────────────────────────────
 * 1. Solo entran registros de producción VALIDADOS, del período indicado y que
 *    no estén ya liquidados (`liquidacionId` vacío). Un mismo registro no
 *    puede pagarse en dos períodos.
 * 2. Los registros se agrupan por `id`: si llegan repetidos (reintento, lectura
 *    doble) se cuentan una vez.
 * 3. La semana corrida se calcula sobre los conceptos de ESTE conjunto y se
 *    agrega como una sola línea (`origen: "semana_corrida"`); cualquier línea
 *    previa con ese origen en `itemsBase` se descarta antes, de modo que
 *    recalcular no la duplica.
 * 4. El sueldo base mensual NO se toca: en `mensual_con_variable` la semana
 *    corrida va solo sobre lo variable.
 */
import type { ItemLiquidacion } from "./itemsLiquidacion";
import {
  calcularSemanaCorrida,
  clasificarConceptoSemanaCorrida,
  type ConceptoVariable,
  type InputSemanaCorrida,
  type ResultadoSemanaCorrida,
} from "./semanaCorrida";

/** Producción de un trabajador en un período, ya medida en terreno. */
export interface RegistroProduccionTrabajador {
  id: string;
  trabajadorId: string;
  /** "YYYY-MM" al que pertenece la producción. */
  periodo: string;
  /** Texto de la línea, p. ej. «Trato — 03.02 Hormigón». */
  concepto: string;
  /** Monto ganado EN ESTE REGISTRO (no acumulado del trato), en pesos. */
  montoGanado: number;
  /** El jefe de obra / ITO validó la cantidad ejecutada. */
  validado: boolean;
  /** Si ya se pagó en una liquidación. */
  liquidacionId?: string;
}

export interface InputVariablesLiquidacion {
  trabajadorId: string;
  periodo: string;
  regimen: InputSemanaCorrida["regimen"];
  diasLaborablesSemana: InputSemanaCorrida["diasLaborablesSemana"];
  festivos: InputSemanaCorrida["festivos"];
  calendarioConfirmado: boolean;
  desde?: string;
  hasta?: string;
  diasNoTrabajados?: number;
  remuneracionDiariaDevengada?: number;
  registros: readonly RegistroProduccionTrabajador[];
  /** Haberes imponibles ya cargados a mano (bonos, etc.). */
  itemsBase?: readonly ItemLiquidacion[];
}

export interface ResultadoVariablesLiquidacion {
  /** Líneas de haber imponible para pasar a `calcularLiquidacionCompleta`. */
  items: ItemLiquidacion[];
  semanaCorrida: ResultadoSemanaCorrida;
  /** Registros que entraron (ids), para marcarlos como liquidados al emitir. */
  registrosIncluidos: string[];
  /** Registros que se dejaron fuera y por qué. */
  registrosOmitidos: { id: string; motivo: string }[];
}

export const ID_ITEM_SEMANA_CORRIDA = "semana-corrida";

export function prepararVariablesLiquidacion(
  input: InputVariablesLiquidacion,
): ResultadoVariablesLiquidacion {
  const vistos = new Set<string>();
  const incluidos: RegistroProduccionTrabajador[] = [];
  const omitidos: { id: string; motivo: string }[] = [];

  for (const r of input.registros) {
    if (vistos.has(r.id)) continue; // repetido: se cuenta una vez
    vistos.add(r.id);
    if (r.trabajadorId !== input.trabajadorId) {
      omitidos.push({ id: r.id, motivo: "es de otro trabajador" });
    } else if (r.periodo !== input.periodo) {
      omitidos.push({ id: r.id, motivo: "es de otro período" });
    } else if (!r.validado) {
      omitidos.push({ id: r.id, motivo: "producción sin validar" });
    } else if (r.liquidacionId) {
      omitidos.push({ id: r.id, motivo: "ya liquidada" });
    } else if (!(r.montoGanado > 0)) {
      omitidos.push({ id: r.id, motivo: "sin monto ganado" });
    } else {
      incluidos.push(r);
    }
  }

  const itemsTrato: ItemLiquidacion[] = incluidos.map((r) => ({
    id: `trato-${r.id}`,
    concepto: r.concepto,
    tipo: "haber_imponible",
    monto: Math.round(r.montoGanado),
    afectoSemanaCorrida: true,
    origen: "trato",
  }));

  // Se descartan líneas previas generadas por este mismo puente.
  const itemsManuales = (input.itemsBase ?? []).filter(
    (i) => i.origen !== "semana_corrida" && i.origen !== "trato",
  );

  const conceptos: ConceptoVariable[] = [
    ...itemsTrato,
    ...itemsManuales.filter((i) => i.tipo === "haber_imponible"),
  ].map((i) => ({
    id: i.id,
    concepto: i.concepto,
    monto: i.monto,
    afecto: i.afectoSemanaCorrida ?? clasificarConceptoSemanaCorrida(i.concepto),
  }));

  const semanaCorrida = calcularSemanaCorrida({
    periodo: input.periodo,
    regimen: input.regimen,
    diasLaborablesSemana: input.diasLaborablesSemana,
    festivos: input.festivos,
    calendarioConfirmado: input.calendarioConfirmado,
    desde: input.desde,
    hasta: input.hasta,
    diasNoTrabajados: input.diasNoTrabajados,
    remuneracionDiariaDevengada: input.remuneracionDiariaDevengada,
    conceptos,
  });

  const items: ItemLiquidacion[] = [...itemsManuales, ...itemsTrato];
  if (semanaCorrida.monto > 0) {
    items.push({
      id: ID_ITEM_SEMANA_CORRIDA,
      concepto: "Semana corrida (Art. 45 CT)",
      tipo: "haber_imponible",
      monto: semanaCorrida.monto,
      // La semana corrida no se calcula sobre sí misma.
      afectoSemanaCorrida: false,
      origen: "semana_corrida",
    });
  }

  return {
    items,
    semanaCorrida,
    registrosIncluidos: incluidos.map((r) => r.id),
    registrosOmitidos: omitidos,
  };
}
