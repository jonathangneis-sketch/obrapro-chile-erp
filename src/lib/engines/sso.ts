/**
 * MOTOR SSO — Seguridad, Salud Ocupacional y Prevención de Riesgos
 * Normativa (fuentes leídas el 29-dic-2026):
 *  - Ley N°16.744 (accidentes del trabajo y enfermedades profesionales).
 *  - DS N°44 del Ministerio del Trabajo, gestión preventiva: firmado el
 *    03-08-2023 y publicado el 27-07-2024
 *    https://www.diariooficial.interior.gob.cl/publicaciones/2024/07/27/43910/01/2523218.pdf
 *    vigente desde el 01-02-2025
 *    https://www.suseso.gob.cl/605/w3-article-749255.html
 *    deroga los DS N°40 y N°54 de 1969
 *    https://www.suseso.gob.cl/612/w3-article-766415.html
 *  - DS N°594/1999 (condiciones sanitarias y ambientales): sigue vigente, el
 *    DS N°40/2025 de Salud lo modificó, no lo derogó
 *    https://www.diariooficial.interior.gob.cl/publicaciones/2026/01/16/44350/01/2749490.pdf
 *  - DS N°76/2006 (art. 66 bis de la Ley 16.744, obras y faenas en
 *    subcontratación, no solo construcción): el Compendio de SUSESO lo sigue
 *    aplicando junto al DS N°44
 *    https://www.suseso.gob.cl/613/alt-propertyvalue-137116.pdf
 * Se retiró la cita «SUSESO OD N°585»: no se encontró ese documento.
 *
 * ObraPro Chile v2.0 — Motor implementado Julio 2026
 */

// ── Tipos ──────────────────────────────────────────────────────────────────────

export type GravedadAccidente =
  "leve" | "grave" | "fatal" | "enfermedad_profesional";

export type ClasificacionRiesgo =
  "trivial" | "tolerable" | "moderado" | "importante" | "intolerable";

export type ProbabilidadIPER = 1 | 2 | 3 | 4 | 5; // 1=Muy baja … 5=Muy alta
export type ConsecuenciaIPER = 1 | 2 | 3 | 4 | 5; // 1=Insignificante … 5=Catastrófico

export interface AccidenteRegistro {
  id: string;
  fecha: string; // ISO date
  tipo: GravedadAccidente;
  diasPerdidos: number; // días de incapacidad
  descripcion: string;
  trabajadorId?: string;
  area?: string; // área de obra
  resuelto: boolean;
}

export interface IPERItem {
  id: string;
  tarea: string; // descripción de la tarea/actividad
  peligro: string; // factor de riesgo identificado
  riesgo: string; // consecuencia potencial
  probabilidad: ProbabilidadIPER;
  consecuencia: ConsecuenciaIPER;
  medidasControl: string;
  responsable: string;
  plazo: string; // fecha ISO
  estado: "pendiente" | "en_proceso" | "cerrado";
  /** Fecha ISO de revisión de la matriz para este peligro (DS 44 art. 7 pide revisarla al menos una vez al año). */
  fechaRevision?: string;
  /** Riesgo que queda después de aplicar las medidas de control (texto libre). */
  riesgoResidual?: string;
}

export interface InputSUSESO {
  /** Número total de accidentes del período (incluye leves, graves, fatales) */
  accidentes: number;
  /** Días de incapacidad total por accidentes del período */
  diasPerdidos: number;
  /** Horas-hombre trabajadas en el período */
  horasHombre: number;
  /** Número de trabajadores promedio en el período */
  trabajadoresPromedio?: number;
  /** Período en meses */
  periodoMeses?: number;
}

export interface ResultadoSUSESO {
  /** Tasa de Frecuencia — N° accidentes por millón de horas trabajadas */
  IF: number;
  /** Tasa de Gravedad — Días perdidos por millón de horas trabajadas */
  IG: number;
  /** Índice de Incidencia por Frecuencia (IF × IG / 1000) */
  IIF: number;
  /** Tasa de Incidencia — accidentes por 100 trabajadores (si hay datos) */
  TI?: number;
  /** Clasificación de riesgo según IF */
  clasificacionIF: "bajo" | "medio" | "alto" | "critico";
  /** Accidentes por mes promedio */
  accidentesPorMes?: number;
  /** Resumen estadístico */
  resumen: {
    accidentes: number;
    diasPerdidos: number;
    horasHombre: number;
    diasPerdidosPorAccidente: number;
  };
  observaciones: string[];
}

