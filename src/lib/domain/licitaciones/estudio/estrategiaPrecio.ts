/**
 * Estrategia de precio de una oferta.
 *
 * Responde la pregunta que decide una licitación: ¿a qué precio postulo para
 * ganar sin regalar el margen? Combina tres cosas que ninguna herramienta de
 * búsqueda de licitaciones tiene, porque necesitan el costo real de la
 * empresa:
 *   1. el costo propio de la obra (presupuesto + gastos generales),
 *   2. la pauta de evaluación de las bases (`pauta.ts`),
 *   3. cómo ofertan los demás (precios de rivales conocidos o la distribución
 *      histórica del organismo/rubro).
 *
 * No hay constantes inventadas: el piso de «oferta anormalmente baja», el
 * tope, el margen mínimo y la pauta los entrega quien estudia la licitación,
 * desde las bases. Las probabilidades son una simulación con semilla fija
 * (mismos datos → mismo resultado) y declaran sus supuestos.
 */
import { evaluarOfertas, type Oferta, type Pauta } from "./pauta";

export interface RivalConocido {
  id: string;
  nombre?: string;
  /** Valores por criterio, incluido el de precio. */
  valores: Record<string, number>;
}

export interface EntradaEstrategia {
  pauta: Pauta;
  /** Id del criterio de precio dentro de la pauta. */
  criterioPrecioId: string;
  /** Nuestros valores en los criterios que no son precio. */
  nuestrosValoresNoPrecio: Record<string, number>;
  /** Costo propio neto de la obra, sin utilidad (CD + GG + imprevistos). */
  costoPropio: number;
  /** Margen mínimo aceptable sobre el precio, en %. */
  margenMinimoPct: number;
  /** Presupuesto oficial neto, si las bases lo declaran. */
  presupuestoOficial?: number;
  /** Precio máximo admisible según las bases. */
  precioTope?: number;
  /** Umbral bajo el cual las bases tratan la oferta como anormalmente baja. */
  precioPisoAdmisible?: number;
  /** Ofertas de rivales conocidas o hipotéticas. */
  rivales?: RivalConocido[];
}

export interface EvaluacionPrecio {
  precio: number;
  margenMonto: number;
  /** Margen sobre el precio, en %. */
  margenPct: number;
  admisible: boolean;
  motivos: string[];
  total: number;
  lugar: number;
  /** Gana solo si es primero sin empate. */
  gana: boolean;
}

const ID_NUESTRA = "__nuestra__";

function ofertaNuestra(e: EntradaEstrategia, precio: number): Oferta {
  return { id: ID_NUESTRA, valores: { ...e.nuestrosValoresNoPrecio, [e.criterioPrecioId]: precio } };
}

export function evaluarPrecio(e: EntradaEstrategia, precio: number): EvaluacionPrecio {
  const motivos: string[] = [];
  if (e.precioTope !== undefined && precio > e.precioTope) motivos.push("Supera el precio máximo de las bases.");
  if (e.precioPisoAdmisible !== undefined && precio < e.precioPisoAdmisible)
    motivos.push("Queda bajo el umbral de oferta anormalmente baja de las bases.");
  const margenMonto = precio - e.costoPropio;
  const margenPct = precio > 0 ? (margenMonto / precio) * 100 : -Infinity;
  const ofertas: Oferta[] = [ofertaNuestra(e, precio), ...(e.rivales ?? []).map((r) => ({ id: r.id, valores: r.valores }))];
  const res = evaluarOfertas(e.pauta, ofertas);
  const mia = res[0];
  const empatadas = res.filter((r) => Math.abs(r.total - mia.total) < 1e-9).length;
  return {
    precio,
    margenMonto,
    margenPct,
    admisible: motivos.length === 0,
    motivos,
    total: mia.total,
    lugar: mia.lugar,
    gana: mia.lugar === 1 && empatadas === 1 && motivos.length === 0,
  };
}

