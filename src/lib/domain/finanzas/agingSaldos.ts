/**
 * OBRAPRO CHILE — Antigüedad de saldos (aging) de cuentas por cobrar y pagar
 *
 * ── Por qué existe ────────────────────────────────────────────────────────────
 * Un total pendiente no dice si la empresa está sana: no es lo mismo deber
 * $100 millones que vencen en 20 días que deberlos con 120 días de mora. El
 * aging separa los saldos por tramos de atraso para decidir cobranza, pagos y
 * riesgo de caja con el dato real de cada documento.
 *
 * Reglas:
 * 1. Solo documentos pendientes con monto > 0. Notas de crédito o saldos
 *    negativos no se agrupan: no son dinero por cobrar/pagar.
 * 2. El vencimiento explícito manda. Si falta, se deriva de la emisión + el
 *    plazo legal supletorio de 30 días corridos (Ley 21.131).
 * 3. Sin vencimiento ni emisión válidos, el documento cae en `sinFecha` y se
 *    informa aparte: nunca se inventa una fecha ni se descarta dinero.
 * 4. Los tramos son 1–30, 31–60, 61–90 y más de 90 días vencidos. Lo que aún
 *    no vence (incluido el que vence hoy) es `corriente`.
 *
 * Lógica pura, sin Firebase ni React, para probarla sin infraestructura.
 */

import {
  calcularFechaVencimiento,
  PLAZO_LEGAL_PAGO_DIAS,
} from "./vencimientoCobranza";

export const TRAMOS_AGING = [
  "corriente",
  "d1_30",
  "d31_60",
  "d61_90",
  "d90_mas",
] as const;

export type TramoAging = (typeof TRAMOS_AGING)[number];

export interface DocumentoAging {
  monto: number;
  /** Vencimiento explícito (facturas). Tiene prioridad si es válido. */
  fechaVencimiento?: string | null;
  /** Emisión (EDP). Se le suma el plazo cuando no hay vencimiento explícito. */
  fechaEmision?: string | null;
}

export interface TramoAgingCuenta {
  tramo: TramoAging;
  cantidad: number;
  monto: number;
}

export interface ResumenAgingSaldos {
  /** Suma de todos los documentos incluidos (tramos + sinFecha). */
  total: number;
  cantidad: number;
  /** Siempre los cinco tramos, en orden. */
  tramos: TramoAgingCuenta[];
  /** Documentos con monto pero sin fecha válida para clasificar. */
  sinFecha: { cantidad: number; monto: number };
  /** Suma de los tramos con más de 0 días vencidos. */
  montoVencido: number;
  /** `montoVencido / total`, en porcentaje con un decimal (0–100). */
  porcentajeVencido: number;
}

const MS_DIA = 86_400_000;

function aDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/**
 * Parsea `yyyy-mm-dd` (o un ISO que empiece igual) como fecha LOCAL.
 * `new Date("2026-06-01")` se interpreta UTC y en Chile retrocede un día.
 */
function parsearFechaLocal(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor.trim());
  if (!coincidencia) return null;

  const [, anio, mes, dia] = coincidencia;
  const fecha = new Date(Number(anio), Number(mes) - 1, Number(dia));
  return fecha.getFullYear() === Number(anio) &&
    fecha.getMonth() === Number(mes) - 1 &&
    fecha.getDate() === Number(dia)
    ? fecha
    : null;
}

function resolverVencimiento(
  documento: DocumentoAging,
  plazoDias: number,
): Date | null {
  const explicito = parsearFechaLocal(documento.fechaVencimiento);
  if (explicito) return explicito;

  const emision = parsearFechaLocal(documento.fechaEmision);
  if (!emision) return null;

  const derivado = calcularFechaVencimiento(emision, plazoDias);
  return derivado ? parsearFechaLocal(derivado) : null;
}

function tramoPara(diasVencido: number): TramoAging {
  if (diasVencido <= 0) return "corriente";
  if (diasVencido <= 30) return "d1_30";
  if (diasVencido <= 60) return "d31_60";
  if (diasVencido <= 90) return "d61_90";
  return "d90_mas";
}

/**
 * Agrupa los saldos pendientes por tramo de atraso a una fecha de referencia.
 *
 * @param documentos  Documentos pendientes (no pagados/cobrados).
 * @param hoy         Fecha de referencia (inyectable para tests).
 * @param plazoDias   Plazo para derivar vencimientos desde la emisión.
 */
export function calcularAgingSaldos(
  documentos: readonly DocumentoAging[],
  hoy: Date = new Date(),
  plazoDias: number = PLAZO_LEGAL_PAGO_DIAS,
): ResumenAgingSaldos {
  const tramos = TRAMOS_AGING.map(
    (tramo): TramoAgingCuenta => ({ tramo, cantidad: 0, monto: 0 }),
  );
  const sinFecha = { cantidad: 0, monto: 0 };
  let total = 0;
  let cantidad = 0;
  let montoVencido = 0;

  for (const documento of documentos) {
    const monto = Math.round(Number(documento.monto));
    if (!Number.isFinite(monto) || monto <= 0) continue;

    total += monto;
    cantidad += 1;

    const vencimiento = resolverVencimiento(documento, plazoDias);
    if (!vencimiento) {
      sinFecha.cantidad += 1;
      sinFecha.monto += monto;
      continue;
    }

    const diasVencido = Math.round(
      (aDia(hoy).getTime() - aDia(vencimiento).getTime()) / MS_DIA,
    );
    const tramo = tramoPara(diasVencido);
    const cuenta = tramos.find((item) => item.tramo === tramo);
    if (!cuenta) continue;

    cuenta.cantidad += 1;
    cuenta.monto += monto;
    if (diasVencido > 0) montoVencido += monto;
  }

  return {
    total,
    cantidad,
    tramos,
    sinFecha,
    montoVencido,
    porcentajeVencido:
      total > 0 ? Math.round((montoVencido / total) * 1000) / 10 : 0,
  };
}
