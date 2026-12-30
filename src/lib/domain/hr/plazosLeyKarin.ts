/**
 * PLAZOS LEGALES — LEY KARÍN (Ley N°21.643)
 *
 * Cómputo de los plazos obligatorios del procedimiento de investigación y
 * sanción del acoso laboral, sexual y la violencia en el trabajo.
 *
 * POR QUÉ ESTE MÓDULO EXISTE
 * --------------------------
 * El panel de Ley Karín mostraba los plazos como TEXTO informativo ("3 días
 * hábiles", "30 días hábiles") sin computarlos contra la fecha real de la
 * denuncia. Una denuncia podía llevar 45 días en investigación y la UI seguía
 * mostrando el mismo cartel estático. El incumplimiento de estos plazos expone
 * al empleador a multas de la Dirección del Trabajo y, en sede judicial, debilita
 * su posición al no poder acreditar diligencia en el procedimiento.
 *
 * FUENTES NORMATIVAS (revisadas el 2026-12-11)
 * ------------------
 * Fuente oficial leída: Dirección del Trabajo, "Ley Karin" (guía del
 * procedimiento) https://www.dt.gob.cl/portal/1626/articles-127102_archivo_01.pdf
 * y "Aviso de inicio de investigación"
 * https://www.dt.gob.cl/portal/1626/articles-126453_recurso_1.pdf . Lo que dicen,
 * y lo que NO dicen:
 *   - Medidas de resguardo: el empleador las adopta al recibir la denuncia, "de
 *     manera inmediata" según Previsión Social / BCN Ley Fácil; NO fijan un
 *     plazo en días. Si la denuncia va a la Inspección, ésta pide al empleador
 *     las medidas en un máximo de "dos días hábiles" (único plazo que la DT
 *     rotula como hábil).
 *   - Recibida la denuncia, el empleador ordena una investigación interna o,
 *     "dentro del plazo de tres días", remite los antecedentes a la Inspección.
 *   - Aviso de inicio de la investigación a la DT: "en el plazo de 3 días desde
 *     la recepción de la denuncia".
 *   - La investigación debe concluir en "treinta días" en todo caso.
 *   - Concluida, el empleador dispone y aplica medidas o sanciones "dentro de
 *     los quince días siguientes" a recibir las conclusiones.
 *
 * ⚠ NO VERIFICADO — UNIDAD DE LOS PLAZOS: las páginas de la DT y de Previsión
 * Social no dicen si los 3, 30 y 15 días son hábiles o corridos, y el texto
 * oficial de la ley (BCN, arts. 211-A a 211-F del Código del Trabajo) no cargó
 * en la revisión. Este módulo CONTINÚA contando días hábiles (lunes a viernes)
 * como antes — es el supuesto más estricto para la mayoría de los plazos, pero
 * si la ley dijera "corridos" el sistema avisaría tarde (30 hábiles ≈ 42
 * corridos). Ver `VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN`. Hasta confirmarlo con el
 * texto de la ley, el cartel no debe presentarse como cómputo legal definitivo.
 * Antes este encabezado atribuía a los arts. 211-B/211-C "3 días hábiles" para
 * las medidas de resguardo y "2 días hábiles" para remitir antecedentes a la
 * DT al concluir: ninguna de las dos cifras tiene respaldo en las fuentes
 * leídas y se quitaron.
 *
 * ⚠ LIMITACIÓN CONOCIDA — FERIADOS LEGALES
 * ----------------------------------------
 * "Días hábiles" en el Código del Trabajo excluye domingos y festivos, y en el
 * procedimiento administrativo se excluye además el sábado. Este módulo computa
 * DÍAS HÁBILES ADMINISTRATIVOS (lunes a viernes) y NO descuenta los feriados
 * legales chilenos, porque el calendario de feriados es variable año a año
 * (feriados móviles de la Ley 19.973 y leyes anuales) y no existe en este
 * repositorio una fuente de datos oficial que los provea.
 *
 * CONSECUENCIA PRÁCTICA: el cálculo es CONSERVADOR en contra del empleador — al
 * no descontar feriados, consume los días más rápido que el cómputo legal real y
 * puede marcar "vencido" uno o dos días antes de tiempo. Se prefiere ese sesgo a
 * uno que dé por vigente un plazo ya expirado. Los resultados son una AYUDA DE
 * GESTIÓN y no sustituyen el cómputo legal formal del caso.
 *
 * Para eliminar la limitación hay que inyectar un set de feriados verificado
 * contra fuente oficial mediante el parámetro `feriados` de las funciones.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";

/** true mientras no se confirme con el texto oficial de la ley si los plazos son hábiles o corridos. */
export const VERIFICAR_UNIDAD_PLAZOS_LEY_KARIN = true;

