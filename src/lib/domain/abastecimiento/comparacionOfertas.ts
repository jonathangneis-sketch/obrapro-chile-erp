/**
 * Comparación de ofertas de proveedores — motor de adjudicación.
 *
 * ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
 * Cotizar a tres proveedores es la práctica estándar de control interno en
 * compras, pero el valor no está en juntar los tres papeles: está en poder
 * responder, con evidencia, "¿por qué le compramos a este y no al otro?".
 *
 * Sin este motor, la comparación la hace una persona mirando tres correos, y
 * ocurre lo de siempre: se elige por precio a secas. Elegir solo por precio es
 * un error caro en obra, porque el proveedor barato que entrega en 20 días
 * cuando la partida arranca en 5 no es barato — es una obra detenida. Y el
 * proveedor con evaluación baja que despacha incompleto obliga a una segunda
 * compra de urgencia que borra el ahorro.
 *
 * Por eso el criterio por defecto es PONDERADO: precio, plazo y evaluación
 * histórica en un solo puntaje, con pesos explícitos y visibles.
 *
 * ── Por qué el resultado incluye la justificación ───────────────────────────
 * `comparar()` no devuelve solo un ganador: devuelve el ranking completo con
 * el puntaje de cada oferta y una explicación legible. Ese texto es el que se
 * guarda en `Cotizacion.justificacionAdjudicacion` y es lo que hace auditable
 * la decisión meses después, cuando nadie recuerda el contexto.
 *
 * ── Lo que este módulo NO hace ──────────────────────────────────────────────
 * No adjudica: no escribe en Firestore ni cambia estados. Solo calcula y
 * ordena. La adjudicación (que es una decisión humana con consecuencias
 * contractuales) la ejecuta el application service, y puede legítimamente
 * contradecir esta recomendación — para eso el modelo exige justificación
 * escrita cuando eso pasa.
 */

import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import type {
  OfertaProveedor,
  CriterioAdjudicacion,
} from "@/types/abastecimiento";

/**
 * Pesos del criterio ponderado. Suman 1.0.
 *
 * El precio pesa más que el resto porque sigue siendo la variable principal
 * de una compra, pero no lo suficiente como para ganar solo: una diferencia
 * de precio de 5% no compensa el doble de plazo de entrega.
 *
 * Son configurables por si una organización prioriza distinto (una obra con
 * multa por atraso pesa el plazo mucho más), pero el default está calibrado
 * para construcción: el plazo importa casi tanto como el precio.
 */
export interface PesosComparacion {
  precio: number;
  plazo: number;
  evaluacion: number;
}

export const PESOS_DEFAULT: PesosComparacion = {
  precio: 0.5,
  plazo: 0.3,
  evaluacion: 0.2,
};

/** Una oferta evaluada, con su puntaje desglosado. */
export interface OfertaEvaluada {
  proveedorId: string;
  proveedorNombre: string;
  total: number;
  plazoEntregaDias: number;
  /** 1 a 5. Sin calificar vale 3 solo para el puntaje: ver `sinCalificar`. */
  evaluacionProveedor: number;
  /** El proveedor no tiene evaluación previa: no mostrar el 3 como si fuera su historial. */
  sinCalificar: boolean;
  /** ¿Cotizó todos los ítems pedidos? Una oferta incompleta obliga a comprar el resto aparte. */
  completa: boolean;
  itemsNoDisponibles: number;
  /** 0–100. Qué tan buena es esta oferta en precio, relativo a las demás. */
  puntajePrecio: number;
  /** 0–100. Idem para plazo. */
  puntajePlazo: number;
  /** 0–100. Evaluación histórica del proveedor, normalizada. */
  puntajeEvaluacion: number;
  /** 0–100. Puntaje ponderado final. */
  puntajeTotal: number;
  /** Sobrecosto en pesos respecto de la oferta más barata. 0 para la más barata. */
  sobrecostoVsMinimo: number;
  /** Días adicionales respecto del plazo más corto ofertado. */
  diasExtraVsMinimo: number;
}