export interface InputIPER {
  probabilidad: ProbabilidadIPER;
  consecuencia: ConsecuenciaIPER;
}

export interface ResultadoIPER {
  nivelRiesgo: number; // 1–25
  clasificacion: ClasificacionRiesgo;
  color: string; // hex
  accion: string; // acción recomendada
  urgencia: "inmediata" | "corto_plazo" | "mediano_plazo" | "monitoreo";
}

// ── Matriz IPER 5×5 ────────────────────────────────────────────────────────────

/**
 * Clasificación interna de riesgo según nivel (Prob × Consecuencia).
 * La matriz 5×5 es una referencia metodológica; no es una clasificación
 * prescrita por DS 594 ni sustituye la evaluación preventiva del empleador.
 */
const CLASIFICACION_IPER: {
  max: number;
  clasificacion: ClasificacionRiesgo;
  color: string;
  accion: string;
  urgencia: ResultadoIPER["urgencia"];
}[] = [
  {
    max: 4,
    clasificacion: "trivial",
    color: "#22C55E",
    accion: "No se requiere acción específica. Monitoreo periódico.",
    urgencia: "monitoreo",
  },
  {
    max: 8,
    clasificacion: "tolerable",
    color: "#86EFAC",
    accion: "Mantener medidas de control existentes. Revisión semestral.",
    urgencia: "monitoreo",
  },
  {
    max: 12,
    clasificacion: "moderado",
    color: "#FCD34D",
    accion: "Implementar controles adicionales en plazo definido (3-6 meses).",
    urgencia: "mediano_plazo",
  },
  {
    max: 16,
    clasificacion: "importante",
    color: "#F97316",
    accion:
      "Reducir riesgo con urgencia. No iniciar tarea sin controles implementados.",
    urgencia: "corto_plazo",
  },
  {
    max: 25,
    clasificacion: "intolerable",
    color: "#DC2626",
    accion:
      "PARALIZAR ACTIVIDAD inmediatamente. Controles drásticos antes de reanudar.",
    urgencia: "inmediata",
  },
];

// ── Umbrales IF para clasificación de riesgo empresa ──────────────────────────

/**
 * Umbrales orientativos internos para agrupar IF. No tienen fuente legal: no deben
 * presentarse como categorías de cumplimiento normativo.
 */
const UMBRALES_IF = {
  bajo: 20, // < 20 accidentes/millón HH
  medio: 40, // < 40
  alto: 80, // < 80
  // ≥ 80 → crítico
};

// ── Funciones principales ─────────────────────────────────────────────────────

/**
 * Calcula los indicadores de accidentabilidad: IF, IG, IIF
 *
 * IF  = (N° accidentes / HH trabajadas) × 1.000.000
 * IG  = (Días perdidos  / HH trabajadas) × 1.000.000
 * IIF = IF × IG / 1000
 *
 * Base de un millón de horas:
 * https://www.suseso.gob.cl/612/w3-propertyvalue-197571.html (art. 12 del ex DS 40)
 * y guía del ISP para el art. 73 del DS 44:
 * https://previsionsocial.gob.cl/wp-content/uploads/2025/01/RE-635_2025-ISP_-GUIA-DE-APLICACION-DE-DIAS-CARGO-PARA-EL-CALCULO-DE-LA-TASA-DE-GRAVEDAD.pdf
 *
 * NO es la tasa oficial: aquí se cuentan todos los accidentes registrados (la
 * oficial, solo lesionados con ausencia de una jornada o más) y no se suman los
 * días cargo por muerte o incapacidad permanente. El IIF es un índice interno.
 */
