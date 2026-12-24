/**
 * Guardado ANTICIPADO de la UF (y de la UTM del mes), para que una caída de la
 * fuente no deje un día sin dato.
 *
 * Por qué (alerta 9-dic-2026): mindicador.cl responde HTTP 500 / timeout casi a
 * diario y, si el cron falla un día, ese día no hay UF, justo la que necesita el
 * archivo legal de Previred. Pero la UF se publica con semanas de anticipación:
 * cuando la fuente funciona, el cron guarda también los días que vienen.
 *
 * Reglas:
 *  - Ventana: los días DESPUÉS de hoy, hasta el menor entre hoy + 35 días y el
 *    día 9 del mes siguiente (la UF oficial se publica hasta ese día; no se
 *    anticipa más allá).
 *  - Esquema: el mismo documento diario (`fecha`, `uf`, `utm`, `faltantes`,
 *    `fuente`, `fuentes`, `actualizadoEn`) más `anticipado: true`. Dólar, euro e
 *    IPC no se anticipan: quedan en `faltantes`.
 *  - UTM: el documento diario guarda `utm` junto a `uf` y los lectores
 *    (`getDelPeriodo`) devuelven `utm` sin ningún respaldo propio, así que un
 *    documento sin `utm` rompería el cálculo. Por eso un día SOLO se anticipa si
 *    la serie de UTM trae el valor de SU mes (no se arrastra el del mes
 *    anterior). Los días de un mes cuya UTM todavía no se publicó se omiten y la
 *    corrida siguiente los completa apenas la UTM aparezca en la serie.
 *  - Cordura: cada valor debe ser finito, > 0 y estar dentro de ±1,5 % del último
 *    valor OFICIAL conocido; si no, el día se descarta y se cuenta.
 *  - Nunca se pisa un documento oficial. Un documento anticipado sí se reemplaza
 *    (por el oficial, que lo hace el cron del día, o por una versión anticipada
 *    más nueva si la fuente cambió el valor).
 *  - Es NO crítico: quien lo llama atrapa cualquier error y solo lo anota.
 *
 * RELLENO DE HUECOS (`rellenarHuecos`): con la misma serie anual (sin llamadas
 * extra) completa los días pasados —desde el día 1 de hace 3 meses hasta ayer, a
 * lo más 125— que no tengan documento o no tengan UF y UTM válidas. Esos días
 * ya ocurrieron, así que el valor de la serie es el oficial y se guarda con
 * `anticipado: false`. Mismas reglas: cordura ±1,5 % (aquí contra el oficial más
 * cercano anterior), nunca pisa un oficial con UF y UTM válidas, una sola
 * lectura por rango y una sola escritura en lote, y NO crítico. Existe para que Previred, que exige la UF del
 * día exacto, no quede bloqueado por un hueco histórico.
 */
import { FieldPath } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import type { PuntoSerie } from "./fuentesIndicadores";

export const COL_INDICADORES = "indicadores_economicos_chile";
/** Máximo de días hacia adelante que se anticipan. */
export const DIAS_MAXIMO_ANTICIPO = 35;
/** La UF oficial se publica hasta el día 9 del mes siguiente. */
export const DIA_LIMITE_PUBLICACION = 9;
/** Distancia máxima (fracción) al último valor oficial conocido. */
export const TOLERANCIA_CORDURA = 0.015;

const MS_DIA = 24 * 60 * 60 * 1000;
const FUENTE_RELLENO = "mindicador.cl (Banco Central de Chile) — serie anual, relleno de hueco";
const FUENTE_ANTICIPADO = "mindicador.cl (Banco Central de Chile) — serie anual, anticipado";

const aISO = (ms: number) => new Date(ms).toISOString().split("T")[0];

/**
 * Días anticipables a partir de `hoy` (YYYY-MM-DD): (hoy, min(hoy + 35 días,
 * día 9 del mes siguiente)]. Vacía si `hoy` no es una fecha válida.
 */
export function ventanaAnticipada(hoy: string): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hoy);
  if (!m) return [];
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const base = Date.UTC(anio, mes - 1, dia);
  if (aISO(base) !== hoy) return [];
  // Date.UTC normaliza el mes 12 → enero del año siguiente.
  const limite = Math.min(base + DIAS_MAXIMO_ANTICIPO * MS_DIA, Date.UTC(anio, mes, DIA_LIMITE_PUBLICACION));
  const dias: string[] = [];
  for (let t = base + MS_DIA; t <= limite; t += MS_DIA) dias.push(aISO(t));
  return dias;
}

