/**
 * Indicadores económicos chilenos
 *
 * Orden de fuentes (la primera que responde gana):
 *   1. Historial propio (`indicadoresEconomicosService.getHoy()`): lo escribe el
 *      cron diario y es la misma UF/UTM que usa RRHH. Si es de más de 1 día
 *      atrás se devuelve igual, marcado `desactualizado`.
 *   2. mindicador.cl en vivo → UF, UTM, USD, EUR, IPC (API pública, sin key).
 *   3. Valores de referencia fijos, SIEMPRE marcados `desactualizado: true` y
 *      con su fecha real (no la de hoy): sirven para que el ERP no se bloquee,
 *      pero la pantalla debe decir que son referenciales.
 *
 * Los valores cambian diariamente; el resultado se cachea por sesión
 * (sessionStorage) para no saturar las fuentes. El de referencia no se cachea,
 * para reintentar en la siguiente llamada.
 */
import { indicadoresEconomicosService } from "@/lib/services/indicadoresEconomicosService";
import {
  esDatoDesactualizado,
  formatFechaISO,
  numeroOCero,
} from "@/lib/domain/hr/fechaIndicadorPeriodo";

export interface IndicadoresChile {
  uf: number; // Unidad de Fomento (CLPs)
  utm: number; // Unidad Tributaria Mensual (CLPs)
  usd: number; // Dólar observado (CLPs); 0 = sin dato
  eur: number; // Euro (CLPs); 0 = sin dato
  ipc: number; // IPC mensual (%); 0 = sin dato
  /** Fecha (YYYY-MM-DD) del dato; en los valores de referencia, la de la referencia. */
  fechaActualizacion: string;
  fuente: string;
  /**
   * true si el valor no es de hoy: historial con más de 1 día de atraso o
   * valores de referencia fijos. Quien muestre plata en UF debe avisarlo.
   */
  desactualizado?: boolean;
}

/** Valores referenciales de agosto 2026, último recurso si todo lo demás falla. */
const REFERENCIA: Omit<IndicadoresChile, "desactualizado"> = {
  uf: 37900,
  utm: 66000,
  usd: 940,
  eur: 1050,
  ipc: 0.4,
  fechaActualizacion: "2026-08-01",
  fuente: "Valores de referencia (agosto 2026), sin conexión a los indicadores",
};

const CACHE_KEY = "obrapro_indicadores_chile";
const CACHE_TTL_MS = 4 * 60 * 60 * 1000; // 4 horas

interface CacheEntry {
  data: IndicadoresChile;
  ts: number;
}

function getCache(): IndicadoresChile | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const entry: CacheEntry = JSON.parse(raw) as CacheEntry;
    if (Date.now() - entry.ts > CACHE_TTL_MS) return null;
    return entry.data;
  } catch {
    return null;
  }
}

function setCache(data: IndicadoresChile): void {
  try {
    if (typeof window === "undefined") return;
    const entry: CacheEntry = { data, ts: Date.now() };
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // non-fatal
  }
}

async function fetchIndicador(codigo: string): Promise<number> {
  const res = await fetch(`https://mindicador.cl/api/${codigo}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 14400 }, // Next.js cache 4h
  });
  if (!res.ok) throw new Error(`mindicador.cl: ${codigo} → ${res.status}`);
  const json = (await res.json()) as { serie?: { valor: number }[] };
  const valor = json.serie?.[0]?.valor;
  if (typeof valor !== "number")
    throw new Error(`Valor inesperado para ${codigo}`);
  return valor;
}

/** 1. Historial propio (el que escribe el cron). null si no hay dato usable. */
async function desdeHistorialPropio(): Promise<IndicadoresChile | null> {
  try {
    const ind = await indicadoresEconomicosService.getHoy();
    if (!ind || !(ind.uf > 0)) return null;
    return {
      uf: ind.uf,
      utm: ind.utm,
      // Un documento anticipado no trae dólar/euro/IPC: 0 = sin dato, nunca undefined/NaN.
      usd: numeroOCero(ind.usd),
      eur: numeroOCero(ind.eur),
      ipc: numeroOCero(ind.ipc),
      fechaActualizacion: ind.fecha,
      fuente: ind.fuente,
      desactualizado: esDatoDesactualizado(formatFechaISO(new Date()), ind.fecha),
    };
  } catch (error) {
    console.warn("[Indicadores] No se pudo leer el historial propio.", error);
    return null;
  }
}

/** 2. mindicador.cl en vivo. UF y UTM son obligatorias; el resto, si responde. */
async function desdeMindicador(): Promise<IndicadoresChile | null> {
  const [uf, utm, usd, eur, ipc] = await Promise.allSettled([
    fetchIndicador("uf"),
    fetchIndicador("utm"),
    fetchIndicador("dolar"),
    fetchIndicador("euro"),
    fetchIndicador("ipc"),
  ]);
  if (uf.status !== "fulfilled" || utm.status !== "fulfilled") {
    console.warn(
      "[Indicadores] Falló mindicador.cl para UF/UTM.",
      uf.status === "rejected" ? uf.reason : utm.status === "rejected" ? utm.reason : "",
    );
    return null;
  }
  const valor = (r: PromiseSettledResult<number>) =>
    r.status === "fulfilled" ? r.value : 0;
  return {
    uf: uf.value,
    utm: utm.value,
    usd: valor(usd),
    eur: valor(eur),
    ipc: valor(ipc),
    fechaActualizacion: formatFechaISO(new Date()),
    fuente: "mindicador.cl (Banco Central de Chile)",
    desactualizado: false,
  };
}

/** Obtiene los indicadores. Usa caché de sesión (4h) salvo los de referencia. */
export async function obtenerIndicadoresChile(): Promise<IndicadoresChile> {
  const cached = getCache();
  if (cached) return cached;

  // Historial propio primero. Si es de hace días (el cron no pudo actualizarse),
  // se prueba mindicador en vivo y solo si también falla se usa el historial viejo.
  const historial = await desdeHistorialPropio();
  let resultado = historial;
  if (!historial || historial.desactualizado) {
    resultado = (await desdeMindicador()) ?? historial;
  }
  if (resultado) {
    // Un valor desactualizado no se guarda en la caché de sesión: se reintenta pronto.
    if (!resultado.desactualizado) setCache(resultado);
    return resultado;
  }

  console.warn(
    "[Indicadores] Sin historial propio ni mindicador.cl: se usan valores de referencia.",
  );
  return { ...REFERENCIA, desactualizado: true };
}

/** Convierte un valor en UF a pesos chilenos usando el valor del día. */
export function ufAPesos(uf: number, valorUF: number): number {
  return Math.round(uf * valorUF);
}

/** Convierte un valor en UTM a pesos chilenos. */
export function utmAPesos(utm: number, valorUTM: number): number {
  return Math.round(utm * valorUTM);
}

/** Formatea un número como pesos chilenos: $ 1.234.567 */
export { formatCLP } from "@/lib/formato";
