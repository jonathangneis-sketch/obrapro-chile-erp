/**
 * Scorecard de proveedores — evaluación por desempeño medido, no por opinión.
 *
 * ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
 * El módulo tenía una evaluación de proveedores de una sola dimensión: un
 * rating de 1 a 5 estrellas que alguien clickea a mano. Eso tiene dos
 * problemas que lo vuelven casi inútil para decidir una compra:
 *
 *   1. Es una opinión, no un dato. Nadie recuerda al calificar si aquel
 *      proveedor entregó tarde en marzo; se califica por la última impresión.
 *   2. No dice EN QUÉ es bueno o malo. Un 3/5 puede significar "carísimo pero
 *      cumple religiosamente" o "regalado pero nunca llega completo", y son
 *      decisiones opuestas según lo que la obra necesite esa semana.
 *
 * Este módulo calcula el desempeño desde las recepciones de OC que el sistema
 * YA registra: si el material llegó antes o después de la fecha comprometida,
 * y si llegó completo o parcial. Son hechos, con fecha, que nadie tiene que
 * recordar ni digitar.
 *
 * ── Cómo se combina con la evaluación manual ────────────────────────────────
 * La evaluación manual NO se elimina: hay dimensiones reales que ningún dato
 * captura (trato, disposición a resolver un problema en terreno, calidad
 * percibida del material). Se conserva como una dimensión más —"calidad"— y
 * pesa junto a las medidas. Lo que cambia es que ya no es la única.
 *
 * ── Por qué el score tiene un mínimo de evidencia ───────────────────────────
 * Un proveedor con una sola OC recibida a tiempo tendría 100% de cumplimiento,
 * y eso lo pondría por delante de otro con 50 entregas y 95%. El scorecard
 * expone `confiabilidad` para que la UI advierta cuándo el número todavía no
 * significa nada — es la diferencia entre un dato y una casualidad.
 */

/** Una recepción de OC ya ocurrida, en lo que importa para medir al proveedor. */
export interface RecepcionMedible {
  ocId: string;
  proveedorId: string;
  /** Fecha comprometida de entrega en la OC. */
  fechaComprometida: Date | null;
  /** Fecha en que efectivamente se recibió en bodega. */
  fechaRecepcion: Date | null;
  /** Suma de cantidades pedidas en la OC. */
  cantidadPedida: number;
  /** Suma de cantidades efectivamente recibidas. */
  cantidadRecibida: number;
  /** Monto neto de la OC, para ponderar por relevancia económica. */
  montoNeto?: number;
}

export interface MetricaScorecard {
  /** Identificador estable de la métrica, para la UI. */
  clave: "cumplimiento_plazo" | "completitud" | "calidad";
  etiqueta: string;
  /** 0–100. */
  valor: number;
  /** Peso con el que entra al score global. */
  peso: number;
  /** Cuántos hechos respaldan esta métrica. 0 = sin evidencia. */
  muestras: number;
  /** Texto corto explicando qué mide y de dónde sale. */
  descripcion: string;
}

export type NivelConfiabilidad = "sin_datos" | "preliminar" | "confiable";

export interface Scorecard {
  proveedorId: string;
  /** 0–100. Score global ponderado. */
  scoreGlobal: number;
  /** Equivalente en estrellas 0–5, para no romper la UI existente. */
  scoreEstrellas: number;
  metricas: MetricaScorecard[];
  /** Total de recepciones consideradas. */
  totalRecepciones: number;
  /** Entregas dentro de plazo / entregas con fecha comparable. */
  entregasATiempo: number;
  entregasConFechaComparable: number;
  /** Promedio de días de atraso (solo de las atrasadas). 0 si ninguna. */
  diasAtrasoPromedio: number;
  /** Peor atraso registrado, en días. */
  peorAtrasoDias: number;
  confiabilidad: NivelConfiabilidad;
  /** Resumen legible del desempeño, para mostrar bajo el nombre del proveedor. */
  resumen: string;
}

/**
 * Mínimo de recepciones para considerar el score representativo.
 *
 * Tres es el umbral clásico para dejar de hablar de anécdota: con 1 o 2
 * entregas cualquier porcentaje es 0%, 50% o 100%, valores que parecen
 * precisos y no lo son.
 */
