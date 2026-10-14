/**
 * Cálculo DETERMINISTA del impacto de una penalidad (multa) contractual.
 *
 * El modelo solo EXTRAE los parámetros de la cláusula (monto base, tasa,
 * periodicidad, tope…); aquí el código calcula. Reglas de honestidad:
 *
 *  - Si la unidad (CLP / UF / UTM / USD) no está clara, el resultado es
 *    `unidad_no_determinada`: NO se supone que son pesos.
 *  - Si no se sabe si la tasa es porcentaje o "por mil", tampoco se supone.
 *  - Si falta un dato (p. ej. el monto del contrato), se calcula lo que se
 *    puede (porcentaje acumulado, días hasta el tope) y se dice qué falta.
 *  - Nunca se convierte entre unidades sin un valor de cambio explícito
 *    (`valoresUnidad`), y esa conversión se marca como referencial.
 */

export const UNIDADES_MONETARIAS = ["CLP", "UF", "UTM", "USD"] as const;
export type UnidadMonetaria = (typeof UNIDADES_MONETARIAS)[number];
/** Lo que el modelo puede declarar: una unidad real o que el texto no la deja clara. */
export type UnidadExtraida = UnidadMonetaria | "no_determinada";

export interface MontoExtraido {
  valor: number | null;
  unidad: UnidadExtraida;
  /** Cifra tal como está escrita en el documento. */
  texto: string;
}

export type ExpresionTasa = "porcentaje" | "por_mil" | "no_determinada";
export interface TasaExtraida {
  valor: number | null;
  expresadaEn: ExpresionTasa;
  texto: string;
}

export type ModalidadPenalidad = "tasa_sobre_base" | "monto_fijo_por_periodo" | "monto_unico";
export type BasePenalidad = "monto_contrato" | "monto_indicado" | "no_determinada";
export type Periodicidad = "diaria" | "semanal" | "mensual" | "por_evento" | "no_determinada";
export type TipoDias = "corridos" | "habiles" | "no_determinado";
export type CriterioFraccion = "periodo_o_fraccion" | "solo_completos" | "no_determinada";

export interface TopeExtraido {
  /** Tope como % de la base (p. ej. 10 = "hasta el 10 % del monto del contrato"). */
  porcentaje: number | null;
  /** Tope como monto absoluto. */
  monto: MontoExtraido | null;
  texto: string;
}

/** Parámetros de una cláusula de multa, tal como los extrae el modelo. */
export interface ParametroPenalidad {
  id: string;
  descripcion: string;
  modalidad: ModalidadPenalidad;
  base: BasePenalidad;
  /** Base explícita en la cláusula (cuando `base` es `monto_indicado`). */
  montoBase: MontoExtraido | null;
  tasa: TasaExtraida | null;
  /** Monto por período (o único) cuando la multa no es una tasa sobre una base. */
  montoPeriodo: MontoExtraido | null;
  periodicidad: Periodicidad;
  tipoDias: TipoDias;
  fraccion: CriterioFraccion;
  tope: TopeExtraido | null;
}

/** Datos del contrato que la cláusula puede referenciar ("% del monto del contrato"). */
export interface ContextoPenalidad {
  montoContrato: MontoExtraido | null;
  /** Plazo contractual en días (con su tipo) para expresar el tope como % del plazo. */
  plazoContractual: { dias: number; tipoDias: TipoDias } | null;
  /** Valores de cambio vigentes a la fecha de la revisión (CLP por unidad). Opcional. */
  valoresUnidad?: Partial<Record<Exclude<UnidadMonetaria, "CLP">, number>> | null;
  /** Días de atraso a simular. */
  escenariosDias?: readonly number[];
}

export const ESCENARIOS_DIAS_POR_DEFECTO: readonly number[] = [7, 15, 30, 60, 90];

export type EstadoImpacto =
  | "calculado"
  /** Se calculó solo lo que no depende del dato faltante (p. ej. % y días hasta el tope). */
  | "parcial"
  | "unidad_no_determinada"
  | "datos_insuficientes"
  | "datos_invalidos";

export interface EscenarioAtraso {
  diasAtraso: number;
  periodos: number;
  /** Multa acumulada como % de la base (null si no aplica a una tasa). */
  porcentaje: number | null;
  /** Multa acumulada en la unidad del contrato (null si no se puede calcular). */
  monto: number | null;
  topeAplicado: boolean;
  /** Referencial: solo si se entregó un valor de cambio para la unidad. */
  equivalenteCLP: number | null;
}

