/**
 * Inteligencia de mercado de licitaciones.
 *
 * Funciones puras sobre un conjunto de licitaciones históricas comparables
 * (mismo organismo o rubro). La fuente son los datos abiertos de ChileCompra
 * (procesos OCDS) o la API de Mercado Público; este módulo no los descarga:
 * recibe los registros y calcula. Todo número sale de los registros: si no hay
 * datos suficientes, lo dice en vez de estimar.
 */
import type { DistribucionHistorica } from "./estrategiaPrecio";

export interface OfertaHistorica {
  /** Identificador del oferente (RUT). */
  proveedor: string;
  nombre?: string;
  /** Precio ofertado neto, CLP. */
  precio: number;
  adjudicada: boolean;
}

export interface LicitacionHistorica {
  codigo: string;
  /** Nombre de la licitación, si la fuente lo informa. */
  nombre?: string;
  organismo: string;
  region?: string;
  /** Rubro o categoría de la licitación. */
  rubro?: string;
  /** Presupuesto oficial neto, CLP; ausente si las bases no lo publican. */
  presupuestoOficial?: number;
  /** ISO. */
  fechaAdjudicacion?: string;
  ofertas: OfertaHistorica[];
  /**
   * `true` cuando `ofertas` trae a todos los oferentes (actas de evaluación).
   * `false` cuando la fuente solo informa al adjudicatario (API de Mercado
   * Público): sirven para precio ganador, no para contar oferentes ni para la
   * distribución de todas las ofertas. Ausente = se asume `true` (compatibilidad).
   */
  ofertasCompletas?: boolean;
}

const completas = (l: LicitacionHistorica): boolean => l.ofertasCompletas !== false;

export interface FiltroHistorico {
  organismo?: string;
  rubro?: string;
  region?: string;
  /** Solo licitaciones adjudicadas desde esta fecha (ISO). */
  desde?: string;
  /** Presupuesto oficial mínimo / máximo, CLP (para comparar obras de tamaño parecido). */
  presupuestoMin?: number;
  presupuestoMax?: number;
}

export function filtrarHistorico(xs: LicitacionHistorica[], f: FiltroHistorico): LicitacionHistorica[] {
  return xs.filter(
    (x) =>
      (!f.organismo || x.organismo === f.organismo) &&
      (!f.rubro || x.rubro === f.rubro) &&
      (!f.region || x.region === f.region) &&
      (!f.desde || (x.fechaAdjudicacion !== undefined && x.fechaAdjudicacion >= f.desde)) &&
      (f.presupuestoMin === undefined || (x.presupuestoOficial !== undefined && x.presupuestoOficial >= f.presupuestoMin)) &&
      (f.presupuestoMax === undefined || (x.presupuestoOficial !== undefined && x.presupuestoOficial <= f.presupuestoMax)),
  );
}

/** Cuantil por interpolación lineal (q entre 0 y 1). Devuelve null sin datos. */
export function cuantil(valores: number[], q: number): number | null {
  const v = valores.filter(Number.isFinite).sort((a, b) => a - b);
  if (v.length === 0) return null;
  if (v.length === 1) return v[0];
  const pos = Math.min(1, Math.max(0, q)) * (v.length - 1);
  const i = Math.floor(pos);
  return v[i] + (v[Math.min(v.length - 1, i + 1)] - v[i]) * (pos - i);
}

export interface ResumenMercado {
  licitaciones: number;
  /** Con presupuesto oficial y al menos una oferta con precio. */
  conRazonDePrecio: number;
  /** Razón precio ÷ presupuesto oficial de todas las ofertas. */
  razonOfertas: { p10: number | null; p25: number | null; mediana: number | null; p75: number | null; p90: number | null };
  /** Razón de la oferta adjudicada. */
  razonAdjudicada: { p25: number | null; mediana: number | null; p75: number | null };
  oferentes: { promedio: number | null; mediana: number | null; unico: number };
  /** Proveedores que más ganan. */
  ganadoresFrecuentes: { proveedor: string; nombre?: string; adjudicaciones: number; participacion: number }[];
  /** Concentración: participación del proveedor que más gana. */
  concentracionTop1: number | null;
  advertencias: string[];
}