/** UTM por mes (YYYY-MM): la última entrada de cada mes de la serie. */
function utmDeCadaMes(serieUtm: PuntoSerie[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of [...serieUtm].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))) m.set(p.fecha.slice(0, 7), p.valor);
  return m;
}

/** Años (YYYY) que toca la ventana de `hoy`, incluido el de `hoy`. */
export function aniosDeVentana(hoy: string): string[] {
  return [...new Set([hoy, ...ventanaAnticipada(hoy)].map((d) => d.slice(0, 4)))];
}

/** ¿`valor` es finito, > 0 y está a ±tolerancia de la referencia oficial? Sin referencia, nunca. */
export function esValorCuerdo(valor: unknown, referencia: number | undefined, tolerancia = TOLERANCIA_CORDURA): boolean {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) return false;
  if (typeof referencia !== "number" || !Number.isFinite(referencia) || referencia <= 0) return false;
  return Math.abs(valor - referencia) / referencia <= tolerancia;
}

export interface ReferenciaOficial {
  uf?: number;
  utm?: number;
}

export interface DiaAnticipado {
  fecha: string;
  uf: number;
  utm: number;
}

export interface PlanAnticipado {
  dias: DiaAnticipado[];
  descartadosCordura: number;
  /** Días sin UF en la serie o sin UTM publicada para su mes. */
  sinDato: number;
  sinReferencia: boolean;
}

/**
 * Decide qué días se pueden anticipar, sin tocar Firestore. UF: el valor de ese
 * mismo día en la serie. UTM: el de su mes (entrada del mismo año-mes).
 */
export function planificarAnticipados(args: {
  hoy: string;
  serieUf: PuntoSerie[];
  serieUtm: PuntoSerie[];
  referencia: ReferenciaOficial;
}): PlanAnticipado {
  const { hoy, serieUf, serieUtm, referencia } = args;
  const ventana = ventanaAnticipada(hoy);
  const sinReferencia = !(referencia.uf && referencia.uf > 0) || !(referencia.utm && referencia.utm > 0);
  const plan: PlanAnticipado = { dias: [], descartadosCordura: 0, sinDato: 0, sinReferencia };
  if (sinReferencia) return plan;

  const ufPorDia = new Map(serieUf.map((p) => [p.fecha, p.valor]));
  const utmPorMes = utmDeCadaMes(serieUtm);

  for (const fecha of ventana) {
    const uf = ufPorDia.get(fecha);
    const utm = utmPorMes.get(fecha.slice(0, 7));
    if (uf === undefined || utm === undefined) {
      plan.sinDato++;
      continue;
    }
    if (!esValorCuerdo(uf, referencia.uf) || !esValorCuerdo(utm, referencia.utm)) {
      plan.descartadosCordura++;
      continue;
    }
    plan.dias.push({ fecha, uf, utm });
  }
  return plan;
}

export interface ResumenAnticipado {
  /** Días de la ventana (hoy, límite]; 0 si no hubo serie. */
  ventana: number;
  guardados: number;
  sinCambios: number;
  /** Días que ya tenían un documento oficial y no se tocaron. */
  oficialesRespetados: number;
  descartadosCordura: number;
  sinDato: number;
  /** Escrituras que fallaron (el resto siguió). */
  erroresEscritura: number;
  sinReferencia?: boolean;
  /** El guardado entero falló (fuente o Firestore); no tumba el cron. */
  error?: string;
}

/**
 * Guarda en Firestore los días planificados. Lee primero cada documento: un
 * oficial (anticipado distinto de true) no se toca; un anticipado igual al nuevo
 * tampoco (evita escrituras inútiles); el resto se crea o se reemplaza entero.
 */