export interface ResultadoComparacion {
  /** Ofertas ordenadas de mejor a peor según el criterio aplicado. */
  ranking: OfertaEvaluada[];
  /** La oferta recomendada. `null` si no hay ofertas comparables. */
  recomendada: OfertaEvaluada | null;
  criterio: CriterioAdjudicacion;
  /** Diferencia entre la oferta más cara y la más barata, en pesos. */
  dispersionPrecio: number;
  /**
   * Ahorro respecto de comprar a la oferta más cara, si se sigue la
   * recomendación. Es el número que justifica haber cotizado.
   */
  ahorroVsMasCara: number;
  /** Explicación legible de por qué se recomienda esa oferta. */
  justificacion: string;
}

/**
 * Días que se suman a ambos lados del cociente de plazo para amortiguarlo.
 *
 * Sin este amortiguador, un plazo de 1 día contra uno de 3 daría 33/100 — un
 * castigo brutal por dos días de diferencia. Con K=7 (una semana, la unidad
 * real de planificación en obra) la misma diferencia da 80/100, y en cambio
 * 3 días contra 40 sigue dando 18/100. También evita la división por cero
 * cuando alguien oferta entrega inmediata (plazo 0).
 */
const AMORTIGUADOR_PLAZO_DIAS = 7;

/**
 * Puntaje 0–100 para variables donde "menos es mejor" (precio, plazo).
 *
 * ── Por qué razón y no normalización min-max ────────────────────────────────
 * La forma obvia sería min-max: `(max - valor) / (max - min) * 100`. Se probó
 * y produce una distorsión grave: reparte SIEMPRE el rango completo 0–100
 * entre las ofertas, sin importar si la diferencia real es del 3% o del 300%.
 *
 * Con dos ofertas de $970.000 y $1.000.000 —una diferencia de 3%, irrelevante
 * en una compra de obra— min-max le da 100 a una y 0 a la otra, y esos 50
 * puntos ponderados aplastan cualquier diferencia de plazo, por enorme que
 * sea. El resultado era que el sistema recomendaba ahorrar $30.000 a cambio
 * de 27 días de atraso.
 *
 * El cociente contra el mejor valor conserva la magnitud real: 3% de
 * diferencia de precio produce 3 puntos de diferencia, y 10 veces el plazo
 * produce una brecha grande. El puntaje deja de depender de quiénes más
 * cotizaron y pasa a depender de cuánto peores son de verdad.
 */
function puntajePorRazon(
  valor: number,
  mejor: number,
  amortiguador = 0,
): number {
  const v = valor + amortiguador;
  const m = mejor + amortiguador;
  if (v <= 0 || m <= 0) return 100;
  return Math.min(100, (m / v) * 100);
}

function redondear(n: number, decimales = 1): number {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
}

function formatearCLP(n: number): string {
  return "" + formatCLPCanonical(Math.round(n));
}

/**
 * ¿Hay material suficiente para comparar?
 *
 * Con una sola oferta no hay comparación posible — se puede adjudicar igual
 * (a veces solo responde un proveedor), pero la UI debe decir claramente que
 * NO se comparó, en vez de mostrar un "ganador" de una carrera de uno.
 */
export function hayCompetencia(ofertas: OfertaProveedor[]): boolean {
  return contarComparables(ofertas) >= 2;
}

function contarComparables(ofertas: OfertaProveedor[]): number {
  return ofertas.filter((o) => Number.isFinite(o.total) && o.total > 0).length;
}

/**
 * Compara ofertas y devuelve el ranking con recomendación justificada.
 *
 * Ofertas con `total <= 0` o no numérico se descartan (un proveedor que
 * responde "no cotizo" no debe ganar por tener el precio más bajo: cero).
 */