/**
 * Obligaciones con plazo que la DT publica pero que este módulo NO computa
 * por etapa (solo informativas, con su fuente). `unidad` queda "no verificada".
 */
export const OBLIGACIONES_INFORMATIVAS_LEY_KARIN = [
  {
    id: "aviso_inicio_investigacion_dt",
    descripcion: "Avisar a la Dirección del Trabajo el inicio de la investigación interna",
    dias: 3,
    desde: "recepción de la denuncia",
    unidad: "no verificada",
    fuente: "https://www.dt.gob.cl/portal/1626/articles-126453_recurso_1.pdf",
  },
  {
    id: "aplicar_medidas_sanciones",
    descripcion: "Disponer y aplicar las medidas o sanciones",
    dias: 15,
    desde: "recepción de las conclusiones de la investigación",
    unidad: "no verificada",
    fuente: "https://www.dt.gob.cl/portal/1626/articles-127102_archivo_01.pdf",
  },
] as const;

/** Estados del procedimiento — refleja `DenunciaKarin["estado"]`. */
export type EstadoDenunciaKarin =
  | "ingresada"
  | "medidas_resguardo"
  | "en_investigacion"
  | "derivada_dt"
  | "resuelta";

/** Severidad del plazo, para semaforización en UI. */
export type SeveridadPlazo = "ok" | "por_vencer" | "vencido";

/** Resultado del cómputo de un plazo. */
export interface PlazoLeyKarin {
  /** Etapa a la que corresponde el plazo vigente. */
  etapa: EstadoDenunciaKarin;
  /** Rótulo legible de la obligación pendiente. */
  descripcion: string;
  /** Cita de la norma que fija el plazo. */
  fundamento: string;
  /** Días hábiles que fija la ley para esta etapa. `null` si no hay plazo. */
  diasHabilesPlazo: number | null;
  /** Días hábiles efectivamente transcurridos desde la denuncia. */
  diasHabilesTranscurridos: number;
  /**
   * Días hábiles que restan. Negativo = días de atraso.
   * `null` cuando la etapa no tiene plazo que computar (caso cerrado).
   */
  diasHabilesRestantes: number | null;
  severidad: SeveridadPlazo;
  /** `true` si el procedimiento ya no corre plazo (denuncia resuelta). */
  cerrado: boolean;
}

/**
 * Plazos por etapa, en días hábiles contados desde la fecha de la denuncia.
 *
 * `derivada_dt` y `resuelta` no llevan plazo propio computable aquí: una vez
 * remitidos los antecedentes a la Dirección del Trabajo, el plazo que corre es
 * el del órgano fiscalizador, no el del empleador.
 */
const PLAZOS: Record<
  EstadoDenunciaKarin,
  {
    dias: number | null;
    /**
     * Días hábiles restantes bajo los cuales el plazo se marca `por_vencer`.
     * Es proporcional al plazo: en una obligación de 3 días hábiles, avisar
     * "por vencer" a 5 días de distancia carecería de sentido.
     */
    umbralPorVencer: number;
    descripcion: string;
    fundamento: string;
  }
