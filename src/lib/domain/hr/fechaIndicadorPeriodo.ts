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

/**
 * Cuántos días hacia atrás se busca el último valor conocido cuando falta el
 * dato de la fecha pedida. Antes eran 6; el 9-dic-2026 el cron llevaba 5 días
 * sin poder guardar (mindicador.cl caído) y el historial estaba a un día de
 * agotarse, lo que habría dejado la UF en 0 y bloqueado la nómina. La UF varía
 * muy poco por día, así que un valor de hasta 15 días atrás sirve para operar
 * SIEMPRE que se muestre como «desactualizado» (ver `esDatoDesactualizado`).
 */
export const DIAS_RETROCESO_MAXIMO = 15;

const MS_DIA = 24 * 60 * 60 * 1000;

/** Días entre la fecha pedida y la del dato encontrado (≥ 0), ambas YYYY-MM-DD. */
export function diasDeAtraso(fechaPedida: string, fechaDato: string): number {
  const a = Date.parse(fechaPedida + "T00:00:00Z");
  const b = Date.parse(fechaDato + "T00:00:00Z");
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((a - b) / MS_DIA));
}

/**
 * ¿El dato encontrado está desactualizado respecto de la fecha pedida?
 *
 * Se tolera 1 día (el cron corre una vez al día, a mediodía UTC, y el dato de
 * «hoy» todavía no existe por la mañana). Más de 1 día de atraso, o un dato de
 * otro mes (la UTM cambia cada mes), cuenta como desactualizado.
 *
 * Un documento cuya fecha es EXACTAMENTE la pedida nunca es desactualizado, sea
 * oficial o `anticipado: true` (el cron guarda la UF por adelantado y la lectura
 * por fecha lo encuentra a 0 días de atraso). Previred usa esto para fallar
 * cerrado: no genera el archivo legal con una UF más vieja que eso.
 */
export function esDatoDesactualizado(fechaPedida: string, fechaDato: string | null | undefined): boolean {
  if (!fechaDato) return true;
  if (diasDeAtraso(fechaPedida, fechaDato) > 1) return true;
  return fechaPedida.slice(0, 7) !== fechaDato.slice(0, 7);
}

/**
 * ¿El dato es del día EXACTO que se pidió? Sin tolerancia: a diferencia de
 * `esDatoDesactualizado` (que acepta 1 día de atraso y sirve a las pantallas de
 * nómina, que muestran un aviso), esto es para lo que no admite una UF vieja,
 * como el archivo legal de Previred. Un documento anticipado de esa fecha exacta
 * sí cuenta. Sin fecha de dato o con un formato raro, nunca.
 */
export function esDatoDelDiaExacto(fechaPedida: string, fechaDato: string | null | undefined): boolean {
  return typeof fechaDato === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fechaDato) && fechaDato === fechaPedida;
}

/** Número finito o 0: el contrato de los indicadores informativos es «0 = sin dato», nunca undefined ni NaN. */
export function numeroOCero(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/**
 * Documento diario de indicadores con dólar, euro e IPC SIEMPRE numéricos. Un
 * documento anticipado (o uno guardado con `faltantes`) no trae esos campos: los
 * lectores los reciben en 0, como el resto del sistema entiende «sin dato».
 */
export function conCamposInformativos<T extends object>(doc: T): T & { usd: number; eur: number; ipc: number } {
  const d = doc as Record<string, unknown>;
  return { ...doc, usd: numeroOCero(d.usd), eur: numeroOCero(d.eur), ipc: numeroOCero(d.ipc) };
}
