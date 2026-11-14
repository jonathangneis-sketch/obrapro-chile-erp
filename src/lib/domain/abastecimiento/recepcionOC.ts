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

/** Stock con costo ya imputado, por partida a la que se imputó al recibir. */
export type ImputadoPorPartida = Record<string, { cantidad: number; monto: number }>;

export interface ReasignacionCosto {
  /** Partida a la que se imputó al recibir y desde la que se traslada. */
  desdePartidaId: string;
  cantidad: number;
  monto: number;
}

/**
 * Imputación de una salida de bodega con traslado de costo entre partidas.
 *
 * Regla de control de costos: el costo del material queda en la partida donde
 * se CONSUME. Si se recibió contra una OC de la partida X (costo imputado a X
 * en la recepción) y sale hacia la partida Y, ese costo se traslada de X a Y.
 *
 * Orden de consumo del stock ya imputado:
 *  1. lo imputado a la misma partida de destino (no hay nada que trasladar);
 *  2. lo imputado sin partida conocida (fichas anteriores a este registro): no
 *     se sabe dónde quedó, así que no se traslada;
 *  3. lo imputado a otras partidas, en orden de id: se traslada a destino al
 *     costo con que se imputó (monto proporcional, no al PPM).
 * Lo que no estaba imputado se imputa a destino al `costoUnitario` (PPM).
 *
 * Sin partida de destino (ajuste, merma) se consume igual pero no se traslada
 * nada: el costo queda donde se imputó.
 */
export function imputacionSalidaConTraslado(params: {
  cantidad: number;
  partidaDestinoId: string | null | undefined;
  stockImputado: number;
  imputadoPorPartida?: ImputadoPorPartida | null;
  costoUnitario: number;
}): {
  cantidadAImputar: number;
  monto: number;
  reasignaciones: ReasignacionCosto[];
  stockImputadoResultante: number;
  imputadoPorPartidaResultante: ImputadoPorPartida;
} {
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
  const cantidad = num(params.cantidad);
  const costo = num(params.costoUnitario);
  const destino = params.partidaDestinoId || null;

  const buckets: ImputadoPorPartida = {};
  let sumaBuckets = 0;
  for (const [pid, b] of Object.entries(params.imputadoPorPartida ?? {})) {
    const c = num(b?.cantidad);
    if (!pid || c <= 0) continue;
    buckets[pid] = { cantidad: c, monto: num(b?.monto) };
    sumaBuckets += c;
  }
  const imputadoTotal = Math.max(num(params.stockImputado), sumaBuckets);
  let sinPartida = imputadoTotal - sumaBuckets;
  let restante = cantidad;
  const reasignaciones: ReasignacionCosto[] = [];

  const tomarDe = (pid: string, trasladar: boolean) => {
    const b = buckets[pid];
    if (!b || restante <= 0) return;
    const q = Math.min(restante, b.cantidad);
    const m = b.cantidad > 0 ? Math.round((b.monto * q) / b.cantidad) : 0;
    b.cantidad -= q;
    b.monto = Math.max(0, b.monto - m);
    if (b.cantidad <= 1e-9) delete buckets[pid];
    restante -= q;
    if (trasladar && q > 0) reasignaciones.push({ desdePartidaId: pid, cantidad: q, monto: m });
  };

  if (destino) tomarDe(destino, false);
  const deSinPartida = Math.min(restante, sinPartida);
  sinPartida -= deSinPartida;
  restante -= deSinPartida;
  for (const pid of Object.keys(buckets).sort()) {
    if (pid === destino) continue;
    tomarDe(pid, destino !== null);
  }

  const cantidadAImputar = restante;
  const consumidoImputado = cantidad - restante;
  return {
    cantidadAImputar,
    monto: Math.round(cantidadAImputar * costo),
    reasignaciones,
    stockImputadoResultante: imputadoTotal - consumidoImputado,
    imputadoPorPartidaResultante: buckets,
  };
}

/** Suma a la partida lo recibido con costo imputado (para el traslado posterior). */
export function registrarImputadoEnPartida(
  actual: ImputadoPorPartida | null | undefined,
  partidaId: string,
  cantidad: number,
  monto: number,
): ImputadoPorPartida {
  const r: ImputadoPorPartida = { ...(actual ?? {}) };
  const previo = r[partidaId] ?? { cantidad: 0, monto: 0 };
  r[partidaId] = { cantidad: previo.cantidad + cantidad, monto: previo.monto + monto };
  return r;
}