const NIVEL_MIN_DATOS = 10;

export function resumirMercado(xs: LicitacionHistorica[]): ResumenMercado {
  const advertencias: string[] = [];
  const razones: number[] = [];
  const razonesAdj: number[] = [];
  const nOf: number[] = [];
  const gan = new Map<string, { nombre?: string; n: number }>();
  let conRazon = 0;
  let adjudicadas = 0;
  let unico = 0;

  let soloGanadora = 0;
  for (const l of xs) {
    const of = l.ofertas.filter((o) => Number.isFinite(o.precio) && o.precio > 0);
    const todas = completas(l);
    if (!todas) soloGanadora++;
    if (todas && of.length > 0) nOf.push(of.length);
    if (todas && of.length === 1) unico++;
    const base = l.presupuestoOficial;
    if (base && base > 0 && of.length > 0) {
      conRazon++;
      for (const o of of) {
        if (todas) razones.push(o.precio / base);
        if (o.adjudicada) razonesAdj.push(o.precio / base);
      }
    }
    const g = l.ofertas.find((o) => o.adjudicada);
    if (g) {
      adjudicadas++;
      const prev = gan.get(g.proveedor);
      gan.set(g.proveedor, { nombre: g.nombre ?? prev?.nombre, n: (prev?.n ?? 0) + 1 });
    }
  }
  if (xs.length < NIVEL_MIN_DATOS)
    advertencias.push(`Solo ${xs.length} licitaciones comparables: las cifras son orientativas (se recomiendan al menos ${NIVEL_MIN_DATOS}).`);
  if (soloGanadora > 0)
    advertencias.push(
      `${soloGanadora} licitaciones traen solo al adjudicatario (la API pública no informa las demás ofertas): no entran en la cantidad de oferentes ni en la distribución de todas las ofertas.`,
    );
  if (xs.length > 0 && conRazon < xs.length)
    advertencias.push(`${xs.length - conRazon} licitaciones no publican presupuesto oficial o precios: no entran en las razones de precio.`);

  const ganadoresFrecuentes = [...gan.entries()]
    .map(([proveedor, v]) => ({ proveedor, nombre: v.nombre, adjudicaciones: v.n, participacion: adjudicadas ? v.n / adjudicadas : 0 }))
    .sort((a, b) => b.adjudicaciones - a.adjudicaciones)
    .slice(0, 10);

  return {
    licitaciones: xs.length,
    conRazonDePrecio: conRazon,
    razonOfertas: {
      p10: cuantil(razones, 0.1), p25: cuantil(razones, 0.25), mediana: cuantil(razones, 0.5),
      p75: cuantil(razones, 0.75), p90: cuantil(razones, 0.9),
    },
    razonAdjudicada: { p25: cuantil(razonesAdj, 0.25), mediana: cuantil(razonesAdj, 0.5), p75: cuantil(razonesAdj, 0.75) },
    oferentes: {
      promedio: nOf.length ? nOf.reduce((s, x) => s + x, 0) / nOf.length : null,
      mediana: cuantil(nOf, 0.5),
      unico,
    },
    ganadoresFrecuentes,
    concentracionTop1: ganadoresFrecuentes.length ? ganadoresFrecuentes[0].participacion : null,
    advertencias,
  };
}

/** Distribución lista para `simularProbabilidadGanar`. */
export function aDistribucionHistorica(xs: LicitacionHistorica[]): DistribucionHistorica {
  const razonesPrecio: number[] = [];
  const nOferentes: number[] = [];
  for (const l of xs) {
    if (!completas(l)) continue;
    const of = l.ofertas.filter((o) => Number.isFinite(o.precio) && o.precio > 0);
    if (of.length === 0) continue;
    nOferentes.push(of.length);
    if (l.presupuestoOficial && l.presupuestoOficial > 0) for (const o of of) razonesPrecio.push(o.precio / l.presupuestoOficial);
  }
  return { razonesPrecio, nOferentes };
}