export const MUESTRAS_MINIMAS_CONFIABLE = 3;

/**
 * Tolerancia de atraso, en días, antes de contar una entrega como incumplida.
 *
 * Un día de diferencia en una entrega de materiales de obra no es un
 * incumplimiento: es la logística normal (el camión llegó a las 8 de la
 * mañana del día siguiente). Contar eso como falla haría que ningún proveedor
 * real superara el 60% y volvería la métrica ruido.
 */
export const TOLERANCIA_ATRASO_DIAS = 1;

const PESOS: Record<MetricaScorecard["clave"], number> = {
  cumplimiento_plazo: 0.45,
  completitud: 0.35,
  calidad: 0.2,
};

const MS_POR_DIA = 86_400_000;

function esFecha(d: unknown): d is Date {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

function redondear(n: number, decimales = 1): number {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
}

/**
 * Calcula el scorecard de un proveedor a partir de sus recepciones.
 *
 * `evaluacionManual` es el rating 1–5 existente; si no hay ninguno, la
 * dimensión "calidad" se omite del ponderado en vez de asumir un valor —
 * inventar un 3/5 y ponderarlo al 20% distorsionaría el score de todos los
 * proveedores que nunca fueron calificados a mano.
 */
export function calcularScorecard(
  proveedorId: string,
  recepciones: RecepcionMedible[],
  evaluacionManual?: number,
): Scorecard {
  const propias = recepciones.filter((r) => r.proveedorId === proveedorId);

  // ── Cumplimiento de plazo ──────────────────────────────────────────────
  const conFechas = propias.filter(
    (r) => esFecha(r.fechaComprometida) && esFecha(r.fechaRecepcion),
  );
  let aTiempo = 0;
  let sumaAtraso = 0;
  let atrasadas = 0;
  let peorAtraso = 0;

  for (const r of conFechas) {
    const dias = Math.round(
      ((r.fechaRecepcion as Date).getTime() - (r.fechaComprometida as Date).getTime()) /
        MS_POR_DIA,
    );
    if (dias <= TOLERANCIA_ATRASO_DIAS) {
      aTiempo++;
    } else {
      atrasadas++;
      sumaAtraso += dias;
      if (dias > peorAtraso) peorAtraso = dias;
    }
  }

  const cumplimientoPlazo =
    conFechas.length > 0 ? (aTiempo / conFechas.length) * 100 : 0;

  // ── Completitud del despacho ───────────────────────────────────────────
  // Se mide sobre cantidades totales, no sobre "cuántas OC llegaron
  // completas": recibir 999 de 1.000 sacos no es lo mismo que recibir 1 de
  // 1.000, y contar ambas como "una OC incompleta" borraría esa diferencia.
  const conCantidades = propias.filter(
    (r) => Number.isFinite(r.cantidadPedida) && r.cantidadPedida > 0,
  );
  const totalPedido = conCantidades.reduce((a, r) => a + r.cantidadPedida, 0);
  const totalRecibido = conCantidades.reduce(
    (a, r) => a + Math.max(0, Math.min(r.cantidadRecibida || 0, r.cantidadPedida)),
    0,
  );
  const completitud = totalPedido > 0 ? (totalRecibido / totalPedido) * 100 : 0;

  // ── Calidad (evaluación manual) ────────────────────────────────────────
  const tieneManual =
    Number.isFinite(evaluacionManual) && (evaluacionManual as number) > 0;
  const calidad = tieneManual
    ? (Math.min(5, Math.max(0, evaluacionManual as number)) / 5) * 100
    : 0;

  const metricas: MetricaScorecard[] = [
    {
      clave: "cumplimiento_plazo",
      etiqueta: "Cumplimiento de plazo",
      valor: redondear(cumplimientoPlazo),
      peso: PESOS.cumplimiento_plazo,
      muestras: conFechas.length,
      descripcion: `Entregas recibidas dentro del plazo comprometido (tolerancia ${TOLERANCIA_ATRASO_DIAS} día).`,
    },
    {
      clave: "completitud",
      etiqueta: "Completitud del despacho",
      valor: redondear(completitud),
      peso: PESOS.completitud,
      muestras: conCantidades.length,
      descripcion: "Proporción de la cantidad pedida que efectivamente llegó.",
    },
    {
      clave: "calidad",
      etiqueta: "Calidad y servicio",
      valor: redondear(calidad),
      peso: PESOS.calidad,
      muestras: tieneManual ? 1 : 0,
      descripcion: "Evaluación manual del equipo (trato, resolución de problemas, calidad del material).",
    },
  ];

  // Solo entran al ponderado las métricas con evidencia; los pesos se
  // renormalizan sobre las que sí la tienen para que el score siga siendo
  // sobre 100 y no quede artificialmente bajo por falta de datos.
  const conEvidencia = metricas.filter((m) => m.muestras > 0);
  const pesoTotal = conEvidencia.reduce((a, m) => a + m.peso, 0);
  const scoreGlobal =
    pesoTotal > 0
      ? conEvidencia.reduce((a, m) => a + m.valor * m.peso, 0) / pesoTotal
      : 0;

  const confiabilidad: NivelConfiabilidad =
    propias.length === 0
      ? "sin_datos"
      : propias.length < MUESTRAS_MINIMAS_CONFIABLE
        ? "preliminar"
        : "confiable";

  return {
    proveedorId,
    scoreGlobal: redondear(scoreGlobal),
    scoreEstrellas: redondear((scoreGlobal / 100) * 5, 1),
    metricas,
    totalRecepciones: propias.length,
    entregasATiempo: aTiempo,
    entregasConFechaComparable: conFechas.length,
    diasAtrasoPromedio: atrasadas > 0 ? redondear(sumaAtraso / atrasadas) : 0,
    peorAtrasoDias: peorAtraso,
    confiabilidad,
    resumen: construirResumen(
      propias.length,
      confiabilidad,
      cumplimientoPlazo,
      completitud,
      conFechas.length,
      atrasadas > 0 ? sumaAtraso / atrasadas : 0,
    ),
  };
}

function construirResumen(
  totalRecepciones: number,
  confiabilidad: NivelConfiabilidad,
  cumplimiento: number,
  completitud: number,
  conFechas: number,
  atrasoPromedio: number,
): string {
  if (confiabilidad === "sin_datos") {
    return "Sin recepciones registradas — no hay desempeño que medir todavía.";
  }

  const partes: string[] = [];

  if (conFechas > 0) {
    partes.push(`${Math.round(cumplimiento)}% de entregas en plazo`);
    if (atrasoPromedio > 0) {
      partes.push(`atraso promedio de ${Math.round(atrasoPromedio)} días cuando falla`);
    }
  } else {
    partes.push("sin fechas comprometidas registradas para medir plazo");
  }

  partes.push(`${Math.round(completitud)}% de completitud`);

  const prefijo =
    confiabilidad === "preliminar"
      ? `Preliminar (solo ${totalRecepciones} recepción${totalRecepciones === 1 ? "" : "es"}): `
      : `Sobre ${totalRecepciones} recepciones: `;

  return prefijo + partes.join(", ") + ".";
}

/**
 * Calcula el scorecard de varios proveedores de una vez y los ordena de mejor
 * a peor, dejando al final a los que no tienen datos suficientes.
 *
 * Un proveedor sin datos NO se ordena como "el peor": se ordena aparte,
 * porque no tener historial no es lo mismo que tener mal historial, y
 * confundirlos condena a los proveedores nuevos a nunca ser elegidos.
 */
export function rankearProveedores(
  proveedores: { id: string; evaluacionManual?: number }[],
  recepciones: RecepcionMedible[],
): Scorecard[] {
  const scores = proveedores.map((p) =>
    calcularScorecard(p.id, recepciones, p.evaluacionManual),
  );

  return scores.sort((a, b) => {
    const aSinDatos = a.confiabilidad === "sin_datos";
    const bSinDatos = b.confiabilidad === "sin_datos";
    if (aSinDatos !== bSinDatos) return aSinDatos ? 1 : -1;
    return b.scoreGlobal - a.scoreGlobal;
  });
}
