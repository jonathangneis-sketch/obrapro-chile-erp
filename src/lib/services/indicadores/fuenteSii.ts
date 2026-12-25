/**
 * Respaldo oficial de UF y UTM: las tablas anuales que publica el SII
 * (https://www.sii.cl/valores_y_fechas/uf/uf{año}.htm y .../utm/utm{año}.htm).
 *
 * Por qué existe (alerta 9-dic-2026): mindicador.cl dejó de responder desde
 * Vercel y no quedó ninguna fuente sin llave. El SII es la fuente oficial y no
 * necesita llave. Es una página HTML, no una API: si el SII cambia el diseño,
 * esta fuente falla y se nota (error claro), nunca guarda un valor dudoso.
 *
 * Qué se espera de la página (leído el 23-dic-2026, NO probado desde Vercel):
 *  - UF: una tabla por mes con el nombre del mes y pares «día valor» (1-10, 11-20,
 *    21-31 en la misma fila), valores como «41.622,24» (punto de miles, coma
 *    decimal). Al final hay una tabla resumen (Día, Ene…Dic); se ignora porque
 *    de cada (mes, día) solo vale la primera aparición.
 *  - UTM: una fila por mes: «Diciembre 72.802 873.624 …» (UTM y UTA = UTM × 12).
 *
 * Parseo sin depender de la estructura exacta del HTML: se pasa a texto plano y
 * se leen pares «día valor» dentro de la sección de cada mes. Defensas: valores
 * dentro de rango, días consecutivos desde el 1 (si falta uno, ese mes se
 * descarta entero) y, para la UTM, UTA ≈ 12 × UTM.
 *
 * Todo recibe `fetch` por parámetro para poder probarse sin red.
 */
import type { PuntoSerie } from "./fuentesIndicadores";

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

const TIMEOUT_SII_MS = 8_000;
const NUMERO_CL = String.raw`\d{1,3}(?:\.\d{3})*`;
const RANGO_UF = { min: 20_000, max: 200_000 };
const RANGO_UTM = { min: 30_000, max: 300_000 };

/** HTML → texto plano en una sola línea (sin scripts ni estilos, entidades básicas resueltas). */
export function htmlATexto(html: string): string {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** «41.622,24» → 41622.24; «72.802» → 72802. null si no calza el formato chileno. */
export function numeroChileno(texto: string): number | null {
  const t = texto.trim();
  if (!new RegExp(`^${NUMERO_CL}(?:,\\d{1,2})?$`).test(t)) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function diasDelMes(anio: number, mes1a12: number): number {
  return new Date(Date.UTC(anio, mes1a12, 0)).getUTCDate();
}

/** Posición de cada mes en el texto (la primera aparición del nombre completo, en orden de aparición). */
function secciones(texto: string): { mes: number; desde: number; hasta: number }[] {
  const minus = texto.toLowerCase();
  const halladas: { mes: number; desde: number }[] = [];
  MESES.forEach((nombre, i) => {
    const re = new RegExp(`(?<![a-záéíóú])${nombre}(?![a-záéíóú])`, "g");
    const m = re.exec(minus);
    if (m) halladas.push({ mes: i + 1, desde: m.index + nombre.length });
  });
  halladas.sort((a, b) => a.desde - b.desde);
  return halladas.map((h, i) => ({ ...h, hasta: halladas[i + 1] ? halladas[i + 1].desde : texto.length }));
}

/**
 * Serie diaria de UF del año `anio` leída de la tabla del SII. Devuelve solo
 * meses completos y coherentes (días 1..n consecutivos, valores en rango).
 */
export function parsearUfSii(html: string, anio: string): PuntoSerie[] {
  const texto = htmlATexto(html);
  const año = Number(anio);
  const puntos: PuntoSerie[] = [];
  const par = new RegExp(`(?<![\\d.,])(\\d{1,2})\\s+(${NUMERO_CL},\\d{2})(?![\\d.,])`, "g");
  for (const s of secciones(texto)) {
    const porDia = new Map<number, number>();
    for (const m of texto.slice(s.desde, s.hasta).matchAll(par)) {
      const dia = Number(m[1]);
      const valor = numeroChileno(m[2]);
      if (valor === null || dia < 1 || dia > diasDelMes(año, s.mes)) continue;
      if (valor < RANGO_UF.min || valor > RANGO_UF.max) continue;
      if (!porDia.has(dia)) porDia.set(dia, valor); // la primera aparición es la tabla del mes
    }
    if (porDia.size === 0) continue;
    const dias = [...porDia.keys()].sort((a, b) => a - b);
    if (dias.some((d, i) => d !== i + 1)) continue; // hueco: lectura dudosa, se descarta el mes
    for (const d of dias) {
      puntos.push({ fecha: `${anio}-${String(s.mes).padStart(2, "0")}-${String(d).padStart(2, "0")}`, valor: porDia.get(d)! });
    }
  }
  return puntos.sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
}

/**
 * Serie mensual de UTM del año `anio` (un punto por mes, el día 1, igual que
 * mindicador). Solo acepta filas donde UTA ≈ 12 × UTM.
 */
export function parsearUtmSii(html: string, anio: string): PuntoSerie[] {
  const texto = htmlATexto(html);
  const puntos: PuntoSerie[] = [];
  MESES.forEach((nombre, i) => {
    const re = new RegExp(`(?<![a-záéíóú])${nombre}\\s+(${NUMERO_CL})\\s+(${NUMERO_CL})(?![\\d.])`, "gi");
    for (const m of texto.matchAll(re)) {
      const utm = numeroChileno(m[1]);
      const uta = numeroChileno(m[2]);
      if (utm === null || uta === null) continue;
      if (utm < RANGO_UTM.min || utm > RANGO_UTM.max || Math.abs(uta - utm * 12) > 12) continue;
      puntos.push({ fecha: `${anio}-${String(i + 1).padStart(2, "0")}-01`, valor: utm });
      break;
    }
  });
  return puntos;
}

/** Una consulta (sin reintentos) a la tabla anual del SII. Nunca incluye datos sensibles. */
export async function consultarSerieSii(
  codigo: "uf" | "utm",
  anio: string,
  fetchFn: typeof fetch = fetch,
): Promise<PuntoSerie[]> {
  const url = `https://www.sii.cl/valores_y_fechas/${codigo}/${codigo}${anio}.htm`;
  let res: Response;
  try {
    res = await fetchFn(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_SII_MS) });
  } catch (e) {
    const nombre = e instanceof Error ? e.name : "";
    if (nombre === "TimeoutError" || nombre === "AbortError") {
      throw new Error(`sii.cl: ${codigo} (${anio}) no respondió en ${TIMEOUT_SII_MS / 1000} s`);
    }
    throw new Error(`sii.cl: ${codigo} (${anio}) → ${String(e)}`);
  }
  if (!res.ok) throw new Error(`sii.cl: ${codigo} (${anio}) → HTTP ${res.status}`);
  const html = await res.text();
  const puntos = codigo === "uf" ? parsearUfSii(html, anio) : parsearUtmSii(html, anio);
  if (puntos.length === 0) throw new Error(`sii.cl: ${codigo} (${anio}) → la página no trae valores que se puedan leer`);
  return puntos;
}