export function compararOfertas(
  ofertas: OfertaProveedor[],
  criterio: CriterioAdjudicacion = "ponderado",
  pesos: PesosComparacion = PESOS_DEFAULT,
): ResultadoComparacion {
  const validas = ofertas.filter(
    (o) => Number.isFinite(o.total) && o.total > 0,
  );

  if (validas.length === 0) {
    return {
      ranking: [],
      recomendada: null,
      criterio,
      dispersionPrecio: 0,
      ahorroVsMasCara: 0,
      justificacion: "No hay ofertas válidas para comparar.",
    };
  }

  const totales = validas.map((o) => o.total);
  const plazos = validas.map((o) =>
    Math.max(0, Number(o.plazoEntregaDias) || 0),
  );
  const minPrecio = Math.min(...totales);
  const maxPrecio = Math.max(...totales);
  const minPlazo = Math.min(...plazos);

  const evaluadas: OfertaEvaluada[] = validas.map((o) => {
    const plazo = Math.max(0, Number(o.plazoEntregaDias) || 0);
    // Sin evaluación previa el proveedor no se premia ni se castiga: se le
    // asigna el punto medio (3/5). Castigarlo con 0 haría imposible que un
    // proveedor nuevo gane nunca una licitación, y premiarlo con 5 sería
    // regalarle una reputación que no tiene.
    const sinCalificar = !Number.isFinite(o.evaluacionProveedor) || (o.evaluacionProveedor ?? 0) <= 0;
    const evaluacion = sinCalificar ? 3 : (o.evaluacionProveedor as number);
    const noDisponibles = o.items.filter((i) => i.noDisponible).length;

    const puntajePrecio = puntajePorRazon(o.total, minPrecio);
    const puntajePlazo = puntajePorRazon(
      plazo,
      minPlazo,
      AMORTIGUADOR_PLAZO_DIAS,
    );
    const puntajeEvaluacion = (Math.min(5, Math.max(0, evaluacion)) / 5) * 100;

    const puntajeTotal =
      puntajePrecio * pesos.precio +
      puntajePlazo * pesos.plazo +
      puntajeEvaluacion * pesos.evaluacion;

    return {
      proveedorId: o.proveedorId,
      proveedorNombre: o.proveedorNombre,
      total: o.total,
      plazoEntregaDias: plazo,
      evaluacionProveedor: evaluacion,
      sinCalificar,
      completa: noDisponibles === 0,
      itemsNoDisponibles: noDisponibles,
      puntajePrecio: redondear(puntajePrecio),
      puntajePlazo: redondear(puntajePlazo),
      puntajeEvaluacion: redondear(puntajeEvaluacion),
      puntajeTotal: redondear(puntajeTotal),
      sobrecostoVsMinimo: Math.round(o.total - minPrecio),
      diasExtraVsMinimo: plazo - minPlazo,
    };
  });

  const ranking = ordenarPorCriterio(evaluadas, criterio);
  const recomendada = ranking[0] ?? null;

  return {
    ranking,
    recomendada,
    criterio,
    dispersionPrecio: Math.round(maxPrecio - minPrecio),
    ahorroVsMasCara: recomendada
      ? Math.round(maxPrecio - recomendada.total)
      : 0,
    justificacion: construirJustificacion(
      recomendada,
      ranking,
      criterio,
      maxPrecio,
    ),
  };
}

function ordenarPorCriterio(
  evaluadas: OfertaEvaluada[],
  criterio: CriterioAdjudicacion,
): OfertaEvaluada[] {
  const copia = [...evaluadas];
  switch (criterio) {
    case "menor_precio":
      // Desempate por plazo: a igual precio, gana quien entrega antes.
      return copia.sort(
        (a, b) => a.total - b.total || a.plazoEntregaDias - b.plazoEntregaDias,
      );
    case "mejor_plazo":
      return copia.sort(
        (a, b) => a.plazoEntregaDias - b.plazoEntregaDias || a.total - b.total,
      );
    case "mejor_evaluacion":
      return copia.sort(
        (a, b) =>
          b.evaluacionProveedor - a.evaluacionProveedor || a.total - b.total,
      );
    case "ponderado":
    case "manual":
    default:
      // "manual" también se ordena por puntaje: la decisión humana puede
      // apartarse del ranking, pero el ranking se sigue mostrando como
      // contraste — es justamente lo que hace visible el apartarse.
      return copia.sort(
        (a, b) => b.puntajeTotal - a.puntajeTotal || a.total - b.total,
      );
  }
}