export async function guardarAnticipados(args: {
  hoy: string;
  serieUf: PuntoSerie[];
  serieUtm: PuntoSerie[];
  referencia: ReferenciaOficial;
  ahoraISO?: string;
}): Promise<ResumenAnticipado> {
  const plan = planificarAnticipados(args);
  const resumen: ResumenAnticipado = {
    ventana: ventanaAnticipada(args.hoy).length,
    guardados: 0,
    sinCambios: 0,
    oficialesRespetados: 0,
    descartadosCordura: plan.descartadosCordura,
    sinDato: plan.sinDato,
    erroresEscritura: 0,
    ...(plan.sinReferencia ? { sinReferencia: true } : {}),
  };
  if (plan.dias.length === 0) return resumen;

  const col = adminDb().collection(COL_INDICADORES);
  const actuales = await Promise.all(plan.dias.map((d) => col.doc(d.fecha).get()));
  const ahoraISO = args.ahoraISO ?? new Date().toISOString();

  await Promise.all(
    plan.dias.map(async (d, i) => {
      const snap = actuales[i];
      const previo = snap.exists ? (snap.data() as { anticipado?: unknown; uf?: unknown; utm?: unknown } | undefined) : undefined;
      if (previo && previo.anticipado !== true) {
        resumen.oficialesRespetados++;
        return;
      }
      if (previo && previo.uf === d.uf && previo.utm === d.utm) {
        resumen.sinCambios++;
        return;
      }
      try {
        await col.doc(d.fecha).set({
          fecha: d.fecha,
          uf: d.uf,
          utm: d.utm,
          faltantes: ["usd", "eur", "ipc"],
          anticipado: true,
          fuente: FUENTE_ANTICIPADO,
          fuentes: { uf: "serie anual (mindicador.cl o sii.cl)", utm: "serie anual (mindicador.cl o sii.cl)" },
          actualizadoEn: ahoraISO,
        });
        resumen.guardados++;
      } catch (e) {
        console.error(`[indicadores/anticipado] no se pudo guardar ${d.fecha}:`, e);
        resumen.erroresEscritura++;
      }
    }),
  );
  return resumen;
}

// ── Relleno de huecos ────────────────────────────────────────────────────────

/** Máximo de días hacia atrás que revisa el relleno (3 meses completos + el mes en curso: ≤ 122). */
export const DIAS_MAXIMO_RELLENO = 125;
/** Meses completos hacia atrás desde los que se revisa (día 1 de hace 3 meses). */
const MESES_RELLENO = 3;
/** Días previos al rango que se leen solo para encontrar el oficial más cercano anterior. */
const DIAS_CONTEXTO_RELLENO = 7;
/** Tope de escrituras de un lote de Firestore. */
const MAX_LOTE = 500;

/**
 * Días a revisar: desde el día 1 de hace 3 meses hasta AYER (hoy no: lo captura
 * el flujo principal), como máximo los últimos 125. Vacía si `hoy` es inválida.
 */
export function diasDeRelleno(hoy: string): string[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hoy);
  if (!m || aISO(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) !== hoy) return [];
  const fin = Date.parse(`${hoy}T00:00:00Z`) - MS_DIA;
  const inicio = Math.max(Date.UTC(Number(m[1]), Number(m[2]) - 1 - MESES_RELLENO, 1), fin - (DIAS_MAXIMO_RELLENO - 1) * MS_DIA);
  const dias: string[] = [];
  for (let t = inicio; t <= fin; t += MS_DIA) dias.push(aISO(t));
  return dias;
}

export interface ResumenRelleno {
  /** Días revisados (rango del relleno). */
  revisados: number;
  rellenados: number;
  /** Días que ya tenían un oficial con UF y UTM válidas y no se tocaron. */
  oficialesRespetados: number;
  descartadosCordura: number;
  /** Días que la serie no cubre (sin UF del día o sin UTM de su mes). */
  sinDato: number;
  sinReferencia?: boolean;
  /** El relleno entero falló (serie, lectura o escritura); no tumba el cron. */
  error?: string;
}

interface DocDiaLeido {
  anticipado?: unknown;
  uf?: unknown;
  utm?: unknown;
  usd?: unknown;
  eur?: unknown;
  ipc?: unknown;
}

const positivo = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
const esOficialValido = (d: DocDiaLeido | null | undefined): d is DocDiaLeido =>
  !!d && d.anticipado !== true && positivo(d.uf) && positivo(d.utm);

/**
 * Completa los días pasados sin dato. Reglas en la cabecera del archivo.
 *
 * Referencia de cordura de cada día: el último valor oficial anterior (de
 * Firestore o recién rellenado). Si antes del rango no hay ninguno, se ancla en
 * el primer oficial válido del rango: los días anteriores a él se evalúan hacia
 * atrás, encadenados desde ese valor, y los posteriores hacia adelante. Sin
 * ningún oficial en el rango, se encadena hacia atrás desde `referenciaFallback`
 * (el valor de hoy), así la deriva normal de la UF en 4 meses no descarta días.
 *
 * Lectura: UNA consulta por rango de id de documento (los ids son YYYY-MM-DD).
 * Escritura: lotes de a lo más 500 (el rango máximo, 125 días, cabe en uno).
 */
