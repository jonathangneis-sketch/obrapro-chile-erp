/**
 * Trabajo a trato (destajo) — cálculo de producción y monto ganado.
 *
 * ── Por qué existe (2026-08-15) ─────────────────────────────────────────────
 * El "trabajo a trato" es el diferenciador declarado de ObraPro frente a Buk y
 * Talana: en construcción una parte relevante de la remuneración no es por
 * tiempo sino por obra ejecutada (Art. 42 letra a) y Art. 44 CT — remuneración
 * "por pieza, medida u obra"). Hasta esta fecha el módulo `rrhh/tratos` NO
 * calculaba nada: el usuario digitaba a mano un porcentaje de "avance físico"
 * y el sistema nunca derivaba cuánto se había ganado. Un porcentaje digitado no
 * es un cálculo — es una opinión, y no sirve ni para pagar ni para imputar
 * costo a la obra.
 *
 * Esta es la pieza que faltaba: una función PURA que responde "cuánto ganó este
 * trato dado lo que efectivamente se ejecutó". Sin I/O, testeable, y con la
 * regla de tope documentada.
 *
 * ── Por qué el monto ganado se topa en lo pactado ───────────────────────────
 * El trato se pacta sobre una partida del presupuesto (precio unitario ×
 * cantidad). Si en terreno se ejecuta MÁS que lo pactado, ese excedente no se
 * paga automáticamente: en obra un aumento de cantidad requiere un anexo /
 * aumento de obra aprobado, porque de lo contrario se pagaría trabajo sin
 * respaldo contractual y sin financiamiento en el presupuesto. Por eso el
 * excedente se devuelve por separado (`cantidadExcedente`) en vez de sumarse
 * al monto: es un dato que hay que VER, no un pago que ocurra solo.
 *
 * ── Lo que esta función NO hace ─────────────────────────────────────────────
 * No imputa costo a `presupuesto_partidas` ni alimenta la liquidación de
 * sueldo. Esos puentes no existen todavía (ver nota en `rrhh/tratos/page.tsx`),
 * y crearlos a medias produciría doble conteo con la imputación que ya hace la
 * asistencia diaria (`costoManoObra.ts` → `calcularDeltaImputacion`).
 */

/** Entrada del cálculo de producción de un trato. */
export interface InputProduccionTrato {
  /** Precio unitario pactado, en pesos por unidad de la partida. */
  precioUnitarioPactado: number;
  /** Cantidad pactada en el trato (en la unidad de la partida). */
  cantidadPactada: number;
  /** Cantidad efectivamente ejecutada y validada en terreno. */
  cantidadEjecutada: number;
}

/** Resultado del cálculo. Todos los montos en pesos enteros (CLP no usa decimales). */
export interface ProduccionTrato {
  /** Monto total del trato si se ejecuta el 100% de lo pactado. */
  montoPactado: number;
  /** Cantidad que efectivamente se paga (ejecutada, topada en la pactada). */
  cantidadPagable: number;
  /** Cantidad ejecutada por sobre lo pactado. Requiere anexo para pagarse. */
  cantidadExcedente: number;
  /** Monto ganado = precio unitario × cantidad pagable. */
  montoGanado: number;
  /** Saldo del trato aún no ganado. Nunca negativo. */
  saldoPorGanar: number;
  /** Avance físico derivado, 0–100. */
  avanceFisico: number;
}

const CERO: ProduccionTrato = {
  montoPactado: 0,
  cantidadPagable: 0,
  cantidadExcedente: 0,
  montoGanado: 0,
  saldoPorGanar: 0,
  avanceFisico: 0,
};

/**
 * ¿Se puede calcular el monto ganado de este trato?
 *
 * Los tratos creados antes de la vinculación a partida (ago-2026) no tienen
 * precio unitario ni cantidad pactada. Para ellos el sistema NO debe inventar
 * un monto: la UI muestra "—" en vez de un número falso.
 */
export function tratoEsCalculable(input: Partial<InputProduccionTrato>): boolean {
  return (
    typeof input.precioUnitarioPactado === "number" &&
    input.precioUnitarioPactado > 0 &&
    typeof input.cantidadPactada === "number" &&
    input.cantidadPactada > 0
  );
}

/**
 * Producción de un trato: cuánto se ejecutó y cuánto se ganó con ello.
 *
 * Entradas no válidas (precio o cantidad pactada ≤ 0, o no numéricas) devuelven
 * todo en cero en vez de NaN: un NaN propagado a un KPI de nómina es peor que
 * un cero visible, porque rompe silenciosamente los totales de la organización.
 */
export function calcularProduccionTrato(
  input: InputProduccionTrato,
): ProduccionTrato {
  const precio = Number(input.precioUnitarioPactado);
  const pactada = Number(input.cantidadPactada);
  const ejecutadaCruda = Number(input.cantidadEjecutada);

  if (!Number.isFinite(precio) || precio <= 0) return CERO;
  if (!Number.isFinite(pactada) || pactada <= 0) return CERO;

  // Una cantidad ejecutada negativa no existe en obra: se trata como 0.
  const ejecutada = Number.isFinite(ejecutadaCruda)
    ? Math.max(0, ejecutadaCruda)
    : 0;

  const cantidadPagable = Math.min(ejecutada, pactada);
  const cantidadExcedente = Math.max(0, ejecutada - pactada);

  const montoPactado = Math.round(precio * pactada);
  const montoGanado = Math.round(precio * cantidadPagable);

  return {
    montoPactado,
    cantidadPagable,
    cantidadExcedente,
    montoGanado,
    // El saldo se deriva de los montos YA redondeados para que
    // montoGanado + saldoPorGanar === montoPactado siempre cuadre en pantalla.
    saldoPorGanar: Math.max(0, montoPactado - montoGanado),
    avanceFisico: redondearAvance((cantidadPagable / pactada) * 100),
  };
}

/**
 * Estado que corresponde al trato según su avance.
 *
 * "Suspendido" es una decisión humana (conflicto, falta de material, F30-1
 * vencido) y por eso NO se revierte sola por avance: un trato suspendido sigue
 * suspendido aunque se registre producción. Solo un cambio manual lo reactiva.
 */
export function estadoSegunAvance<T extends string>(
  estadoActual: T,
  avanceFisico: number,
  estados: { enEjecucion: T; finalizado: T; suspendido: T },
): T {
  if (estadoActual === estados.suspendido) return estados.suspendido;
  return avanceFisico >= 100 ? estados.finalizado : estados.enEjecucion;
}

/** Avance con 2 decimales — evita 33.33333333333333 en la UI y en Firestore. */
function redondearAvance(valor: number): number {
  const acotado = Math.min(100, Math.max(0, valor));
  return Math.round(acotado * 100) / 100;
}
