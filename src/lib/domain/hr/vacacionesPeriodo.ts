/**
 * OBRAPRO CHILE — Días de feriado legal (Art. 71 CT) que caen dentro de un período.
 *
 * Alimenta el dato INFORMATIVO `diasVacacionesPeriodo` de la liquidación (el
 * motor no genera ningún monto con él: el feriado se paga como sueldo normal).
 *
 * Reglas, todas con tests:
 *  - Solo solicitudes del trabajador, aprobadas y de tipo vacaciones.
 *  - Una solicitud que cruza el cambio de mes cuenta SOLO los días del mes
 *    pedido. Antes se sumaba el total de la solicitud completa en cada mes y
 *    un feriado del 25-ago al 10-sep aparecía entero en agosto y en septiembre.
 *  - Son días de calendario dentro del mes (incluidos sábados, domingos y
 *    festivos, que el Art. 71 incluye en el feriado), con unión de rangos
 *    para no contar dos veces un día cubierto por dos solicitudes.
 *  - Las fechas `YYYY-MM-DD` se leen como fecha local, sin pasar por UTC
 *    (`new Date("2026-09-01")` caía el 31-ago a las 21:00 y la solicitud que
 *    terminaba el día 1 quedaba fuera del mes).
 */
import { aFechaLocal } from "@/lib/utils/fechaChile";

export interface SolicitudFeriado {
  trabajadorId?: string;
  estado?: string;
  tipo?: string;
  fechaInicio?: string;
  fechaFin?: string;
}

/** `YYYY-MM` -> [primer día, último día] del mes, o null si el período es inválido. */
function limitesDelPeriodo(periodo: string): { anio: number; mes: number; diasMes: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  return { anio, mes, diasMes: new Date(anio, mes, 0).getDate() };
}

export function diasFeriadoEnPeriodo(
  solicitudes: readonly SolicitudFeriado[],
  trabajadorId: string,
  periodo: string,
): number {
  const lim = limitesDelPeriodo(periodo);
  if (!lim || !trabajadorId) return 0;

  const cubiertos = new Set<number>();
  for (const s of solicitudes) {
    if (s.trabajadorId !== trabajadorId) continue;
    if ((s.estado ?? "").toLowerCase() !== "aprobado") continue;
    if (s.tipo && !/vacaci/i.test(s.tipo)) continue;
    const ini = aFechaLocal(s.fechaInicio);
    const fin = aFechaLocal(s.fechaFin);
    if (!ini || !fin || fin < ini) continue;

    for (let dia = 1; dia <= lim.diasMes; dia++) {
      const d = new Date(lim.anio, lim.mes - 1, dia, 12);
      if (d >= new Date(ini.getFullYear(), ini.getMonth(), ini.getDate(), 0) &&
          d <= new Date(fin.getFullYear(), fin.getMonth(), fin.getDate(), 23, 59, 59)) {
        cubiertos.add(dia);
      }
    }
  }
  return cubiertos.size;
}
