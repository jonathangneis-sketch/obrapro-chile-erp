/**
 * Fechas que las rutas `/api/portal/{documentos,contratos,finiquitos,liquidaciones}`
 * entregan al navegador.
 *
 * Firestore guarda las fechas de formas distintas según quién escribió el
 * documento: `Timestamp` (contratos, finiquitos), texto ISO (firmas) o
 * `yyyy-mm-dd` (periodos y ausencias). Un `Timestamp` serializado a JSON queda
 * como `{ _seconds, _nanoseconds }`, y la pantalla lo pasaba a `new Date(...)`:
 * de ahí el «Emisión: Invalid Date». Las rutas ahora responden siempre texto ISO
 * (o `null`) y las pantallas lo muestran con `@/lib/portal/fechas`.
 */

import { aFecha } from "@/lib/portal/fechas";

/**
 * Fecha lista para viajar en JSON: `yyyy-mm-dd` se deja tal cual (es un día de
 * calendario, no un instante: pasarlo por `Date` lo correría un día en Chile);
 * cualquier otra forma válida sale como ISO 8601 completo. Sin fecha → `null`.
 */
export function aIso(valor: unknown): string | null {
  if (typeof valor === "string") {
    const t = valor.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  }
  const d = aFecha(valor);
  return d ? d.toISOString() : null;
}

/** Milisegundos de una fecha en cualquier forma, 0 si no hay (para ordenar). */
export function aMilis(valor: unknown): number {
  return aFecha(valor)?.getTime() ?? 0;
}
