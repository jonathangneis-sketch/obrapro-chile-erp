/**
 * Tasa de adjudicación de la organización.
 *
 * Fórmula: adjudicadas ÷ (adjudicadas + perdidas), en porcentaje entero.
 *
 * Solo cuentan las postulaciones con resultado conocido. Las que siguen
 * "Enviadas" (esperando respuesta) no entran: todavía no son ni éxito ni
 * fracaso. Antes el denominador era adjudicadas + enviadas y las perdidas no
 * contaban, así que una organización con 5 ganadas, 20 perdidas y nada
 * pendiente veía "100 %".
 *
 * Devuelve `null` cuando aún no hay ninguna postulación resuelta: la pantalla
 * debe mostrar "—", no 0 %.
 */
export function tasaAdjudicacion(
  adjudicadas: number,
  perdidas: number,
): number | null {
  const a = Number.isFinite(adjudicadas) && adjudicadas > 0 ? adjudicadas : 0;
  const p = Number.isFinite(perdidas) && perdidas > 0 ? perdidas : 0;
  const resueltas = a + p;
  return resueltas > 0 ? Math.round((a / resueltas) * 100) : null;
}