export interface ImpactoPenalidad {
  penalidadId: string;
  estado: EstadoImpacto;
  /** Supuestos, advertencias y datos que faltan. Siempre se muestran. */
  notas: string[];
  unidad: UnidadMonetaria | null;
  periodoDias: number | null;
  /** Días del tipo `tipoDias` de la cláusula. */
  tipoDias: TipoDias;
  /** % de la base por período (null si no es tasa). */
  porcentajePorPeriodo: number | null;
  montoPorPeriodo: number | null;
  /** Multa acumulada máxima en la unidad del contrato. */
  topeMonto: number | null;
  topePorcentaje: number | null;
  /** Atraso (en días) a partir del cual ya no crece la multa. */
  diasHastaTope: number | null;
  /** `diasHastaTope` como % del plazo contractual (solo si los tipos de días coinciden). */
  topeComoPorcentajePlazo: number | null;
  topeEquivalenteCLP: number | null;
  escenarios: EscenarioAtraso[];
}

const PERIODO_DIAS: Record<Periodicidad, number | null> = {
  diaria: 1,
  semanal: 7,
  mensual: 30,
  por_evento: null,
  no_determinada: null,
};

/** Redondeo por unidad: pesos enteros; UF/UTM/USD a 2 decimales. */
export function redondearMonto(valor: number, unidad: UnidadMonetaria | null): number {
  if (unidad === "CLP") return Math.round(valor);
  return Math.round(valor * 100) / 100;
}

const redondearPct = (v: number) => Math.round(v * 10_000) / 10_000;
const esNumeroPositivo = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** Convierte "por mil" a porcentaje (5 por mil = 0,5 %). */
export function tasaAPorcentaje(tasa: TasaExtraida | null): { porcentaje: number | null; motivo?: string } {
  if (!tasa || tasa.valor === null) return { porcentaje: null, motivo: "No se extrajo el valor de la tasa." };
  if (!esNumeroPositivo(tasa.valor)) return { porcentaje: null, motivo: "La tasa extraída no es un número positivo." };
  if (tasa.expresadaEn === "porcentaje") return { porcentaje: tasa.valor };
  if (tasa.expresadaEn === "por_mil") return { porcentaje: tasa.valor / 10 };
  return { porcentaje: null, motivo: "No se indica si la tasa es porcentaje o por mil." };
}

interface Plan {
  /** Monto base (o monto por período) con su unidad. */
  base: { valor: number; unidad: UnidadExtraida } | null;
}

function equivalenteCLP(
  monto: number | null,
  unidad: UnidadMonetaria | null,
  valores: ContextoPenalidad["valoresUnidad"],
): number | null {
  if (monto === null || unidad === null) return null;
  if (unidad === "CLP") return Math.round(monto);
  const v = valores?.[unidad];
  return esNumeroPositivo(v) ? Math.round(monto * v) : null;
}

/** Plantilla de resultado vacío. */
function vacio(p: ParametroPenalidad, estado: EstadoImpacto, notas: string[]): ImpactoPenalidad {
  return {
    penalidadId: p.id,
    estado,
    notas,
    unidad: null,
    periodoDias: PERIODO_DIAS[p.periodicidad],
    tipoDias: p.tipoDias,
    porcentajePorPeriodo: null,
    montoPorPeriodo: null,
    topeMonto: null,
    topePorcentaje: null,
    diasHastaTope: null,
    topeComoPorcentajePlazo: null,
    topeEquivalenteCLP: null,
    escenarios: [],
  };
}

/** Períodos que se cobran para `dias` de atraso. */
export function periodosCobrados(dias: number, periodoDias: number, fraccion: CriterioFraccion): number {
  if (!(dias > 0)) return 0;
  if (periodoDias === 1) return Math.floor(dias);
  return fraccion === "solo_completos" ? Math.floor(dias / periodoDias) : Math.ceil(dias / periodoDias);
}

/**
 * Calcula el impacto de UNA penalidad. Función pura: mismas entradas, misma
 * salida; no consulta nada fuera de lo recibido.
 */