> = {
  ingresada: {
    dias: 3,
    umbralPorVencer: 1,
    descripcion: "Adoptar medidas de resguardo (de inmediato) y decidir si investigar o derivar",
    // Las medidas de resguardo son "de manera inmediata", sin plazo en días
    // (DT / Previsión Social). El contador de 3 días de esta etapa es el plazo
    // de la etapa siguiente (derivar o investigar), que corre desde la misma
    // fecha; se mantiene para alertar temprano.
    fundamento:
      "Ley Karin (Ley 21.643): resguardo inmediato; derivar o investigar en 3 días desde la denuncia (unidad no verificada)",
  },
  medidas_resguardo: {
    dias: 3,
    umbralPorVencer: 1,
    descripcion: "Remitir a la DT o iniciar investigación interna",
    fundamento: "Art. 211-C CT — 3 días desde la denuncia (unidad no verificada; se cuentan hábiles)",
  },
  en_investigacion: {
    dias: 30,
    umbralPorVencer: 5,
    descripcion: "Concluir la investigación interna",
    fundamento: "Art. 211-C CT (Ley 21.643) — 30 días (unidad no verificada; se cuentan hábiles)",
  },
  derivada_dt: {
    dias: null,
    umbralPorVencer: 0,
    descripcion: "En sede administrativa (Dirección del Trabajo)",
    fundamento: "Art. 211-C CT — plazo a cargo del órgano fiscalizador",
  },
  resuelta: {
    dias: null,
    umbralPorVencer: 0,
    descripcion: "Procedimiento concluido",
    fundamento: "Art. 211-C CT",
  },
};

/**
 * Día calendario EN CHILE de un instante, anclado a las 12:00 UTC (cae en el
 * mismo día en Chile y en el servidor), para comparar solo días.
 *
 * Corregido 2026-12-30: antes se normalizaba a la medianoche LOCAL del
 * servidor, que en Vercel es UTC. Una denuncia del jueves 22:30 hora de Chile
 * (viernes 01:30 UTC) se contaba desde el viernes y el plazo quedaba con un
 * día hábil menos de lo que corresponde. Toda la aritmética siguiente usa los
 * métodos UTC sobre esta fecha, así no depende de la zona del equipo.
 */
function aDiaChile(fecha: Date): Date {
  if (Number.isNaN(fecha.getTime())) return new Date(Number.NaN);
  return new Date(`${fechaISOChile(fecha)}T12:00:00Z`);
}

/** Clave `YYYY-MM-DD` de un día ya normalizado con `aDiaChile`. */
function claveFecha(dia: Date): string {
  return dia.toISOString().slice(0, 10);
}

/**
 * ¿La fecha es día hábil administrativo? Se mira el día calendario en Chile.
 *
 * Excluye sábado y domingo. Excluye además los feriados que se le pasen
 * explícitamente (claves `YYYY-MM-DD`); por defecto NO descuenta ninguno —
 * ver la limitación documentada en la cabecera del archivo.
 */
export function esDiaHabil(fecha: Date, feriados: ReadonlySet<string> = new Set()): boolean {
  const diaChile = aDiaChile(fecha);
  if (Number.isNaN(diaChile.getTime())) return false;
  const dia = diaChile.getUTCDay();
  if (dia === 0 || dia === 6) return false;
  return !feriados.has(claveFecha(diaChile));
}

/**
 * Cuenta días hábiles entre dos fechas, sin contar el día inicial. Ambas se
 * llevan a su día calendario en Chile.
 *
 * El día de la denuncia no se computa: los plazos legales corren desde el día
 * hábil siguiente a la notificación. Si `hasta` es anterior a `desde`, retorna 0.
 */
export function contarDiasHabiles(
  desde: Date,
  hasta: Date,
  feriados: ReadonlySet<string> = new Set(),
): number {
  const inicio = aDiaChile(desde);
  const fin = aDiaChile(hasta);
  if (!(fin > inicio)) return 0;

  let habiles = 0;
  const cursor = new Date(inicio);
  while (cursor < fin) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (esDiaHabil(cursor, feriados)) habiles += 1;
  }
  return habiles;
}

/**
 * Suma `n` días hábiles a una fecha y devuelve la fecha de vencimiento
 * (día calendario en Chile, a las 12:00 UTC).
 * Útil para mostrar al usuario la fecha límite concreta.
 */
