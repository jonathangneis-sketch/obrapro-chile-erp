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
 * FUENTES NORMATIVAS
 * ------------------
 * - Art. 211-B inc. final CT: el empleador debe adoptar las medidas de resguardo
 *   dentro de los 3 días hábiles siguientes a la recepción de la denuncia.
 * - Art. 211-C CT: recibida la denuncia, el empleador debe, dentro de 3 días
 *   hábiles, remitirla a la Inspección del Trabajo o iniciar la investigación
 *   interna. La investigación interna debe concluir en un plazo máximo de
 *   30 días hábiles.
 * - Art. 211-C CT: concluida la investigación, sus antecedentes se remiten a la
 *   Dirección del Trabajo dentro de los 2 días hábiles siguientes.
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
    descripcion: "Adoptar medidas de resguardo",
    fundamento: "Art. 211-B CT — 3 días hábiles desde la denuncia",
  },
  medidas_resguardo: {
    dias: 3,
    umbralPorVencer: 1,
    descripcion: "Remitir a la DT o iniciar investigación interna",
    fundamento: "Art. 211-C CT — 3 días hábiles desde la denuncia",
  },
  en_investigacion: {
    dias: 30,
    umbralPorVencer: 5,
    descripcion: "Concluir la investigación interna",
    fundamento: "Art. 211-C CT (Ley 21.643) — 30 días hábiles",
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

/** Normaliza una fecha a medianoche local, para comparar solo días. */
function aMedianoche(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/** Clave `YYYY-MM-DD` en horario local, para cotejar contra el set de feriados. */
function claveFecha(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/**
 * ¿La fecha es día hábil administrativo?
 *
 * Excluye sábado y domingo. Excluye además los feriados que se le pasen
 * explícitamente (claves `YYYY-MM-DD`); por defecto NO descuenta ninguno —
 * ver la limitación documentada en la cabecera del archivo.
 */
export function esDiaHabil(fecha: Date, feriados: ReadonlySet<string> = new Set()): boolean {
  const dia = fecha.getDay();
  if (dia === 0 || dia === 6) return false;
  return !feriados.has(claveFecha(fecha));
}

/**
 * Cuenta días hábiles entre dos fechas, sin contar el día inicial.
 *
 * El día de la denuncia no se computa: los plazos legales corren desde el día
 * hábil siguiente a la notificación. Si `hasta` es anterior a `desde`, retorna 0.
 */
export function contarDiasHabiles(
  desde: Date,
  hasta: Date,
  feriados: ReadonlySet<string> = new Set(),
): number {
  const inicio = aMedianoche(desde);
  const fin = aMedianoche(hasta);
  if (fin <= inicio) return 0;

  let habiles = 0;
  const cursor = new Date(inicio);
  while (cursor < fin) {
    cursor.setDate(cursor.getDate() + 1);
    if (esDiaHabil(cursor, feriados)) habiles += 1;
  }
  return habiles;
}

/**
 * Suma `n` días hábiles a una fecha y devuelve la fecha de vencimiento.
 * Útil para mostrar al usuario la fecha límite concreta.
 */
export function sumarDiasHabiles(
  desde: Date,
  dias: number,
  feriados: ReadonlySet<string> = new Set(),
): Date {
  const cursor = aMedianoche(desde);
  let restantes = dias;
  while (restantes > 0) {
    cursor.setDate(cursor.getDate() + 1);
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