export function calcularImpactoPenalidad(
  p: ParametroPenalidad,
  contexto: ContextoPenalidad,
): ImpactoPenalidad {
  const notas: string[] = [];
  const periodoDias = PERIODO_DIAS[p.periodicidad];
  const escenariosDias = (contexto.escenariosDias ?? ESCENARIOS_DIAS_POR_DEFECTO).filter(
    (d) => Number.isFinite(d) && d > 0,
  );

  // ── Multa única (no depende de los días de atraso) ────────────────────────
  if (p.modalidad === "monto_unico") {
    return calcularUnica(p, contexto, notas);
  }

  if (p.periodicidad === "no_determinada" || periodoDias === null) {
    return vacio(p, "datos_insuficientes", [
      p.periodicidad === "por_evento"
        ? "La multa se declara por evento pero se trató como acumulable por tiempo: revise la cláusula."
        : "No se indica cada cuánto se aplica la multa (diaria, semanal, mensual).",
    ]);
  }

  // ── Qué se multiplica por período ─────────────────────────────────────────
  let porcentajePorPeriodo: number | null = null;
  let plan: Plan = { base: null };
  let unidadIndeterminada = false;

  if (p.modalidad === "tasa_sobre_base") {
    const t = tasaAPorcentaje(p.tasa);
    if (t.porcentaje === null) {
      const sinExpresion = p.tasa?.valor != null && p.tasa.expresadaEn === "no_determinada";
      return vacio(p, sinExpresion ? "unidad_no_determinada" : "datos_invalidos", [
        t.motivo ?? "Tasa no válida.",
        ...(sinExpresion ? ["No se calcula: confundir % con por mil cambia la multa por un factor de 10."] : []),
      ]);
    }
    if (t.porcentaje > 100) {
      return vacio(p, "datos_invalidos", [`La tasa por período (${t.porcentaje} %) supera el 100 % de la base.`]);
    }
    porcentajePorPeriodo = t.porcentaje;

    // Base
    if (p.base === "monto_contrato") {
      const mc = contexto.montoContrato;
      if (mc && esNumeroPositivo(mc.valor)) plan = { base: { valor: mc.valor, unidad: mc.unidad } };
      else notas.push("Falta el monto del contrato: solo se calcula en porcentaje y días.");
    } else if (p.base === "monto_indicado") {
      if (p.montoBase && esNumeroPositivo(p.montoBase.valor)) {
        plan = { base: { valor: p.montoBase.valor, unidad: p.montoBase.unidad } };
      } else notas.push("La cláusula indica un monto base pero no se pudo extraer: solo se calcula en porcentaje y días.");
    } else {
      notas.push("No se determina sobre qué monto se aplica la tasa: solo se calcula en porcentaje y días.");
    }
  } else {
    // monto_fijo_por_periodo
    const m = p.montoPeriodo;
    if (!m || !esNumeroPositivo(m.valor)) {
      return vacio(p, "datos_invalidos", ["No se extrajo un monto por período válido."]);
    }
    plan = { base: { valor: m.valor, unidad: m.unidad } };
  }

  // ── Unidad ────────────────────────────────────────────────────────────────
  let unidad: UnidadMonetaria | null = null;
  if (plan.base) {
    if (plan.base.unidad === "no_determinada") {
      unidadIndeterminada = true;
      notas.push("Unidad no determinada: el texto no deja claro si el monto está en CLP, UF, UTM u otra. No se asume.");
    } else unidad = plan.base.unidad;
  }

  // ── Tope ──────────────────────────────────────────────────────────────────
  // Se expresa en % de la base y/o en monto; si hay ambos rige el MENOR.
  let topePorcentaje: number | null = null;
  let topeMonto: number | null = null;
  const baseValor = plan.base?.valor ?? null;
  const modalidadTasa = p.modalidad === "tasa_sobre_base";

  if (p.tope) {
    if (p.tope.porcentaje !== null) {
      if (!esNumeroPositivo(p.tope.porcentaje) || p.tope.porcentaje > 100) {
        notas.push("El tope en porcentaje extraído no es válido (debe estar entre 0 y 100): se ignora.");
      } else if (modalidadTasa) {
        topePorcentaje = p.tope.porcentaje;
      } else {
        // Multa de monto fijo: el % del tope se refiere al monto del contrato.
        const mc = contexto.montoContrato;
        if (mc && esNumeroPositivo(mc.valor) && mc.unidad !== "no_determinada" && mc.unidad === unidad) {
          topeMonto = (mc.valor * p.tope.porcentaje) / 100;
        } else {
          notas.push("El tope se da en % del monto del contrato, pero no se puede expresar en la unidad de la multa: no se aplica.");
        }
      }
    }
    if (p.tope.monto) {
      const tm = p.tope.monto;
      if (!esNumeroPositivo(tm.valor)) {
        notas.push("El tope en monto extraído no es válido: se ignora.");
      } else if (tm.unidad === "no_determinada") {
        unidadIndeterminada = true;
        notas.push("El tope en monto no indica su unidad (CLP, UF…): no se asume ni se aplica.");
      } else if (unidad !== null && tm.unidad === unidad) {
        topeMonto = topeMonto === null ? tm.valor : Math.min(topeMonto, tm.valor);
      } else if (unidad !== null) {
        notas.push(`El tope está en ${tm.unidad} y la multa en ${unidad}: no se pueden comparar sin un valor de cambio; el tope no se aplica.`);
      } else {
        notas.push("El tope en monto no se aplica porque no se conoce la unidad de la multa.");
      }
    }
  } else {
    notas.push("La cláusula no declara tope: la multa crece sin límite con el atraso.");
  }

  // ── Cálculo por período ───────────────────────────────────────────────────
  let montoPorPeriodo: number | null = null;
  if (modalidadTasa) {
    if (baseValor !== null && unidad !== null && porcentajePorPeriodo !== null) {
      montoPorPeriodo = (baseValor * porcentajePorPeriodo) / 100;
    }
  } else if (baseValor !== null && unidad !== null) {
    montoPorPeriodo = baseValor;
  }
  if (topePorcentaje !== null && baseValor !== null && unidad !== null) {
    const tp = (baseValor * topePorcentaje) / 100;
    topeMonto = topeMonto === null ? tp : Math.min(topeMonto, tp);
  }

  // Tope efectivo en % (para el cálculo sin monto) — solo para tasas.
  const topePctEfectivo =
    modalidadTasa
      ? topeMonto !== null && baseValor !== null
        ? Math.min(topePorcentaje ?? Infinity, (topeMonto / baseValor) * 100)
        : topePorcentaje
      : null;

  // ── Días hasta el tope ────────────────────────────────────────────────────
  let periodosHastaTope: number | null = null;
  if (modalidadTasa && topePctEfectivo !== null && porcentajePorPeriodo !== null) {
    periodosHastaTope = Math.ceil(topePctEfectivo / porcentajePorPeriodo - 1e-9);
  } else if (!modalidadTasa && topeMonto !== null && montoPorPeriodo !== null) {
    periodosHastaTope = Math.ceil(topeMonto / montoPorPeriodo - 1e-9);
  }
  if (periodosHastaTope !== null && periodosHastaTope < 1) periodosHastaTope = 1;
  const diasHastaTope = periodosHastaTope !== null ? periodosHastaTope * periodoDias : null;

  // % del plazo contractual
  let topeComoPorcentajePlazo: number | null = null;
  if (diasHastaTope !== null && contexto.plazoContractual) {
    const pc = contexto.plazoContractual;
    if (esNumeroPositivo(pc.dias) && pc.tipoDias !== "no_determinado" && p.tipoDias !== "no_determinado" && pc.tipoDias === p.tipoDias) {
      topeComoPorcentajePlazo = redondearPct((diasHastaTope / pc.dias) * 100);
    } else if (esNumeroPositivo(pc.dias)) {
      notas.push("No se compara el tope con el plazo contractual: los días (corridos / hábiles) no coinciden o no están claros.");
    }
  }

  if (p.tipoDias === "no_determinado") {
    notas.push("No se indica si los días son corridos o hábiles.");
  }
  if (periodoDias > 1 && p.fraccion === "no_determinada") {
    notas.push("No se indica si se cobra por período completo o fracción: se estimó con período o fracción (cifra conservadora, la más alta).");
  }

  // ── Escenarios ────────────────────────────────────────────────────────────
  const escenarios: EscenarioAtraso[] = escenariosDias.map((dias) => {
    const periodos = periodosCobrados(dias, periodoDias, p.fraccion);
    const topeAplicado = periodosHastaTope !== null && periodos >= periodosHastaTope;

    let porcentaje: number | null = null;
    if (modalidadTasa && porcentajePorPeriodo !== null) {
      const bruto = porcentajePorPeriodo * periodos;
      porcentaje = redondearPct(topePctEfectivo !== null ? Math.min(bruto, topePctEfectivo) : bruto);
    }
    let monto: number | null = null;
    if (montoPorPeriodo !== null && unidad !== null) {
      const bruto = montoPorPeriodo * periodos;
      monto = redondearMonto(topeMonto !== null ? Math.min(bruto, topeMonto) : bruto, unidad);
    }
    return {
      diasAtraso: dias,
      periodos,
      porcentaje,
      monto,
      topeAplicado,
      equivalenteCLP: equivalenteCLP(monto, unidad, contexto.valoresUnidad),
    };
  });

  // ── Estado ────────────────────────────────────────────────────────────────
  let estado: EstadoImpacto;
  if (montoPorPeriodo !== null) estado = unidadIndeterminada ? "parcial" : "calculado";
  else if (unidadIndeterminada) estado = "unidad_no_determinada";
  else estado = modalidadTasa ? "parcial" : "datos_insuficientes";

  const tope = topeMonto !== null && unidad !== null ? redondearMonto(topeMonto, unidad) : null;
  return {
    penalidadId: p.id,
    estado,
    notas,
    unidad,
    periodoDias,
    tipoDias: p.tipoDias,
    porcentajePorPeriodo: porcentajePorPeriodo !== null ? redondearPct(porcentajePorPeriodo) : null,
    montoPorPeriodo: montoPorPeriodo !== null && unidad !== null ? redondearMonto(montoPorPeriodo, unidad) : null,
    topeMonto: tope,
    topePorcentaje: topePctEfectivo !== null ? redondearPct(topePctEfectivo) : null,
    diasHastaTope,
    topeComoPorcentajePlazo,
    topeEquivalenteCLP: equivalenteCLP(tope, unidad, contexto.valoresUnidad),
    escenarios,
  };
}

