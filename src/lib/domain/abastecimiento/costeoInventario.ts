/**
 * Costeo de inventario — promedio ponderado móvil (PPM).
 *
 * ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
 * Hasta ahora la bodega guardaba `precioUnitarioRef`: el precio de la ÚLTIMA
 * compra. Ese número sirve para estimar una reposición, pero no es el costo
 * del material que hay en bodega, y usarlo como si lo fuera produce un error
 * que crece justo cuando más importa.
 *
 * Ejemplo real de obra: se compran 1.000 sacos de cemento a $4.000. Meses
 * después se compran 10 sacos más a $6.000 (compra de urgencia, precio malo).
 * Con `precioUnitarioRef`, los 1.010 sacos pasan a valorizarse a $6.000 c/u:
 * el inventario se infla en casi $2 millones de un día para otro, sin que
 * haya entrado un peso de valor. Y cada vale de consumo posterior imputa a la
 * partida un costo 50% mayor que el realmente pagado, así que el control
 * presupuestario de esa partida queda mintiendo.
 *
 * El promedio ponderado móvil resuelve esto: cada entrada recalcula el costo
 * promedio del stock existente ponderando por cantidad. En el ejemplo, el
 * promedio queda en $4.020 — que es lo que efectivamente costó el saco
 * promedio que hay en bodega.
 *
 * ── Por qué PPM y no FIFO ───────────────────────────────────────────────────
 * FIFO es la opción correcta cuando la antigüedad del ítem importa (perecibles,
 * lotes con vencimiento, trazabilidad por serie). Para materiales de
 * construcción a granel —cemento, áridos, fierro— las unidades son
 * intercambiables y nadie despacha "el saco que llegó primero": se despacha el
 * que está más a mano. PPM refleja esa realidad y, además, no exige mantener
 * capas de lotes con su costo individual, que es una complejidad que la obra
 * no puede sostener operativamente.
 *
 * Si en el futuro se necesita FIFO para una familia específica (ej. materiales
 * con vencimiento), es un método distinto que convive: por eso el costo vive
 * en el ítem y no está cableado en el repositorio.
 *
 * ── Lo que este módulo NO hace ──────────────────────────────────────────────
 * No escribe en Firestore. Devuelve el nuevo costo promedio para que el
 * repositorio lo persista dentro del mismo `writeBatch` que ya mueve el stock
 * — si el costo se escribiera en una operación aparte, un fallo entre ambas
 * dejaría stock y costo desincronizados, que es exactamente el tipo de
 * corrupción silenciosa que este módulo existe para evitar.
 */

/** Entrada de material a bodega, para efectos de costeo. */
export interface EntradaCosteo {
  /** Stock antes de esta entrada. */
  stockActual: number;
  /** Costo promedio ponderado antes de esta entrada. */
  costoPromedioActual: number;
  /** Cantidad que ingresa. */
  cantidadEntrante: number;
  /** Costo unitario de lo que ingresa (precio de la OC). */
  costoUnitarioEntrante: number;
  /**
   * Costos de traslado/descarga a distribuir sobre esta entrada ("landed
   * cost"). El flete de una carga de áridos es parte del costo del material:
   * dejarlo fuera subvalúa el inventario y el costo de la partida.
   */
  costosAdicionales?: number;
}

export interface ResultadoCosteo {
  /** Nuevo costo promedio ponderado, en pesos con 2 decimales. */
  costoPromedio: number;
  /** Stock después de la entrada. */
  stockResultante: number;
  /** Valor total del inventario de este ítem después de la entrada. */
  valorTotal: number;
  /** Variación del costo promedio respecto del anterior, en porcentaje. */
  variacionPorcentual: number;
}

/** Redondeo a 2 decimales: el costo unitario sí admite centavos aunque el CLP no. */
function redondear2(n: number): number {
  return Math.round(n * 100) / 100;
}