export async function rellenarHuecos(args: {
  hoy: string;
  serieUf: PuntoSerie[];
  serieUtm: PuntoSerie[];
  referenciaFallback: ReferenciaOficial;
  ahoraISO?: string;
}): Promise<ResumenRelleno> {
  const dias = diasDeRelleno(args.hoy);
  const resumen: ResumenRelleno = { revisados: dias.length, rellenados: 0, oficialesRespetados: 0, descartadosCordura: 0, sinDato: 0 };
  if (dias.length === 0) return resumen;

  const contexto = Array.from({ length: DIAS_CONTEXTO_RELLENO }, (_, i) => aISO(Date.parse(`${dias[0]}T00:00:00Z`) - (DIAS_CONTEXTO_RELLENO - i) * MS_DIA));
  const col = adminDb().collection(COL_INDICADORES);
  const consulta = await col
    .where(FieldPath.documentId(), ">=", contexto[0])
    .where(FieldPath.documentId(), "<=", dias[dias.length - 1])
    .get();
  const docs = new Map<string, DocDiaLeido>();
  for (const d of consulta.docs) docs.set(d.id, (d.data() as DocDiaLeido | undefined) ?? {});

  const ufPorDia = new Map(args.serieUf.map((p) => [p.fecha, p.valor]));
  const utmPorMes = utmDeCadaMes(args.serieUtm);
  const ahoraISO = args.ahoraISO ?? new Date().toISOString();
  const escrituras: { fecha: string; datos: Record<string, unknown> }[] = [];
  let sinReferencia = false;

  type Ref = { uf: number; utm: number };
  /** Evalúa un día con la referencia dada y devuelve la referencia para el siguiente. */
  const procesar = (fecha: string, ref: Ref | null): Ref | null => {
    const previo = docs.get(fecha);
    if (esOficialValido(previo)) {
      resumen.oficialesRespetados++;
      return { uf: previo.uf as number, utm: previo.utm as number };
    }
    const uf = ufPorDia.get(fecha);
    const utm = utmPorMes.get(fecha.slice(0, 7));
    if (uf === undefined || utm === undefined) {
      resumen.sinDato++;
      return ref;
    }
    if (!ref) {
      sinReferencia = true;
      return ref;
    }
    if (!esValorCuerdo(uf, ref.uf) || !esValorCuerdo(utm, ref.utm)) {
      resumen.descartadosCordura++;
      return ref;
    }
    // Lo que el documento ya tenía (dólar, euro, IPC) se conserva: se escribe con merge.
    const faltantes = (["usd", "eur", "ipc"] as const).filter((c) => typeof previo?.[c] !== "number");
    escrituras.push({
      fecha,
      datos: {
        fecha,
        uf,
        utm,
        faltantes,
        anticipado: false,
        fuente: FUENTE_RELLENO,
        fuentes: { uf: "serie anual (mindicador.cl o sii.cl)", utm: "serie anual (mindicador.cl o sii.cl)" },
        actualizadoEn: ahoraISO,
      },
    });
    return { uf, utm };
  };

  // Oficial más cercano ANTERIOR al rango (los 7 días de contexto).
  let ref: Ref | null = null;
  for (const f of contexto) {
    const d = docs.get(f);
    if (esOficialValido(d)) ref = { uf: d.uf as number, utm: d.utm as number };
  }
  let desde = 0;
  if (!ref) {
    // Sin referencia previa: ancla en el primer oficial válido del rango (o en el valor de hoy).
    const ancla = dias.findIndex((f) => esOficialValido(docs.get(f)));
    const respaldo = args.referenciaFallback;
    const anclaRef: Ref | null =
      ancla >= 0
        ? { uf: docs.get(dias[ancla])!.uf as number, utm: docs.get(dias[ancla])!.utm as number }
        : positivo(respaldo.uf) && positivo(respaldo.utm)
          ? { uf: respaldo.uf, utm: respaldo.utm }
          : null;
    // Hacia atrás desde el ancla (o desde el último día si no hay ancla en el rango).
    let atras = anclaRef;
    for (let i = (ancla >= 0 ? ancla : dias.length) - 1; i >= 0; i--) atras = procesar(dias[i], atras);
    // Hacia adelante desde el ancla; sin ancla ya se evaluó todo.
    desde = ancla >= 0 ? ancla : dias.length;
    ref = ancla >= 0 ? anclaRef : null;
  }
  for (let i = desde; i < dias.length; i++) ref = procesar(dias[i], ref);
  if (sinReferencia) resumen.sinReferencia = true;

  for (let i = 0; i < escrituras.length; i += MAX_LOTE) {
    const lote = adminDb().batch();
    for (const e of escrituras.slice(i, i + MAX_LOTE)) lote.set(col.doc(e.fecha), e.datos, { merge: true });
    await lote.commit();
  }
  resumen.rellenados = escrituras.length;
  return resumen;
}
