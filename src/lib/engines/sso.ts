/**
 * MOTOR SSO — Seguridad, Salud Ocupacional y Prevención de Riesgos
 * Normativa: Ley N°16.744 (accidentes del trabajo)
 *            DS N°594/1999 (condiciones sanitarias y ambientales)
 *            DS N°76/2006 (obras de construcción — aplicación Ley 16.744)
 *            Protocolo SUSESO OD N°585 (indicadores estadísticos)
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
 * Umbrales orientativos internos para agrupar IF. No se identificó en SUSESO
 * OD N°585 una clasificación legal de riesgo por esos cuatro cortes; no deben
 * presentarse como categorías de cumplimiento normativo.
 */
const UMBRALES_IF = {
  bajo: 20, // < 20 accidentes/millón HH — sector construcción promedio: 30-50
  medio: 40, // < 40
  alto: 80, // < 80
  // ≥ 80 → crítico
};

// ── Funciones principales ─────────────────────────────────────────────────────

/**
 * Calcula los indicadores SUSESO: IF, IG, IIF
 *
 * IF  = (N° accidentes / HH trabajadas) × 1.000.000
 * IG  = (Días perdidos  / HH trabajadas) × 1.000.000
 * IIF = IF × IG / 1000
 *
 * Fuente: SUSESO Orden de Departamento N°585 — "Instrucciones para el cálculo
 * y reporte de estadísticas de accidentabilidad"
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

  // Tasas SUSESO (base 1.000.000 HH)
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
      `IF=${IF.toFixed(1)} supera el promedio construcción Chile (~45). Revisar programa de prevención (Ley 16.744 Art. 66).`,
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
 * para alimentar el formulario de cálculo SUSESO
 */
export function resumirAccidentes(accidentes: AccidenteRegistro[]): {
  total: number;
  porGravedad: Record<GravedadAccidente, number>;
  diasPerdidosTotal: number;
  fatal: boolean;
} {
  const porGravedad: Record<GravedadAccidente, number> = {
    leve: 0,
    grave: 0,
    fatal: 0,
    enfermedad_profesional: 0,
  };

  let diasPerdidosTotal = 0;

  for (const acc of accidentes) {
    porGravedad[acc.tipo] = (porGravedad[acc.tipo] ?? 0) + 1;
    diasPerdidosTotal += acc.diasPerdidos;
  }

  return {
    total: accidentes.length,
    porGravedad,
    diasPerdidosTotal,
    fatal: porGravedad.fatal > 0,
  };
}