/** Evalúa una grilla de precios entre `desde` y `hasta` (inclusive). */
export function barridoPrecio(e: EntradaEstrategia, desde: number, hasta: number, pasos = 40): EvaluacionPrecio[] {
  const n = Math.max(2, Math.floor(pasos));
  const out: EvaluacionPrecio[] = [];
  for (let i = 0; i < n; i++) out.push(evaluarPrecio(e, desde + ((hasta - desde) * i) / (n - 1)));
  return out;
}

export interface VentanaPrecio {
  /** Precio que deja exactamente el margen mínimo. */
  precioMinimoRentable: number;
  /** Mayor precio con el que aún se gana frente a los rivales dados. */
  precioMaximoGanador: number | null;
  /** Hay precio que gana y respeta el margen mínimo. */
  hayVentana: boolean;
  /** Margen (%) que queda si se postula al mayor precio ganador. */
  margenEnPrecioMaximoGanador: number | null;
  mensaje: string;
}

/**
 * Ventana de precio frente a rivales conocidos: entre el precio mínimo
 * rentable y el máximo con que aún se gana. Si el mayor precio ganador queda
 * bajo el mínimo rentable, no hay manera de ganar con el margen exigido.
 */
export function ventanaGanadora(e: EntradaEstrategia, pasos = 400): VentanaPrecio {
  const factor = 1 - e.margenMinimoPct / 100;
  const minRentable = factor > 0 ? e.costoPropio / factor : Infinity;
  const hasta = e.precioTope ?? e.presupuestoOficial ?? Math.max(minRentable * 1.5, e.costoPropio * 1.5);
  const desde = Math.max(1, Math.min(e.precioPisoAdmisible ?? e.costoPropio * 0.6, minRentable));
  let mejor: number | null = null;
  const g = barridoPrecio(e, desde, hasta, pasos);
  for (const x of g) if (x.gana) mejor = x.precio;
  const hayVentana = mejor !== null && mejor >= minRentable - 1e-6;
  const margenMax = mejor !== null ? ((mejor - e.costoPropio) / mejor) * 100 : null;
  let mensaje: string;
  if (mejor === null) mensaje = "Con los rivales dados no hay precio admisible que gane.";
  else if (!hayVentana)
    mensaje = "Para ganar habría que bajar del precio que deja el margen mínimo: no conviene postular a ese precio.";
  else mensaje = "Hay un rango de precios que gana y respeta el margen mínimo.";
  return {
    precioMinimoRentable: minRentable,
    precioMaximoGanador: mejor,
    hayVentana,
    margenEnPrecioMaximoGanador: margenMax,
    mensaje,
  };
}

// ── Simulación con la distribución histórica ────────────────────────────────

export interface DistribucionHistorica {
  /** Razón precio ofertado ÷ presupuesto oficial de cada oferta histórica comparable. */
  razonesPrecio: number[];
  /** Cantidad de oferentes de cada licitación histórica comparable. */
  nOferentes: number[];
  /**
   * Valores de los criterios que no son precio para un rival: rango en que
   * se asume que cae. Si falta un criterio, se asume que el rival iguala el
   * nuestro (supuesto neutro, declarado).
   */
  rangoNoPrecioRival?: Record<string, { min: number; max: number }>;
}

export interface OpcionesSimulacion {
  ensayos?: number;
  semilla?: number;
  desde?: number;
  hasta?: number;
  pasos?: number;
}

export interface PuntoSimulado {
  precio: number;
  probabilidadGanar: number;
  margenMonto: number;
  margenPct: number;
  /** Probabilidad de ganar × margen en CLP. */
  valorEsperado: number;
  respetaMargenMinimo: boolean;
  admisible: boolean;
}

export interface ResultadoSimulacion {
  puntos: PuntoSimulado[];
  /** Precio que maximiza el valor esperado respetando margen mínimo y admisibilidad. */
  mejor: PuntoSimulado | null;
  supuestos: string[];
  ensayos: number;
}