export interface PerfilRival {
  proveedor: string;
  nombre?: string;
  participaciones: number;
  adjudicaciones: number;
  tasaExito: number;
  /** Razón mediana precio ÷ presupuesto cuando oferta. */
  razonMediana: number | null;
}

/** Cómo juega un competidor: cuánto participa, gana y a qué fracción del presupuesto ofrece. */
export function perfilRival(xs: LicitacionHistorica[], proveedor: string): PerfilRival {
  let part = 0;
  let adj = 0;
  let nombre: string | undefined;
  const razones: number[] = [];
  for (const l of xs) {
    const o = l.ofertas.find((x) => x.proveedor === proveedor);
    if (!o) continue;
    part++;
    nombre = nombre ?? o.nombre;
    if (o.adjudicada) adj++;
    if (l.presupuestoOficial && l.presupuestoOficial > 0 && o.precio > 0) razones.push(o.precio / l.presupuestoOficial);
  }
  return { proveedor, nombre, participaciones: part, adjudicaciones: adj, tasaExito: part ? adj / part : 0, razonMediana: cuantil(razones, 0.5) };
}

export interface PuntoCurvaGanadora {
  /** Razón precio ÷ presupuesto oficial que se ofertaría. */
  razon: number;
  /** Fracción de adjudicaciones históricas cuyo precio fue igual o mayor (0–1): a ese precio habría quedado por debajo. */
  probabilidad: number;
}

export interface CurvaPrecioGanador {
  /** Adjudicaciones con razón precio ÷ presupuesto calculable. */
  muestra: number;
  puntos: PuntoCurvaGanadora[];
  /** Cuantiles de la razón del precio ganador. */
  razonGanadora: { p10: number | null; p25: number | null; mediana: number | null; p75: number | null; p90: number | null };
  advertencias: string[];
}

/**
 * Curva «a qué razón de precio se ha ganado»: para cada razón ofertable, qué
 * fracción de las adjudicaciones históricas se hizo a un precio igual o mayor.
 *
 * Supuesto declarado: solo es una probabilidad de adjudicación si el precio es
 * el criterio dominante de la pauta (y se cumple lo demás); con otros criterios
 * pesados, úsese `simularProbabilidadGanar` con los rivales y la pauta reales.
 * No usa datos de quienes perdieron (la fuente no los informa).
 */
export function curvaPrecioGanador(xs: LicitacionHistorica[], razonMin = 0.7, razonMax = 1.05, paso = 0.01): CurvaPrecioGanador {
  const razones: number[] = [];
  for (const l of xs) {
    const g = l.ofertas.find((o) => o.adjudicada);
    if (g && l.presupuestoOficial && l.presupuestoOficial > 0 && g.precio > 0) razones.push(g.precio / l.presupuestoOficial);
  }
  const advertencias: string[] = [];
  if (razones.length === 0) {
    return { muestra: 0, puntos: [], razonGanadora: { p10: null, p25: null, mediana: null, p75: null, p90: null }, advertencias: ["No hay adjudicaciones con presupuesto oficial y precio: no se puede construir la curva."] };
  }
  if (razones.length < NIVEL_MIN_DATOS)
    advertencias.push(`Solo ${razones.length} adjudicaciones comparables: la curva es orientativa (se recomiendan al menos ${NIVEL_MIN_DATOS}).`);
  const puntos: PuntoCurvaGanadora[] = [];
  const n = Math.round((razonMax - razonMin) / paso);
  for (let i = 0; i <= n; i++) {
    const razon = Math.round((razonMin + i * paso) * 1e6) / 1e6;
    puntos.push({ razon, probabilidad: razones.filter((r) => r >= razon).length / razones.length });
  }
  return {
    muestra: razones.length,
    puntos,
    razonGanadora: { p10: cuantil(razones, 0.1), p25: cuantil(razones, 0.25), mediana: cuantil(razones, 0.5), p75: cuantil(razones, 0.75), p90: cuantil(razones, 0.9) },
    advertencias,
  };
}