export function calcularTasasSUSESO(input: InputSUSESO): ResultadoSUSESO {
  const {
    accidentes,
    diasPerdidos,
    horasHombre,
    trabajadoresPromedio,
    periodoMeses,
  } = input;
  const observaciones: string[] = [];

  if (horasHombre <= 0) {
    observaciones.push("Horas-hombre debe ser mayor a 0 para calcular tasas.");
    return {
      IF: 0,
      IG: 0,
      IIF: 0,
      clasificacionIF: "bajo",
      resumen: {
        accidentes,
        diasPerdidos,
        horasHombre,
        diasPerdidosPorAccidente: 0,
      },
      observaciones,
    };
  }

  // Tasas (base 1.000.000 HH)
  const IF = (accidentes / horasHombre) * 1_000_000;
  const IG = (diasPerdidos / horasHombre) * 1_000_000;
  const IIF = (IF * IG) / 1000;

  // Tasa de Incidencia (por 100 trabajadores)
  let TI: number | undefined;
  if (trabajadoresPromedio && trabajadoresPromedio > 0) {
    TI = (accidentes / trabajadoresPromedio) * 100;
  }

  // Accidentes por mes
  let accidentesPorMes: number | undefined;
  if (periodoMeses && periodoMeses > 0) {
    accidentesPorMes = accidentes / periodoMeses;
  }

  // Clasificación IF
  let clasificacionIF: ResultadoSUSESO["clasificacionIF"] = "critico";
  if (IF < UMBRALES_IF.bajo) clasificacionIF = "bajo";
  else if (IF < UMBRALES_IF.medio) clasificacionIF = "medio";
  else if (IF < UMBRALES_IF.alto) clasificacionIF = "alto";

  // Observaciones normativas
  if (IF > 50) {
    observaciones.push(
      `IF=${IF.toFixed(1)} supera el umbral de alerta de ObraPro (50). Revisar programa de prevención (Ley 16.744 Art. 66).`,
    );
  }
  if (IG > 500) {
    observaciones.push(
      `IG=${IG.toFixed(1)} es elevado. Analizar casos de mayor gravedad. Posible subreporte de días perdidos.`,
    );
  }
  if (accidentes > 0 && horasHombre < 10_000) {
    observaciones.push(
      "Horas-hombre bajas — las tasas pueden tener alta variabilidad estadística. Interpretar con cautela.",
    );
  }

  const diasPerdidosPorAccidente =
    accidentes > 0 ? diasPerdidos / accidentes : 0;

  return {
    IF: Math.round(IF * 10) / 10,
    IG: Math.round(IG * 10) / 10,
    IIF: Math.round(IIF * 10) / 10,
    TI: TI !== undefined ? Math.round(TI * 10) / 10 : undefined,
    clasificacionIF,
    accidentesPorMes:
      accidentesPorMes !== undefined
        ? Math.round(accidentesPorMes * 100) / 100
        : undefined,
    resumen: {
      accidentes,
      diasPerdidos,
      horasHombre,
      diasPerdidosPorAccidente: Math.round(diasPerdidosPorAccidente * 10) / 10,
    },
    observaciones,
  };
}

/**
 * Evalúa un ítem IPER (Identificación de Peligros y Evaluación de Riesgos)
 * Nivel de riesgo = Probabilidad × Consecuencia (matriz 5×5, rango 1–25)
 */
export function evaluarIPER(input: InputIPER): ResultadoIPER {
  const nivelRiesgo = input.probabilidad * input.consecuencia;
  const entry =
    CLASIFICACION_IPER.find((e) => nivelRiesgo <= e.max) ??
    CLASIFICACION_IPER[CLASIFICACION_IPER.length - 1];

  return {
    nivelRiesgo,
    clasificacion: entry.clasificacion,
    color: entry.color,
    accion: entry.accion,
    urgencia: entry.urgencia,
  };
}

// ── Helpers exportados ────────────────────────────────────────────────────────

/** Etiqueta legible para gravedad de accidente */
export function labelGravedad(g: GravedadAccidente): string {
  const MAP: Record<GravedadAccidente, string> = {
    leve: "Leve",
    grave: "Grave",
    fatal: "Fatal",
    enfermedad_profesional: "Enfermedad Profesional",
  };
  return MAP[g];
}

/** Etiqueta de probabilidad IPER */
export function labelProbabilidad(p: ProbabilidadIPER): string {
  const MAP: Record<ProbabilidadIPER, string> = {
    1: "Muy Baja",
    2: "Baja",
    3: "Media",
    4: "Alta",
    5: "Muy Alta",
  };
  return MAP[p];
}

/** Etiqueta de consecuencia IPER */
export function labelConsecuencia(c: ConsecuenciaIPER): string {
  const MAP: Record<ConsecuenciaIPER, string> = {
    1: "Insignificante",
    2: "Menor",
    3: "Moderada",
    4: "Mayor",
    5: "Catastrófica",
  };
  return MAP[c];
}

/** Etiqueta de clasificación de riesgo IPER */
export function labelClasificacion(c: ClasificacionRiesgo): string {
  const MAP: Record<ClasificacionRiesgo, string> = {
    trivial: "Trivial",
    tolerable: "Tolerable",
    moderado: "Moderado",
    importante: "Importante",
    intolerable: "Intolerable",
  };
  return MAP[c];
}

