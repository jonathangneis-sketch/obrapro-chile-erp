/**
 * OBRAPRO CHILE — Indicadores Económicos de Chile, historizados
 *
 * Reemplaza dos cosas que existían por separado y no se hablaban entre sí:
 *   1. `src/lib/precios/indicadoresChile.ts` — traía la UF/UTM "de hoy" en
 *      vivo desde mindicador.cl, pero solo servía para el instante en que se
 *      llamaba. Si una liquidación de un período PASADO se recalculaba, usaba
 *      la UF de HOY, no la del período — auditoría 2026-09-16.
 *   2. `dashboard/configuracion/parametros` — un formulario donde alguien
 *      escribía la UF/UTM a mano. Nadie más en el código leía esos datos
 *      (`ConfiguracionRepository.getParametros` solo lo llama esa misma
 *      página): el valor tecleado no llegaba a ningún cálculo real.
 *
 * Este servicio es la ÚNICA fuente de verdad para UF/UTM en cálculos de
 * RRHH/Previred de aquí en adelante. Los valores se escriben UNA vez al día
 * por el cron `/api/cron/indicadores-chile` (Admin SDK — el cliente nunca
 * escribe esta colección, ver firestore.rules) y se leen por fecha o por
 * período. Nadie vuelve a escribir un valor a mano.
 *
 * Colección: `indicadores_economicos_chile/{YYYY-MM-DD}`
 *   { uf, utm, usd, eur, ipc, fuente, actualizadoEn }
 * La UTM es mensual por definición (Art. 43 LIR / Código Tributario): el
 * mismo valor se repite en todos los días de un mes calendario. Guardarla
 * dentro del doc diario evita una segunda colección y una segunda consulta
 * para algo que en la práctica siempre se pide junto con la UF del día.
 */

import { db, isFirebaseReady } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { resolverUTMRespaldo } from "@/lib/domain/hr/previredIndicadores";
import {
  conCamposInformativos,
  DIAS_RETROCESO_MAXIMO,
  esDatoDesactualizado,
  formatFechaISO,
  ultimoDiaDelPeriodo,
} from "@/lib/domain/hr/fechaIndicadorPeriodo";

export const COL_INDICADORES = "indicadores_economicos_chile";

/**
 * Valor de `fuente` cuando NO hubo dato histórico y se cayó al respaldo local.
 * Vive acá, junto a quien lo escribe, para que ninguna pantalla tenga que
 * adivinar el string.
 */
export const FUENTE_RESPALDO_LOCAL = "fallback-local (sin dato histórico)";

/**
 * true si el indicador vino del respaldo local en vez del cron diario.
 *
 * Cuando esto es true, la UF viene en 0 y la UTM es un valor congelado: los
 * topes imponibles no se aplican y el impuesto único se calcula con una UTM
 * que puede estar vencida. Toda pantalla que emita o proyecte plata tiene que
 * avisarlo — antes el único rastro era un console.warn que nadie ve en
 * producción.
 */
export function esIndicadorDeRespaldo(
  fuente: string | undefined | null,
): boolean {
  return (fuente ?? "").startsWith("fallback-local");
}

export interface IndicadorDiarioChile {
  fecha: string; // YYYY-MM-DD
  uf: number;
  utm: number;
  usd: number;
  eur: number;
  ipc: number;
  fuente: string;
  actualizadoEn: string; // ISO datetime de cuándo el cron lo escribió
}

/**
 * UF y UTM de un período, con la fecha del dato que realmente se encontró.
 * `desactualizado` es true cuando ese dato es de varios días atrás (el cron no
 * pudo actualizarse): sirve para operar, pero la pantalla debe decirlo.
 */
export interface IndicadorDelPeriodo {
  uf: number;
  utm: number;
  fuente: string;
  /** Fecha (YYYY-MM-DD) del dato usado; null si no hubo ninguno (respaldo local). */
  fechaDato: string | null;
  desactualizado: boolean;
}

/** Fallback si Firestore no tiene ningún dato — nunca debería usarse en
 *  operación normal salvo el primer día antes de la primera corrida del
 *  cron. Deja rastro explícito en consola para que no pase inadvertido. */
