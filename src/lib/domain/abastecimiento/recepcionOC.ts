/**
 * Lógica pura de la recepción de una Orden de Compra.
 *
 * Vive fuera de `bodegaActions` (Server Action con Admin SDK, imposible de
 * ejercitar sin emulador) para poder probar con tests las reglas que ya
 * fallaron en producción: recibir más de lo pendiente, recibir dos veces la
 * misma línea en un mismo lote, redondeo del neto, cierre de la OC.
 */

export interface ItemOCRecepcionable {
  id: string;
  descripcion: string;
  unidad?: string;
  recursoId?: string;
  recursoCodigo?: string;
  cantidad: number;
  precioUnitario?: number;
  descuento?: number;
  cantidadRecibidaAcumulada?: number;
  partidaId?: string;
}

export interface LineaRecepcionEntrada {
  itemOCId: string;
  cantidadRecibida: number;
}

export interface LineaRecepcionPlan {
  itemOCId: string;
  cantidad: number;
  /** Costo unitario NETO tras descuento (para PPM). 0 si la OC no trae precio. */
  costoUnitarioNeto: number;
  /** Monto neto recibido, redondeado a pesos. */
  montoNeto: number;
}

export interface PlanRecepcion {
  lineas: LineaRecepcionPlan[];
  itemsActualizados: ItemOCRecepcionable[];
  /** true si, tras esta recepción, no queda nada pendiente en la OC. */
  completa: boolean;
  /** Suma de los montos netos de esta recepción. */
  montoNetoTotal: number;
}

export const ESTADOS_RECEPCIONABLES = [
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
] as const;

/** Tolerancia para comparar cantidades decimales (m3, kg) sin falsos excesos. */
const EPS = 1e-9;

/** Costo unitario neto de una línea de OC, con el descuento aplicado. */
export function costoUnitarioNeto(item: Pick<ItemOCRecepcionable, "precioUnitario" | "descuento">): number {
  const precio = Number(item.precioUnitario);
  if (!Number.isFinite(precio) || precio <= 0) return 0;
  const desc = Math.min(100, Math.max(0, Number(item.descuento) || 0));
  return precio * (1 - desc / 100);
}

/**
 * Valida y arma el plan de una recepción contra la OC. Lanza `Error` con un
 * mensaje apto para mostrar al usuario si algo no calza. Si el mismo ítem de
 * la OC aparece varias veces en el lote, las cantidades se suman ANTES de
 * validar contra lo pendiente (validar línea por línea permitía pasarse).
 */
export function planificarRecepcion(
  itemsOC: ItemOCRecepcionable[],
  entrada: LineaRecepcionEntrada[],
  ocNumero = "",
): PlanRecepcion {
  const porId = new Map(itemsOC.map((i) => [i.id, i]));
  const sumado = new Map<string, number>();

  for (const l of entrada) {
    const cant = Number(l.cantidadRecibida);
    if (!Number.isFinite(cant)) {
      throw new Error("Cantidad recibida inválida.");
    }
    if (cant < 0) throw new Error("La cantidad recibida no puede ser negativa.");
    if (cant === 0) continue;
    if (!porId.has(l.itemOCId)) {
      throw new Error(
        ocNumero
          ? `Un ítem del lote no pertenece a la OC ${ocNumero}.`
          : "Un ítem del lote no pertenece a la OC.",
      );
    }
    sumado.set(l.itemOCId, (sumado.get(l.itemOCId) ?? 0) + cant);
  }

  if (sumado.size === 0) {
    throw new Error("Indica al menos una cantidad recibida mayor a 0.");
  }

  const lineas: LineaRecepcionPlan[] = [];
  for (const [itemOCId, cantidad] of sumado) {
    const enOC = porId.get(itemOCId)!;
    const yaRecibido = enOC.cantidadRecibidaAcumulada ?? 0;
    const pendiente = enOC.cantidad - yaRecibido;
    if (cantidad > pendiente + EPS) {
      throw new Error(
        `"${enOC.descripcion}": se intenta recibir ${cantidad} pero solo quedan ` +
          `${Math.max(0, pendiente)} pendientes de ${enOC.cantidad} (ya recibidas: ${yaRecibido}).`,
      );
    }
    const unit = costoUnitarioNeto(enOC);
    lineas.push({
      itemOCId,
      cantidad,
      costoUnitarioNeto: unit,
      montoNeto: Math.round(cantidad * unit),
    });
  }

  const itemsActualizados = itemsOC.map((i) => {
    const cant = sumado.get(i.id);
    if (!cant) return i;
    return { ...i, cantidadRecibidaAcumulada: (i.cantidadRecibidaAcumulada ?? 0) + cant };
  });

  const completa = itemsActualizados.every(
    (i) => (i.cantidadRecibidaAcumulada ?? 0) >= i.cantidad - EPS,
  );

  return {
    lineas,
    itemsActualizados,
    completa,
    montoNetoTotal: lineas.reduce((s, l) => s + l.montoNeto, 0),
  };
}

/**
 * Cantidad pendiente de recibir por ítem (para la UI y para validar).
 * Nunca negativa.
 */
export function pendienteDeItem(
  item: Pick<ItemOCRecepcionable, "cantidad" | "cantidadRecibidaAcumulada">,
): number {
  return Math.max(0, item.cantidad - (item.cantidadRecibidaAcumulada ?? 0));
}

/**
 * Imputación de costo al sacar material de bodega hacia una partida.
 *
 * El costo de lo recibido contra una OC con partida YA se imputó a esa partida
 * al recibir (INCURRIDO en el Cost Ledger). Si la salida hacia la partida
 * volviera a imputar el costo completo, el mismo material se contaría dos
 * veces. `stockImputado` es la cantidad de stock cuyo costo ya fue imputado en
 * la recepción: una salida consume primero ese saldo (sin costo nuevo) y solo
 * imputa el resto (material recibido sin partida, ajustes de entrada, fichas
 * anteriores al campo).
 */
export function imputacionSalida(params: {
  cantidad: number;
  stockImputado: number;
  costoUnitario: number;
}): {
  cantidadAImputar: number;
  monto: number;
  stockImputadoResultante: number;
} {
  const cantidad = Number.isFinite(params.cantidad) ? Math.max(0, params.cantidad) : 0;
  const imputado = Number.isFinite(params.stockImputado) ? Math.max(0, params.stockImputado) : 0;
  const costo = Number.isFinite(params.costoUnitario) ? Math.max(0, params.costoUnitario) : 0;
  const yaImputada = Math.min(cantidad, imputado);
  const cantidadAImputar = cantidad - yaImputada;
  return {
    cantidadAImputar,
    monto: Math.round(cantidadAImputar * costo),
    stockImputadoResultante: imputado - yaImputada,
  };
}