function calcularUnica(p: ParametroPenalidad, contexto: ContextoPenalidad, notas: string[]): ImpactoPenalidad {
  let monto: number | null = null;
  let unidad: UnidadMonetaria | null = null;
  let porcentaje: number | null = null;
  let indeterminada = false;

  if (p.tasa) {
    const t = tasaAPorcentaje(p.tasa);
    if (t.porcentaje === null) {
      const sinExpresion = p.tasa.valor != null && p.tasa.expresadaEn === "no_determinada";
      return vacio(p, sinExpresion ? "unidad_no_determinada" : "datos_invalidos", [t.motivo ?? "Tasa no válida."]);
    }
    if (t.porcentaje > 100) return vacio(p, "datos_invalidos", [`La tasa (${t.porcentaje} %) supera el 100 % de la base.`]);
    porcentaje = t.porcentaje;
    const base =
      p.base === "monto_contrato" ? contexto.montoContrato : p.base === "monto_indicado" ? p.montoBase : null;
    if (base && esNumeroPositivo(base.valor)) {
      if (base.unidad === "no_determinada") {
        indeterminada = true;
        notas.push("Unidad no determinada: el texto no deja claro la unidad de la base. No se asume.");
      } else {
        unidad = base.unidad;
        monto = (base.valor * porcentaje) / 100;
      }
    } else notas.push("Falta la base de la multa: solo se informa el porcentaje.");
  } else if (p.montoPeriodo && esNumeroPositivo(p.montoPeriodo.valor)) {
    if (p.montoPeriodo.unidad === "no_determinada") {
      indeterminada = true;
      notas.push("Unidad no determinada: el texto no deja claro la unidad del monto. No se asume.");
    } else {
      unidad = p.montoPeriodo.unidad;
      monto = p.montoPeriodo.valor;
    }
  } else {
    return vacio(p, "datos_invalidos", ["No se extrajo ni una tasa ni un monto para la multa única."]);
  }

  const redondeado = monto !== null && unidad !== null ? redondearMonto(monto, unidad) : null;
  return {
    penalidadId: p.id,
    estado: redondeado !== null ? "calculado" : indeterminada ? "unidad_no_determinada" : "parcial",
    notas,
    unidad,
    periodoDias: null,
    tipoDias: p.tipoDias,
    porcentajePorPeriodo: porcentaje !== null ? redondearPct(porcentaje) : null,
    montoPorPeriodo: redondeado,
    topeMonto: redondeado,
    topePorcentaje: porcentaje !== null ? redondearPct(porcentaje) : null,
    diasHastaTope: null,
    topeComoPorcentajePlazo: null,
    topeEquivalenteCLP: equivalenteCLP(redondeado, unidad, contexto.valoresUnidad),
    escenarios: [],
  };
}