/** PRNG determinista (mulberry32). */
export function crearAleatorio(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const elegir = <T,>(xs: T[], r: () => number): T => xs[Math.min(xs.length - 1, Math.floor(r() * xs.length))];

export function simularProbabilidadGanar(
  e: EntradaEstrategia,
  hist: DistribucionHistorica,
  op: OpcionesSimulacion = {},
): ResultadoSimulacion {
  const supuestos: string[] = [];
  const base = e.presupuestoOficial;
  if (!base || !(base > 0)) {
    return { puntos: [], mejor: null, ensayos: 0, supuestos: ["Falta el presupuesto oficial: sin él no se puede escalar la distribución histórica."] };
  }
  if (hist.razonesPrecio.length === 0 || hist.nOferentes.length === 0) {
    return { puntos: [], mejor: null, ensayos: 0, supuestos: ["No hay licitaciones históricas comparables: no se puede estimar la probabilidad."] };
  }
  const ensayos = op.ensayos ?? 2000;
  const rnd = crearAleatorio(op.semilla ?? 20261108);
  const idsNoPrecio = e.pauta.criterios.filter((c) => c.id !== e.criterioPrecioId).map((c) => c.id);
  const sinRango = idsNoPrecio.filter((id) => !hist.rangoNoPrecioRival?.[id]);
  if (idsNoPrecio.length > 0 && sinRango.length > 0)
    supuestos.push("Los criterios que no son de precio se asumen iguales a los tuyos para los rivales (no hay datos históricos de esas notas).");
  supuestos.push(`Precios de rivales: muestra de ${hist.razonesPrecio.length} ofertas históricas comparables, escaladas al presupuesto oficial.`);
  supuestos.push(`Cantidad de rivales: muestra de ${hist.nOferentes.length} licitaciones comparables.`);

  // Mismos ensayos para todos los precios (números aleatorios comunes): la curva sale suave.
  const ensayosDatos = Array.from({ length: ensayos }, () => {
    const k = Math.max(0, elegir(hist.nOferentes, rnd) - 1);
    const rivales: Oferta[] = Array.from({ length: k }, (_, i) => {
      const valores: Record<string, number> = { [e.criterioPrecioId]: elegir(hist.razonesPrecio, rnd) * base };
      for (const id of idsNoPrecio) {
        const rg = hist.rangoNoPrecioRival?.[id];
        valores[id] = rg ? rg.min + (rg.max - rg.min) * rnd() : e.nuestrosValoresNoPrecio[id];
      }
      return { id: `r${i}`, valores };
    });
    return rivales;
  });

  const piso = e.precioPisoAdmisible ?? e.costoPropio;
  const desde = op.desde ?? piso;
  const hasta = op.hasta ?? e.precioTope ?? base;
  const n = Math.max(2, op.pasos ?? 40);
  const factor = 1 - e.margenMinimoPct / 100;
  const puntos: PuntoSimulado[] = [];
  for (let i = 0; i < n; i++) {
    const precio = desde + ((hasta - desde) * i) / (n - 1);
    const adm =
      (e.precioTope === undefined || precio <= e.precioTope) &&
      (e.precioPisoAdmisible === undefined || precio >= e.precioPisoAdmisible);
    let gana = 0;
    if (adm) {
      for (const rivales of ensayosDatos) {
        const ofertas: Oferta[] = [ofertaNuestra(e, precio), ...rivales];
        const res = evaluarOfertas(e.pauta, ofertas);
        const mia = res[0];
        const empatadas = res.filter((r) => Math.abs(r.total - mia.total) < 1e-9).length;
        if (mia.lugar === 1) gana += 1 / empatadas;
      }
    }
    const p = adm ? gana / ensayos : 0;
    const margenMonto = precio - e.costoPropio;
    puntos.push({
      precio,
      probabilidadGanar: p,
      margenMonto,
      margenPct: precio > 0 ? (margenMonto / precio) * 100 : -Infinity,
      valorEsperado: p * margenMonto,
      respetaMargenMinimo: factor > 0 && precio * factor >= e.costoPropio - 1e-6,
      admisible: adm,
    });
  }
  const candidatos = puntos.filter((x) => x.admisible && x.respetaMargenMinimo && x.margenMonto > 0);
  const mejor = candidatos.length ? candidatos.reduce((a, b) => (b.valorEsperado > a.valorEsperado ? b : a)) : null;
  return { puntos, mejor, supuestos, ensayos };
}
