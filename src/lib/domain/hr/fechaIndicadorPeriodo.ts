/**
 * Resolución de fecha para indicadores económicos de un período de nómina —
 * lógica pura, sin Firestore, compartida por el lector cliente
 * (`indicadoresEconomicosService.ts`, SDK cliente) y el lector de servidor
 * (`indicadoresEconomicosAdminService.ts`, Admin SDK). Mantenerla en un solo
 * lugar evita que ambos lados calculen "la fecha del período" de forma
 * distinta y terminen usando una UF diferente para el mismo mes.
 */

/** Formatea una fecha UTC como YYYY-MM-DD. */
export function formatFechaISO(d: Date): string {
  return d.toISOString().split("T")[0];
}

/** Último día calendario de un período "YYYY-MM" (UTC, sin líos de huso horario). */
export function ultimoDiaDelPeriodo(periodo: string): Date {
  const [anio, mes] = periodo.split("-").map(Number);
  // Día 0 del mes siguiente = último día del mes actual.
  return new Date(Date.UTC(anio, mes, 0));
}

/** Fecha (YYYY-MM-DD) del "día de corte" a usar para leer la UF/UTM de un período. */
export function fechaCorteDelPeriodo(periodo: string): string {
  return formatFechaISO(ultimoDiaDelPeriodo(periodo));
}
