/**
 * OBRAPRO CHILE — Ítems configurables de haberes y descuentos
 *
 * Antes de este módulo, una liquidación solo podía tener los haberes fijos
 * que el tipo `LiquidacionSueldo` declaraba por nombre (asignación de
 * movilización, asignación de colación, viáticos) y un único número
 * "otrosDescuentos" sin ningún detalle. Registrar un "Bono término de obra"
 * o una "Asignación terreno peligroso" significaba, en la práctica, sumarlo
 * a mano dentro de uno de esos campos existentes — perdiendo el detalle y,
 * peor, mezclando su naturaleza tributaria (imponible o no) con la del campo
 * que lo alojaba.
 *
 * `ItemLiquidacion` reemplaza eso: cualquier concepto adicional se registra
 * como su propia línea, con su tipo tributario explícito, sin tocar código
 * cada vez que RRHH necesita un concepto nuevo.
 *
 * ── Retrocompatibilidad ──────────────────────────────────────────────────
 * Las liquidaciones ya guardadas en Firestore antes de este cambio NUNCA
 * tuvieron `itemsHaberesNoImponibles` / `itemsDescuentosAdicionales` — solo
 * los campos fijos antiguos. `adaptarLegacyAItems*` reconstruye los items
 * equivalentes a partir de esos campos fijos, y `resolverItems*` es el punto
 * único de lectura que UI y PDF deben usar: si el documento ya trae items
 * propios (esquema nuevo) los devuelve tal cual, y si no, los reconstruye
 * del esquema antiguo. Así una liquidación de antes de este cambio se sigue
 * leyendo y mostrando igual, sin necesitar una migración de datos en batch.
 */

export type TipoItemLiquidacion = "haber_imponible" | "haber_no_imponible" | "descuento";

export interface ItemLiquidacion {
  /** Identificador estable dentro de la liquidación (para editar/eliminar en la UI). */
  id: string;
  concepto: string;
  tipo: TipoItemLiquidacion;
  /** Monto en CLP, siempre positivo — el signo/efecto lo determina `tipo`, no el monto. */
  monto: number;
  /**
   * Solo haberes imponibles: ¿entra a la base de la semana corrida (Art. 45 CT)?
   * Ausente = sin clasificar (se sugiere por el nombre del concepto).
   */
  afectoSemanaCorrida?: boolean | "verificar";
  /** Quién generó la línea: permite no duplicarla al recalcular. */
  origen?: "trato" | "semana_corrida";
}

/** Suma los montos de los items de un tipo específico. Ignora montos negativos (dato corrupto, no se resta). */
export function sumarItemsPorTipo(items: ItemLiquidacion[], tipo: TipoItemLiquidacion): number {
  return Math.round(
    items.filter((i) => i.tipo === tipo).reduce((acc, i) => acc + Math.max(0, i.monto || 0), 0),
  );
}

export function sumarHaberesImponibles(items: ItemLiquidacion[]): number {
  return sumarItemsPorTipo(items, "haber_imponible");
}

export function sumarHaberesNoImponibles(items: ItemLiquidacion[]): number {
  return sumarItemsPorTipo(items, "haber_no_imponible");
}

export function sumarDescuentosAdicionales(items: ItemLiquidacion[]): number {
  return sumarItemsPorTipo(items, "descuento");
}

/** Subconjunto de campos de una liquidación "legacy" (esquema con campos fijos) necesario para migrarla a items. */
export interface LiquidacionLegacyItemsInput {
  asignacionMovilizacion?: number;
  asignacionColacion?: number;
  viaticos?: number;
  otrosDescuentos?: number;
}

/**
 * Reconstruye los items de haberes NO imponibles a partir de los campos
 * fijos de una liquidación con el esquema anterior. Solo debe usarse cuando
 * la liquidación no trae `itemsHaberesNoImponibles` propios — ver
 * `resolverItemsNoImponibles`.
 */
export function adaptarLegacyAItemsNoImponibles(
  liq: LiquidacionLegacyItemsInput,
): ItemLiquidacion[] {
  const items: ItemLiquidacion[] = [];
  if ((liq.asignacionMovilizacion ?? 0) > 0) {
    items.push({
      id: "legacy-movilizacion",
      concepto: "Asignación de Movilización",
      tipo: "haber_no_imponible",
      monto: liq.asignacionMovilizacion!,
    });
  }
  if ((liq.asignacionColacion ?? 0) > 0) {
    items.push({
      id: "legacy-colacion",
      concepto: "Asignación de Colación",
      tipo: "haber_no_imponible",
      monto: liq.asignacionColacion!,
    });
  }
  if ((liq.viaticos ?? 0) > 0) {
    items.push({
      id: "legacy-viaticos",
      concepto: "Viáticos",
      tipo: "haber_no_imponible",
      monto: liq.viaticos!,
    });
  }
  return items;
}

/**
 * Reconstruye el item de descuentos adicionales a partir del campo
 * `otrosDescuentos` de una liquidación con el esquema anterior.
 */
export function adaptarLegacyAItemsDescuentos(
  liq: LiquidacionLegacyItemsInput,
): ItemLiquidacion[] {
  if ((liq.otrosDescuentos ?? 0) > 0) {
    return [
      {
        id: "legacy-otros-descuentos",
        concepto: "Otros descuentos",
        tipo: "descuento",
        monto: liq.otrosDescuentos!,
      },
    ];
  }
  return [];
}

/**
 * Resuelve los items de haberes NO imponibles a mostrar/usar para una
 * liquidación cualquiera: los propios del esquema nuevo si existen, o los
 * reconstruidos del esquema antiguo si no. Punto único de lectura para UI y
 * PDF — nunca leer `itemsHaberesNoImponibles` directo sin pasar por acá.
 */
export function resolverItemsNoImponibles(
  liq: LiquidacionLegacyItemsInput & { itemsHaberesNoImponibles?: ItemLiquidacion[] },
): ItemLiquidacion[] {
  if (liq.itemsHaberesNoImponibles && liq.itemsHaberesNoImponibles.length > 0) {
    return liq.itemsHaberesNoImponibles;
  }
  return adaptarLegacyAItemsNoImponibles(liq);
}

/** Igual que `resolverItemsNoImponibles`, para los items de descuentos adicionales. */
export function resolverItemsDescuentos(
  liq: LiquidacionLegacyItemsInput & { itemsDescuentosAdicionales?: ItemLiquidacion[] },
): ItemLiquidacion[] {
  if (liq.itemsDescuentosAdicionales && liq.itemsDescuentosAdicionales.length > 0) {
    return liq.itemsDescuentosAdicionales;
  }
  return adaptarLegacyAItemsDescuentos(liq);
}
