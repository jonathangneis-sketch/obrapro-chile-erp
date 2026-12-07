import { Timestamp } from "firebase/firestore";

/**
 * Representación estructural de un `Timestamp` de Firestore para que los
 * componentes de interfaz lean fechas sin importar `firebase/firestore`.
 */
export interface TimestampLike {
  toDate: () => Date;
}

/** Construye un `Timestamp` de Firestore a partir de una fecha `Date`. */
export function timestampDesdeFecha(fecha: Date): Timestamp {
  return Timestamp.fromDate(fecha);
}

/** Construye un `Timestamp` de Firestore con el instante actual (`Timestamp.now()`). */
export function timestampAhora(): Timestamp {
  return Timestamp.now();
}

/** Convierte un `TimestampLike` o `Date` en `Date`, o `null` si no aplica. */
export function timestampADate(
  valor: TimestampLike | Date | null | undefined,
): Date | null {
  if (!valor) return null;
  if (valor instanceof Date) return valor;
  if (typeof valor.toDate === "function") return valor.toDate();
  return null;
}
