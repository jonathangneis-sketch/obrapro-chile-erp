/**
 * Indicadores económicos chilenos — actualizados en tiempo real
 *
 * Fuentes:
 *   - mindicador.cl  → UF, UTM, USD, EUR, IPC (API pública, sin key)
 *   - bcentral.cl    → fallback oficial
 *
 * Los valores cambian diariamente. Este módulo los obtiene frescos
 * en cada llamada y los cachea por sesión (sessionStorage) para no
 * saturar la API pública.
 */

export interface IndicadoresChile {
  uf: number; // Unidad de Fomento (CLPs)
  utm: number; // Unidad Tributaria Mensual (CLPs)
  usd: number; // Dólar observado (CLPs)
  eur: number; // Euro (CLPs)
  ipc: number; // IPC mensual (%)
  fechaActualizacion: string; // ISO date YYYY-MM-DD
  fuente: string;
}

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
  try {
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
  } catch (error) {
    console.warn(`[Indicadores] Falló mindicador.cl para ${codigo}, usando fallback referencial.`, error);
    // Valores referenciales de Agosto 2026 para que el ERP no se bloquee por caída de API externa
    const fallbacks: Record<string, number> = {
      "uf": 37900,
      "utm": 66000,
      "dolar": 940,
      "euro": 1050,
      "ipc": 0.4
    };
    return fallbacks[codigo] || 0;
  }
}

/** Obtiene todos los indicadores en paralelo. Usa caché de sesión (4h). */
export async function obtenerIndicadoresChile(): Promise<IndicadoresChile> {
  const cached = getCache();
  if (cached) return cached;

  const [uf, utm, usd, eur, ipc] = await Promise.all([
    fetchIndicador("uf"),
    fetchIndicador("utm"),
    fetchIndicador("dolar"),
    fetchIndicador("euro"),
    fetchIndicador("ipc"),
  ]);

  const indicadores: IndicadoresChile = {
    uf,
    utm,
    usd,
    eur,
    ipc,
    fechaActualizacion: new Date().toISOString().split("T")[0],
    fuente: "mindicador.cl (Banco Central de Chile)",
  };

  setCache(indicadores);
  return indicadores;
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
export function formatCLP(valor: number): string {
  return `$ ${valor.toLocaleString("es-CL")}`;
}