function esNumero(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/**
 * Recalcula el costo promedio ponderado tras una entrada de material.
 *
 * Fórmula: (valor del stock existente + valor de lo que entra) / cantidad total.
 *
 * Casos de borde tratados a propósito:
 * - Stock previo 0 o negativo → el costo pasa a ser simplemente el de la
 *   entrada. Un stock negativo (que puede existir por un ajuste mal hecho) no
 *   debe arrastrar su "valor negativo" al promedio nuevo.
 * - Costo previo 0 con stock > 0 → material que entró sin precio conocido
 *   (donación, sobrante de otra obra, migración). Se pondera igual: su valor
 *   es cero y eso baja el promedio, que es lo correcto contablemente.
 * - Entrada de cantidad 0 o negativa → no cambia nada: no es una entrada.
 * - Entradas no numéricas → se ignoran en vez de propagar NaN. Un NaN en el
 *   costo promedio contamina el valor del inventario completo y el costo de
 *   todas las partidas que consuman ese material.
 */
export function recalcularCostoPromedio(entrada: EntradaCosteo): ResultadoCosteo {
  const stockPrevio = esNumero(entrada.stockActual) ? entrada.stockActual : 0;
  const costoPrevio = esNumero(entrada.costoPromedioActual)
    ? Math.max(0, entrada.costoPromedioActual)
    : 0;
  const cantidad = esNumero(entrada.cantidadEntrante) ? entrada.cantidadEntrante : 0;
  const costoUnitario = esNumero(entrada.costoUnitarioEntrante)
    ? Math.max(0, entrada.costoUnitarioEntrante)
    : 0;
  const adicionales = esNumero(entrada.costosAdicionales)
    ? Math.max(0, entrada.costosAdicionales)
    : 0;

  // No es una entrada: el estado no cambia.
  if (cantidad <= 0) {
    const stock = Math.max(0, stockPrevio);
    return {
      costoPromedio: redondear2(costoPrevio),
      stockResultante: stock,
      valorTotal: redondear2(stock * costoPrevio),
      variacionPorcentual: 0,
    };
  }

  const valorEntrante = cantidad * costoUnitario + adicionales;

  // Sin stock previo utilizable, el promedio ES el costo de esta entrada.
  if (stockPrevio <= 0) {
    const costoPromedio = redondear2(valorEntrante / cantidad);
    return {
      costoPromedio,
      stockResultante: cantidad,
      valorTotal: redondear2(cantidad * costoPromedio),
      variacionPorcentual: costoPrevio > 0 ? porcentaje(costoPrevio, costoPromedio) : 0,
    };
  }

  const valorPrevio = stockPrevio * costoPrevio;
  const stockResultante = stockPrevio + cantidad;
  const costoPromedio = redondear2((valorPrevio + valorEntrante) / stockResultante);

  return {
    costoPromedio,
    stockResultante,
    valorTotal: redondear2(stockResultante * costoPromedio),
    variacionPorcentual: porcentaje(costoPrevio, costoPromedio),
  };
}

function porcentaje(anterior: number, nuevo: number): number {
  if (anterior <= 0) return 0;
  return Math.round(((nuevo - anterior) / anterior) * 1000) / 10;
}

/**
 * Costo de una salida de material.
 *
 * En PPM la salida NO cambia el costo promedio (solo baja la cantidad): el
 * costo imputado a la partida es la cantidad por el promedio vigente. Que la
 * salida no altere el promedio es precisamente lo que hace estable la
 * imputación de costo a las partidas del presupuesto.
 */
export function costoDeSalida(cantidad: number, costoPromedio: number): number {
  const c = esNumero(cantidad) ? Math.max(0, cantidad) : 0;
  const p = esNumero(costoPromedio) ? Math.max(0, costoPromedio) : 0;
  return Math.round(c * p);
}

/** Ítem de bodega, en lo que respecta a valorización. */
export interface ItemValorizable {
  id: string;
  nombre: string;
  categoria?: string;
  unidad: string;
  stockActual: number;
  stockCritico?: number;
  /** Costo promedio ponderado. Si falta, cae al precio de referencia. */
  costoPromedio?: number;
  /** Precio de la última compra (modelo anterior). Fallback de compatibilidad. */
  precioUnitarioRef?: number;
}

export interface LineaValorizada {
  id: string;
  nombre: string;
  categoria: string;
  unidad: string;
  stockActual: number;
  costoUnitario: number;
  valorTotal: number;
  /** true si se usó `precioUnitarioRef` porque el ítem aún no tiene PPM. */
  costoEstimado: boolean;
  bajoMinimo: boolean;
}

export interface InventarioValorizado {
  lineas: LineaValorizada[];
  valorTotal: number;
  /** Cuántos ítems tienen stock > 0. */
  itemsConStock: number;
  itemsBajoMinimo: number;
  /**
   * Ítems cuyo costo salió del precio de referencia y no de un PPM real.
   * La UI debe mostrarlo: un inventario valorizado que no distingue entre
   * costo real y estimado es un número que nadie puede firmar.
   */
  itemsConCostoEstimado: number;
  valorPorCategoria: { categoria: string; valor: number }[];
}

/**
 * Valoriza el inventario completo de una bodega.
 *
 * El total se suma sobre los valores YA redondeados de cada línea, no sobre
 * los valores crudos: así el total que muestra la UI coincide exactamente con
 * la suma de las líneas que el usuario ve. Un total que no cuadra con sus
 * líneas por diferencias de redondeo destruye la confianza en todo el informe.
 */
export function valorizarInventario(items: ItemValorizable[]): InventarioValorizado {
  const lineas: LineaValorizada[] = items.map((it) => {
    const stock = esNumero(it.stockActual) ? Math.max(0, it.stockActual) : 0;
    const ppm = esNumero(it.costoPromedio) && it.costoPromedio > 0 ? it.costoPromedio : null;
    const ref = esNumero(it.precioUnitarioRef) ? Math.max(0, it.precioUnitarioRef) : 0;
    const costoUnitario = ppm ?? ref;
    const critico = esNumero(it.stockCritico) ? it.stockCritico : 0;

    return {
      id: it.id,
      nombre: it.nombre,
      categoria: it.categoria?.trim() || "Sin categoría",
      unidad: it.unidad,
      stockActual: stock,
      costoUnitario: redondear2(costoUnitario),
      valorTotal: Math.round(stock * costoUnitario),
      costoEstimado: ppm === null && ref > 0,
      bajoMinimo: stock <= critico,
    };
  });

  const porCategoria = new Map<string, number>();
  for (const l of lineas) {
    porCategoria.set(l.categoria, (porCategoria.get(l.categoria) ?? 0) + l.valorTotal);
  }

  return {
    lineas,
    valorTotal: lineas.reduce((acc, l) => acc + l.valorTotal, 0),
    itemsConStock: lineas.filter((l) => l.stockActual > 0).length,
    itemsBajoMinimo: lineas.filter((l) => l.bajoMinimo).length,
    itemsConCostoEstimado: lineas.filter((l) => l.costoEstimado).length,
    valorPorCategoria: Array.from(porCategoria.entries())
      .map(([categoria, valor]) => ({ categoria, valor }))
      .sort((a, b) => b.valor - a.valor),
  };
}