/**
 * Genera la matriz IPER 5×5 para renderizar en UI
 * Retorna array de 25 celdas con su clasificación
 */
export function generarMatrizIPER(): {
  probabilidad: ProbabilidadIPER;
  consecuencia: ConsecuenciaIPER;
  resultado: ResultadoIPER;
}[] {
  const cells = [];
  for (let p = 1; p <= 5; p++) {
    for (let c = 1; c <= 5; c++) {
      cells.push({
        probabilidad: p as ProbabilidadIPER,
        consecuencia: c as ConsecuenciaIPER,
        resultado: evaluarIPER({
          probabilidad: p as ProbabilidadIPER,
          consecuencia: c as ConsecuenciaIPER,
        }),
      });
    }
  }
  return cells;
}

/**
 * Calcula estadísticas resumidas de una lista de accidentes
 * para alimentar el formulario de cálculo SUSESO.
 *
 * Los accidentes de TRAYECTO no entran al total, al desglose ni a los días
 * perdidos: la tasa de siniestralidad del DS 67 los excluye (ISL). Se cuentan
 * aparte en `trayecto` para mostrarlos sin mezclarlos en las tasas.
 */
export function resumirAccidentes(
  accidentes: ReadonlyArray<AccidenteRegistro & { trayecto?: boolean }>,
): {
  total: number;
  porGravedad: Record<GravedadAccidente, number>;
  diasPerdidosTotal: number;
  fatal: boolean;
  /** Accidentes de trayecto del período, fuera del cálculo. */
  trayecto: number;
} {
  const porGravedad: Record<GravedadAccidente, number> = {
    leve: 0,
    grave: 0,
    fatal: 0,
    enfermedad_profesional: 0,
  };

  let diasPerdidosTotal = 0;
  let total = 0;
  let trayecto = 0;

  for (const acc of accidentes) {
    if (acc.trayecto === true) {
      trayecto += 1;
      continue;
    }
    total += 1;
    porGravedad[acc.tipo] = (porGravedad[acc.tipo] ?? 0) + 1;
    diasPerdidosTotal += acc.diasPerdidos;
  }

  return {
    total,
    porGravedad,
    diasPerdidosTotal,
    fatal: porGravedad.fatal > 0,
    trayecto,
  };
}

/**
 * Accidentes cuya fecha cae en los últimos `periodoMeses` meses hasta `hoyISO`
 * (inclusive). Así el numerador de las tasas corresponde al mismo lapso que las
 * horas-hombre del período; antes se sumaban accidentes de cualquier fecha.
 */
export function accidentesDelPeriodo<T extends { fecha: string }>(
  accidentes: readonly T[],
  periodoMeses: number,
  hoyISO: string,
): T[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(hoyISO);
  const meses = Math.max(1, Math.floor(Number(periodoMeses) || 0));
  if (!m) return [...accidentes];
  const inicio = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 - meses, Number(m[3]) + 1));
  const desde = inicio.toISOString().slice(0, 10);
  const hasta = hoyISO.slice(0, 10);
  return accidentes.filter((a) => {
    const f = typeof a.fecha === "string" ? a.fecha.slice(0, 10) : "";
    return f >= desde && f <= hasta;
  });
}

/** ¿El plazo de la medida ya pasó y el ítem sigue abierto? */
export function iperVencido(item: Pick<IPERItem, "plazo" | "estado">, hoyISO: string): boolean {
  const plazo = typeof item.plazo === "string" ? item.plazo.slice(0, 10) : "";
  return item.estado !== "cerrado" && /^\d{4}-\d{2}-\d{2}$/.test(plazo) && plazo < hoyISO.slice(0, 10);
}

/**
 * Seguimiento de un ítem IPER en una línea: plazo (marcado si venció), fecha de
 * revisión y riesgo residual. Vacío si no hay nada que mostrar.
 */
export function detalleSeguimientoIPER(
  item: Pick<IPERItem, "plazo" | "estado" | "fechaRevision" | "riesgoResidual">,
  hoyISO: string,
  formatoFecha: (iso: string) => string,
): string {
  const partes: string[] = [];
  if (item.plazo) partes.push(`Plazo ${formatoFecha(item.plazo)}${iperVencido(item, hoyISO) ? " (vencido)" : ""}`);
  if (item.fechaRevision) partes.push(`Revisión ${formatoFecha(item.fechaRevision)}`);
  const residual = item.riesgoResidual?.trim();
  if (residual) partes.push(`Residual: ${residual}`);
  return partes.join(" · ");
}
