/**
 * OBRAPRO CHILE — DOMINIO ECONÓMICO · Costos indirectos y gastos generales
 *
 * Son dos cosas distintas y se presupuestan por separado:
 *
 *   COSTO DIRECTO (CD)
 *     Lo que queda incorporado en cada partida (APU: materiales, mano de obra
 *     con leyes sociales, equipos, subcontratos).
 *   + COSTOS INDIRECTOS DE OBRA (CI)
 *     Costos de ESTA obra que no se pueden cargar a una partida: dirección y
 *     supervisión en terreno, instalación de faenas, consumos, equipos
 *     generales, vigilancia, ensayos, aseo. Dependen del PLAZO.
 *   = COSTO DE OBRA (CD + CI)
 *   + GASTOS GENERALES (GG)
 *     Costos de la EMPRESA que se asignan a la obra: oficina central y
 *     administración, y garantías, seguros y costos financieros del contrato.
 *   + IMPREVISTOS + UTILIDAD
 *   = PRECIO NETO  → + IVA (DL 825) → TOTAL
 *
 * Por qué itemizado y no un % fijo sobre el CD: los costos de terreno se
 * pagan por MES (un administrador de obra cuesta lo mismo si la obra vale 300
 * o 900 millones); un % sobre el CD subestima las obras largas y sobreestima
 * las cortas. Cada línea declara cómo se calcula:
 *
 *   mensual : monto mensual × cantidad × meses × dedicación
 *   global  : monto × cantidad (una vez: instalación de faena, aseo final…)
 *   pct_cd  : % del costo directo (cuando la empresa lo estima así)
 *
 * ObraPro NO trae montos ni porcentajes por defecto: ningún texto normativo
 * chileno los fija (la NCh 1156 solo ordena partidas). La plantilla trae las
 * líneas típicas en blanco para que la empresa ponga sus costos reales.
 *
 * Funciones PURAS: sin I/O, deterministas, testeables.
 */

export type CategoriaNoDirecta = "costos_indirectos" | "gastos_generales";

export type GrupoDesglose =
  | "indirectos_obra"
  | "gg_oficina_central"
  | "gg_garantias_seguros";

export const GRUPOS_DESGLOSE: readonly GrupoDesglose[] = [
  "indirectos_obra",
  "gg_oficina_central",
  "gg_garantias_seguros",
] as const;

export const CATEGORIA_DE_GRUPO: Record<GrupoDesglose, CategoriaNoDirecta> = {
  indirectos_obra: "costos_indirectos",
  gg_oficina_central: "gastos_generales",
  gg_garantias_seguros: "gastos_generales",
};

export const ETIQUETA_CATEGORIA: Record<CategoriaNoDirecta, string> = {
  costos_indirectos: "Costos indirectos de obra",
  gastos_generales: "Gastos generales de la empresa",
};

export const ETIQUETA_GRUPO: Record<GrupoDesglose, string> = {
  indirectos_obra: "Costos indirectos de obra",
  gg_oficina_central: "Oficina central y administración",
  gg_garantias_seguros: "Garantías, seguros y costos financieros",
};

export const DESCRIPCION_GRUPO: Record<GrupoDesglose, string> = {
  indirectos_obra:
    "Costos de esta obra que no se cargan a una partida: dirección y supervisión en terreno, instalación de faenas, consumos, equipos generales, vigilancia y ensayos. Dependen del plazo.",
  gg_oficina_central:
    "La parte de los costos fijos de la empresa (gerencia, administración, oficina técnica central, contabilidad) que se asigna a esta obra.",
  gg_garantias_seguros:
    "Boletas de garantía, pólizas y costos financieros que exige el contrato.",
};

export type ModoLinea = "mensual" | "global" | "pct_cd";

export const ETIQUETA_MODO: Record<ModoLinea, string> = {
  mensual: "Mensual × plazo",
  global: "Monto global",
  pct_cd: "% del costo directo",
};

