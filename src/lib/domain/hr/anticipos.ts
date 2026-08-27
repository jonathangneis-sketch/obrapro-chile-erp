/**
 * OBRAPRO CHILE — Anticipos a trabajadores (Art. 58 Código del Trabajo)
 *
 * Antes de este módulo, un anticipo de sueldo se registraba como un número
 * suelto dentro de "otrosDescuentos" en la liquidación del mes: sin fecha,
 * sin saldo propio, sin poder saber cuánto se le adeudaba todavía al
 * trabajador ni si un anticipo ya quedó totalmente descontado. Nada impedía
 * descontarlo dos veces, ni distinguía un anticipo de un préstamo o de
 * cualquier otro descuento pactado.
 *
 * `AnticipoTrabajador` le da una ficha propia: monto original, fecha de
 * entrega y saldo pendiente, independiente de en qué liquidación(es) se vaya
 * descontando.
 *
 * ── Alcance de este módulo ──────────────────────────────────────────────
 * Esto modela el CÁLCULO puro (saldo, cuánto descontar este periodo, la
 * transición de abono) — no persiste nada. Una colección Firestore con
 * repositorio y pantalla de ficha (alta, listado por trabajador) queda FUERA
 * del alcance de este cambio; lo que se entrega aquí es el tipo y las
 * funciones puras, testeadas, listas para que ese repositorio las use, más
 * el punto de enganche ya cableado en `liquidacionEngine.ts`, que sabe
 * convertir un anticipo aplicado en un item de descuento trazable dentro de
 * la liquidación del periodo.
 *
 * ── Regla de transición de estado ───────────────────────────────────────
 * El único método que puede modificar `montoDescontado` (y por lo tanto
 * mover el anticipo a "saldado") es `aplicarAbono`. Nunca se debe escribir
 * `montoDescontado` ni `estado` directamente fuera de esta función.
 */

export type EstadoAnticipo = "pendiente" | "saldado";

export interface AnticipoTrabajador {
  id: string;
  trabajadorId: string;
  organizationId: string;
  /** Monto original entregado al trabajador, en CLP. */
  monto: number;
  /** ISO-8601 — fecha en que se entregó el anticipo. */
  fecha: string;
  motivo?: string;
  /**
   * Acumulado ya descontado en liquidaciones anteriores. Solo se modifica a
   * través de `aplicarAbono` — nunca se escribe directo.
   */
  montoDescontado: number;
  estado: EstadoAnticipo;
}

/** Saldo aún no descontado de un anticipo. Nunca negativo. */
export function saldoPendiente(
  anticipo: Pick<AnticipoTrabajador, "monto" | "montoDescontado">,
): number {
  return Math.max(0, Math.round(anticipo.monto - anticipo.montoDescontado));
}

/**
 * Cuánto descontar de un anticipo en la liquidación de un periodo dado. Si
 * no se especifica `montoSolicitado` (cuota pactada), se descuenta TODO el
 * saldo pendiente de una sola vez — es el comportamiento seguro por
 * defecto: un anticipo sin cuota definida que "se olvida" de cobrar
 * vencería silenciosamente sin descontarse nunca. Nunca descuenta más que
 * el saldo pendiente, sin importar cuánto se solicite.
 */
export function calcularDescuentoDelPeriodo(
  anticipo: Pick<AnticipoTrabajador, "monto" | "montoDescontado">,
  montoSolicitado?: number,
): number {
  const saldo = saldoPendiente(anticipo);
  if (saldo <= 0) return 0;
  if (montoSolicitado === undefined) return saldo;
  return Math.min(saldo, Math.max(0, Math.round(montoSolicitado)));
}

/**
 * ÚNICA función que transiciona el estado de un anticipo tras aplicarle un
 * abono (el descuento efectivo de una liquidación ya emitida). Devuelve un
 * anticipo NUEVO — no muta el original — con `montoDescontado` incrementado
 * y `estado` recalculado a "saldado" cuando el saldo llega a 0. El abono
 * nunca excede el saldo pendiente, aunque se le pida un monto mayor.
 */
export function aplicarAbono(
  anticipo: AnticipoTrabajador,
  montoAbonado: number,
): AnticipoTrabajador {
  const abonoSolicitado = Math.max(0, Math.round(montoAbonado));
  const saldoAntes = saldoPendiente(anticipo);
  const abonoEfectivo = Math.min(abonoSolicitado, saldoAntes);
  const montoDescontado = anticipo.montoDescontado + abonoEfectivo;

  return {
    ...anticipo,
    montoDescontado,
    estado: montoDescontado >= anticipo.monto ? "saldado" : "pendiente",
  };
}

/**
 * Genera el item de descuento a incluir en una liquidación por el abono de
 * un anticipo — el puente entre este módulo e `itemsLiquidacion.ts`.
 */
export function itemDescuentoAnticipo(
  anticipo: Pick<AnticipoTrabajador, "id" | "fecha">,
  montoAplicado: number,
): { id: string; concepto: string; tipo: "descuento"; monto: number } {
  return {
    id: `anticipo-${anticipo.id}`,
    concepto: `Anticipo del ${anticipo.fecha.slice(0, 10)}`,
    tipo: "descuento",
    monto: Math.max(0, Math.round(montoAplicado)),
  };
}
