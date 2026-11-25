/**
 * Valor vigente a una fecha dentro de la serie que entrega mindicador.cl: la
 * entrada con la fecha más reciente que no pase de ese día. Sirve para los
 * diarios (UF, dólar, euro) y para los mensuales (UTM, IPC, que traen el día 1
 * del mes). Antes se tomaba siempre la primera entrada, así que el relleno de
 * «ayer» guardaba los valores de hoy.
 *
 * Vive fuera de la ruta del cron porque un archivo `route.ts` de Next solo puede
 * exportar los métodos HTTP y su configuración: exportar esto desde la ruta
 * rompe `next build` (error de tipos en `.next/types`).
 */
export interface SerieIndicador {
  serie?: { fecha: string; valor: number }[];
}

export function valorVigente(
  serie: SerieIndicador["serie"],
  fecha: string,
): number | null {
  let mejor: { dia: string; valor: number } | null = null;
  for (const e of serie ?? []) {
    if (typeof e?.valor !== "number" || typeof e.fecha !== "string") continue;
    const dia = e.fecha.slice(0, 10);
    if (dia > fecha) continue;
    if (!mejor || dia > mejor.dia) mejor = { dia, valor: e.valor };
  }
  return mejor ? mejor.valor : null;
}