export interface LineaDesglose {
  id: string;
  grupo: GrupoDesglose;
  descripcion: string;
  modo: ModoLinea;
  /** mensual: costo por mes y por unidad · global: monto por unidad (CLP neto). */
  monto?: number;
  /** Unidades (personas, contenedores, equipos). Por defecto 1. */
  cantidad?: number;
  /** mensual: meses de permanencia. Se precarga con el plazo de la obra. */
  meses?: number;
  /** mensual: dedicación a esta obra, 0–100 %. Por defecto 100. */
  dedicacionPct?: number;
  /** pct_cd: porcentaje sobre el costo directo, 0–100. */
  pct?: number;
  notas?: string;
}

export interface LineaDesgloseCalculada extends LineaDesglose {
  /** Monto resultante en CLP (redondeado). */
  total: number;
  /** Motivo por el que la línea no se pudo calcular (queda en 0). */
  aviso?: string;
}

export interface SubtotalGrupo {
  grupo: GrupoDesglose;
  total: number;
  /** % sobre el costo directo (0 si CD = 0). */
  pctSobreCD: number;
  lineas: LineaDesgloseCalculada[];
}

export interface SubtotalCategoria {
  total: number;
  pctSobreCD: number;
  grupos: SubtotalGrupo[];
}

export interface ResultadoDesglose {
  costosIndirectos: SubtotalCategoria;
  gastosGenerales: SubtotalCategoria;
  /** Líneas que quedaron en 0 por datos faltantes (no se inventan). */
  avisos: string[];
}

const esNumero = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

/** Valida una línea. Devuelve el motivo del error o null. */
export function errorLineaDesglose(l: LineaDesglose): string | null {
  const nombre = l.descripcion?.trim() || "(sin descripción)";
  if (!GRUPOS_DESGLOSE.includes(l.grupo)) return `${nombre}: grupo inválido.`;
  if (!(l.modo in ETIQUETA_MODO)) return `${nombre}: forma de cálculo inválida.`;
  for (const [campo, valor] of [
    ["monto", l.monto],
    ["cantidad", l.cantidad],
    ["meses", l.meses],
  ] as const) {
    if (valor !== undefined && (!esNumero(valor) || valor < 0)) {
      return `${nombre}: ${campo} debe ser un número mayor o igual a 0.`;
    }
  }
  if (
    l.dedicacionPct !== undefined &&
    (!esNumero(l.dedicacionPct) || l.dedicacionPct < 0 || l.dedicacionPct > 100)
  ) {
    return `${nombre}: la dedicación debe estar entre 0 y 100 %.`;
  }
  if (l.pct !== undefined && (!esNumero(l.pct) || l.pct < 0 || l.pct > 100)) {
    return `${nombre}: el porcentaje debe estar entre 0 y 100 %.`;
  }
  return null;
}

/** Calcula una línea. Datos faltantes → 0 con aviso (nunca un valor supuesto). */
export function calcularLineaDesglose(
  l: LineaDesglose,
  costoDirecto: number,
): LineaDesgloseCalculada {
  const nombre = l.descripcion?.trim() || "Línea sin descripción";
  const cantidad = esNumero(l.cantidad) ? l.cantidad : 1;
  switch (l.modo) {
    case "mensual": {
      if (!esNumero(l.monto)) return { ...l, total: 0, aviso: `${nombre}: falta el monto mensual.` };
      if (!esNumero(l.meses)) return { ...l, total: 0, aviso: `${nombre}: faltan los meses.` };
      const dedicacion = esNumero(l.dedicacionPct) ? l.dedicacionPct : 100;
      return { ...l, total: Math.round(l.monto * cantidad * l.meses * (dedicacion / 100)) };
    }
    case "global": {
      if (!esNumero(l.monto)) return { ...l, total: 0, aviso: `${nombre}: falta el monto.` };
      return { ...l, total: Math.round(l.monto * cantidad) };
    }
    case "pct_cd": {
      if (!esNumero(l.pct)) return { ...l, total: 0, aviso: `${nombre}: falta el porcentaje.` };
      return { ...l, total: Math.round(costoDirecto * (l.pct / 100)) };
    }
  }
}