function fallbackConAdvertencia(fecha: string): IndicadorDiarioChile {
  // UTM de respaldo POR PERÍODO (tabla del SII), no una constante única: en
  // enero 2027 sube sola a la publicada. Si el mes no está en la tabla, arrastra
  // el último valor conocido (la fuente igual queda marcada "fallback-local").
  const utmRespaldo = resolverUTMRespaldo(fecha.slice(0, 7)).valor;
  console.warn(
    `[indicadoresEconomicosService] Sin dato histórico para ${fecha} — usando ` +
      `UTM de respaldo (${utmRespaldo}). Esto no debería pasar si el cron ` +
      `/api/cron/indicadores-chile está corriendo: revisar logs de Vercel Cron.`,
  );
  return {
    fecha,
    uf: 0,
    utm: utmRespaldo,
    usd: 0,
    eur: 0,
    ipc: 0,
    fuente: FUENTE_RESPALDO_LOCAL,
    actualizadoEn: new Date().toISOString(),
  };
}

export const indicadoresEconomicosService = {
  /**
   * Indicador del día exacto. Si no existe el doc de esa fecha (fin de
   * semana en que el cron no corrió, feriado, o gap), retrocede hasta
   * `DIAS_RETROCESO_MAXIMO` días buscando el último valor conocido — la UF no varía tanto día a día como
   * para que esto introduzca un error material, y es preferible a un `throw`
   * duro en medio de un cierre de nómina.
   */
  async getDelDia(fecha: string): Promise<IndicadorDiarioChile | null> {
    if (!isFirebaseReady) return null;
    let cursor = new Date(fecha + "T00:00:00Z");
    for (let intento = 0; intento <= DIAS_RETROCESO_MAXIMO; intento++) {
      const key = formatFechaISO(cursor);
      try {
        const snap = await getDoc(doc(db, COL_INDICADORES, key));
        if (snap.exists()) return conCamposInformativos(snap.data() as IndicadorDiarioChile);
      } catch (e) {
        console.error(
          `[indicadoresEconomicosService] Error leyendo ${key}:`,
          e,
        );
      }
      cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    }
    return null;
  },

  /**
   * Indicador de hoy en hora de CHILE (con el mismo retroceso de resiliencia que
   * getDelDia). Con la fecha UTC, desde las 21:00 del 31 de diciembre se tomaba
   * el dato guardado por adelantado para el 1 de enero (UF y UTM del mes siguiente).
   */
  async getHoy(): Promise<IndicadorDiarioChile | null> {
    return this.getDelDia(fechaISOChile());
  },

  /**
   * UF y UTM vigentes para un período de remuneración "YYYY-MM" — la UF que
   * corresponde usar es la del último día del mes del período (convención
   * estándar de liquidación de sueldo en Chile para aplicar topes
   * imponibles), y la UTM es la de ese mismo mes (constante durante todo el
   * mes). Usar SIEMPRE esto para calcular o recalcular una liquidación de un
   * período — nunca el valor de "hoy" salvo que el período sea el actual.
   */
  async getDelPeriodo(
    periodo: string,
  ): Promise<IndicadorDelPeriodo | null> {
    const ultimoDia = formatFechaISO(ultimoDiaDelPeriodo(periodo));
    const hoy = fechaISOChile();
    const fechaCorte = ultimoDia > hoy ? hoy : ultimoDia;
    const indicador = await this.getDelDia(fechaCorte);
    if (!indicador) return null;
    // El dato puede ser de otro mes (el 1 de enero, si aún no se guardó el del
    // día, se retrocede al 31 de diciembre). La UF de la víspera sirve con
    // aviso; la UTM no: es mensual, y la de diciembre calcula mal el impuesto de
    // enero. Se usa la que el SII publicó para el período.
    const deOtroMes = (indicador.fecha ?? "").slice(0, 7) !== periodo;
    return {
      uf: indicador.uf,
      utm: deOtroMes ? resolverUTMRespaldo(periodo).valor : indicador.utm,
      fuente: indicador.fuente,
      fechaDato: indicador.fecha ?? null,
      desactualizado: deOtroMes || esDatoDesactualizado(fechaCorte, indicador.fecha),
    };
  },

  /**
   * Igual que `getDelPeriodo`, pero nunca retorna `null`: si no hay dato
   * histórico cae al fallback documentado (UTM fija, UF en 0 — el llamador
   * de UF debe seguir bloqueando el cálculo si recibe 0, como ya hacía
   * antes; nunca se inventa un valor de UF).
   */
  async getDelPeriodoOFallback(
    periodo: string,
  ): Promise<IndicadorDelPeriodo> {
    const encontrado = await this.getDelPeriodo(periodo);
    if (encontrado) return encontrado;
    const fecha = formatFechaISO(ultimoDiaDelPeriodo(periodo));
    const r = fallbackConAdvertencia(fecha);
    return { uf: r.uf, utm: r.utm, fuente: r.fuente, fechaDato: null, desactualizado: true };
  },
};