function construirJustificacion(
  recomendada: OfertaEvaluada | null,
  ranking: OfertaEvaluada[],
  criterio: CriterioAdjudicacion,
  maxPrecio: number,
): string {
  if (!recomendada) return "No hay ofertas válidas para comparar.";

  // Advertencia de oferta incompleta: aplica igual con una sola oferta que con
  // varias. De hecho es MÁS importante cuando hay una sola, porque no existe
  // otra oferta que pueda cubrir el saldo.
  const avisoIncompleta = recomendada.completa
    ? ""
    : ` ⚠ No cotizó ${recomendada.itemsNoDisponibles} ítem(s): el saldo requiere una compra aparte.`;

  if (ranking.length === 1) {
    return (
      `Única oferta recibida: ${recomendada.proveedorNombre} por ` +
      `${formatearCLP(recomendada.total)}, entrega en ${recomendada.plazoEntregaDias} días. ` +
      `No hubo competencia — no se pudo comparar precios.${avisoIncompleta}`
    );
  }

  const partes: string[] = [];
  const ahorro = maxPrecio - recomendada.total;

  if (recomendada.sobrecostoVsMinimo === 0) {
    partes.push(`es la oferta más barata (${formatearCLP(recomendada.total)})`);
  } else {
    partes.push(
      `cuesta ${formatearCLP(recomendada.sobrecostoVsMinimo)} más que la más barata`,
    );
  }

  if (recomendada.diasExtraVsMinimo === 0) {
    partes.push(
      `entrega en el menor plazo (${recomendada.plazoEntregaDias} días)`,
    );
  } else {
    partes.push(
      `entrega ${recomendada.diasExtraVsMinimo} días después que el más rápido`,
    );
  }

  partes.push(
    recomendada.sinCalificar
      ? "proveedor sin calificar (puntaje neutro)"
      : `evaluación histórica ${recomendada.evaluacionProveedor.toFixed(1)}/5`,
  );

  const criterioTxt =
    criterio === "ponderado"
      ? `puntaje ponderado ${recomendada.puntajeTotal}/100`
      : criterio === "menor_precio"
        ? "menor precio"
        : criterio === "mejor_plazo"
          ? "menor plazo"
          : criterio === "mejor_evaluacion"
            ? "mejor evaluación"
            : "decisión manual";

  return (
    `Recomendado ${recomendada.proveedorNombre} por ${criterioTxt}, ` +
    `entre ${ranking.length} ofertas: ${partes.join("; ")}. ` +
    `Ahorro vs. la oferta más cara: ${formatearCLP(ahorro)}.${avisoIncompleta}`
  );
}

/**
 * ¿La adjudicación elegida se aparta de la recomendación del sistema?
 *
 * Cuando devuelve true, el application service EXIGE justificación escrita.
 * Ese es el control anti-compra-dirigida: apartarse está permitido (a veces
 * hay razones que el sistema no conoce), pero nunca en silencio.
 */
export function requiereJustificacion(
  resultado: ResultadoComparacion,
  proveedorAdjudicadoId: string,
): boolean {
  if (!resultado.recomendada) return false;
  if (resultado.ranking.length < 2) return false;
  return resultado.recomendada.proveedorId !== proveedorAdjudicadoId;
}

/**
 * Recalcula el total de una oferta desde sus ítems.
 *
 * Nunca se confía en el `total` que venga del formulario, por la misma razón
 * que `calcularTotalesOC` recalcula los de la OC: un total que no cuadra con
 * las líneas invalida toda la comparación y, peor, la adjudicación.
 */
export function calcularTotalOferta(items: OfertaProveedor["items"]): number {
  return items.reduce((acc, it) => {
    if (it.noDisponible) return acc;
    const cantidad = Number(it.cantidadOfertada);
    const precio = Number(it.precioUnitario);
    if (!Number.isFinite(cantidad) || !Number.isFinite(precio)) return acc;
    return acc + Math.max(0, cantidad) * Math.max(0, precio);
  }, 0);
}