/** Calcula el desglose: costos indirectos de obra y gastos generales, por grupo. */
export function calcularDesglose(
  lineas: readonly LineaDesglose[],
  costoDirecto: number,
): ResultadoDesglose {
  const pct = (monto: number) => (costoDirecto > 0 ? (monto / costoDirecto) * 100 : 0);
  const calculadas = lineas.map((l) => calcularLineaDesglose(l, costoDirecto));
  const grupos = GRUPOS_DESGLOSE.map((grupo): SubtotalGrupo => {
    const delGrupo = calculadas.filter((l) => l.grupo === grupo);
    const total = delGrupo.reduce((s, l) => s + l.total, 0);
    return { grupo, total, pctSobreCD: pct(total), lineas: delGrupo };
  });
  const categoria = (c: CategoriaNoDirecta): SubtotalCategoria => {
    const gs = grupos.filter((g) => CATEGORIA_DE_GRUPO[g.grupo] === c);
    const total = gs.reduce((s, g) => s + g.total, 0);
    return { total, pctSobreCD: pct(total), grupos: gs };
  };
  return {
    costosIndirectos: categoria("costos_indirectos"),
    gastosGenerales: categoria("gastos_generales"),
    avisos: calculadas.flatMap((l) => (l.aviso ? [l.aviso] : [])),
  };
}

/** Plazo de la obra en meses (1 decimal) a partir de días corridos. */
export function plazoEnMeses(plazoDias: number | undefined | null): number | undefined {
  if (!esNumero(plazoDias) || plazoDias <= 0) return undefined;
  return Math.round((plazoDias / 30) * 10) / 10;
}

let secuencia = 0;
/** Id estable para líneas nuevas (no depende de crypto para poder testear). */
export function nuevoIdLinea(): string {
  secuencia += 1;
  return `cig-${Date.now().toString(36)}-${secuencia}`;
}

/**
 * Plantilla de líneas típicas de una obra de edificación, SIN montos: es una
 * lista de verificación para que no se olvide nada, no una estimación. Los
 * montos los pone la empresa según sus costos reales y el contrato.
 */
export function plantillaDesglose(plazoMeses?: number): LineaDesglose[] {
  const mensual = (descripcion: string): LineaDesglose => ({
    id: nuevoIdLinea(),
    grupo: "indirectos_obra",
    descripcion,
    modo: "mensual",
    cantidad: 1,
    meses: plazoMeses,
    dedicacionPct: 100,
  });
  const global = (grupo: GrupoDesglose, descripcion: string): LineaDesglose => ({
    id: nuevoIdLinea(),
    grupo,
    descripcion,
    modo: "global",
    cantidad: 1,
  });
  return [
    mensual("Administrador de obra"),
    mensual("Jefe de terreno"),
    mensual("Prevencionista de riesgos"),
    mensual("Oficina técnica de obra"),
    mensual("Bodeguero"),
    mensual("Vigilancia de la obra"),
    mensual("Arriendo de oficina, bodega y servicios higiénicos de faena"),
    mensual("Consumos de agua, electricidad y comunicaciones"),
    mensual("Equipos generales (grúa, montacargas, andamios de uso común)"),
    mensual("Vehículo de obra"),
    global("indirectos_obra", "Instalación y retiro de faenas"),
    global("indirectos_obra", "Cierros provisorios y letrero de obra"),
    global("indirectos_obra", "Ensayos de laboratorio"),
    global("indirectos_obra", "Aseo y entrega final"),
    {
      id: nuevoIdLinea(),
      grupo: "gg_oficina_central",
      descripcion: "Gastos de oficina central asignados a la obra",
      modo: "pct_cd",
    },
    global("gg_garantias_seguros", "Boletas de garantía (costo financiero)"),
    global("gg_garantias_seguros", "Póliza todo riesgo construcción"),
    global("gg_garantias_seguros", "Póliza de responsabilidad civil"),
  ];
}