export function sumarDiasHabiles(
  desde: Date,
  dias: number,
  feriados: ReadonlySet<string> = new Set(),
): Date {
  const cursor = aDiaChile(desde);
  if (Number.isNaN(cursor.getTime())) return cursor;
  let restantes = dias;
  while (restantes > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (esDiaHabil(cursor, feriados)) restantes -= 1;
  }
  return cursor;
}

/**
 * Calcula el plazo vigente de una denuncia Ley Karín.
 *
 * Función PURA: `hoy` se inyecta siempre de forma explícita para que el
 * resultado sea determinístico y los tests no caduquen con el paso del tiempo.
 *
 * @param fechaDenuncia Fecha de recepción de la denuncia por el empleador.
 * @param estado        Estado actual del procedimiento.
 * @param hoy           Fecha de referencia del cómputo.
 * @param feriados      Feriados legales `YYYY-MM-DD` a descontar. Ver limitación
 *                      documentada: por defecto vacío (solo lunes a viernes).
 */
export function calcularPlazoLeyKarin(
  fechaDenuncia: Date,
  estado: EstadoDenunciaKarin,
  hoy: Date,
  feriados: ReadonlySet<string> = new Set(),
): PlazoLeyKarin {
  const cfg = PLAZOS[estado];
  const diasHabilesTranscurridos = contarDiasHabiles(fechaDenuncia, hoy, feriados);
  const cerrado = estado === "resuelta";

  if (cfg.dias === null) {
    return {
      etapa: estado,
      descripcion: cfg.descripcion,
      fundamento: cfg.fundamento,
      diasHabilesPlazo: null,
      diasHabilesTranscurridos,
      diasHabilesRestantes: null,
      severidad: "ok",
      cerrado,
    };
  }

  const diasHabilesRestantes = cfg.dias - diasHabilesTranscurridos;
  let severidad: SeveridadPlazo;
  if (diasHabilesRestantes < 0) {
    severidad = "vencido";
  } else if (diasHabilesRestantes <= cfg.umbralPorVencer) {
    severidad = "por_vencer";
  } else {
    severidad = "ok";
  }

  return {
    etapa: estado,
    descripcion: cfg.descripcion,
    fundamento: cfg.fundamento,
    diasHabilesPlazo: cfg.dias,
    diasHabilesTranscurridos,
    diasHabilesRestantes,
    severidad,
    cerrado,
  };
}

/** Estados válidos del flujo de investigación, en orden del procedimiento. */
export const ESTADOS_DENUNCIA_KARIN: readonly EstadoDenunciaKarin[] = [
  "ingresada",
  "medidas_resguardo",
  "en_investigacion",
  "derivada_dt",
  "resuelta",
];

export function esEstadoDenunciaKarin(valor: unknown): valor is EstadoDenunciaKarin {
  return typeof valor === "string" && (ESTADOS_DENUNCIA_KARIN as readonly string[]).includes(valor);
}

/**
 * Estado que ve el denunciante con su código de seguimiento. Nunca expone el
 * detalle interno (medidas, derivación): solo recibida / en investigación /
 * resuelta. Única fuente del mapeo (la acción de servidor y la API de RRHH lo
 * comparten).
 */
export function estadoPublicoKarin(estado: EstadoDenunciaKarin): "recibida" | "en_investigacion" | "resuelta" {
  if (estado === "resuelta") return "resuelta";
  if (estado === "ingresada") return "recibida";
  return "en_investigacion";
}

/** Texto corto para la UI, del tipo "quedan 2 días hábiles" / "vencido hace 4". */
export function describirPlazo(plazo: PlazoLeyKarin): string {
  if (plazo.cerrado) return "Cerrado";
  if (plazo.diasHabilesRestantes === null) return "Sin plazo interno";
  if (plazo.diasHabilesRestantes < 0) {
    const atraso = Math.abs(plazo.diasHabilesRestantes);
    return `Vencido hace ${atraso} ${atraso === 1 ? "día hábil" : "días hábiles"}`;
  }
  if (plazo.diasHabilesRestantes === 0) return "Vence hoy";
  return `Quedan ${plazo.diasHabilesRestantes} ${plazo.diasHabilesRestantes === 1 ? "día hábil" : "días hábiles"}`;
}
