/**
 * Reporte del domingo — tipos del dominio (puros, sin Firebase).
 *
 * Dos grupos:
 *  - `*Fuente`: lo que el servicio lee de Firestore, ya normalizado (fechas
 *    como `yyyy-mm-dd` de Chile, números como `number`).
 *  - `CifrasSemanales`: el SNAPSHOT inmutable del reporte. Todo número que ve
 *    el usuario (y el único conjunto de números que puede citar el resumen) sale
 *    de aquí.
 */
import type { SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import type { SemanaReporte } from "./semana";

// ── Fuentes ─────────────────────────────────────────────────────────────────

export interface PartidaFuente {
  id: string;
  codigo?: string;
  descripcion: string;
  unidad?: string;
  /** Cantidad contratada. */
  cantidad: number;
  precioUnitario: number;
  /** Monto contratado (cantidad × PU); base de la ponderación del avance. */
  subtotal: number;
  /** Avance físico 0–100 que mantiene el presupuesto (el que lee `evmService`). */
  avancePct?: number;
  /** Acumulado del parte diario (`increment` en `guardarParteDiario`). */
  cantidadEjecutada?: number;
}

export interface TareaGanttFuente {
  tareaId: string;
  partidaId: string;
  /** `yyyy-mm-dd` o `null` si la tarea no tiene fecha de inicio. */
  inicio: string | null;
  /** `yyyy-mm-dd` o `null` (entonces se calcula inicio + duración). */
  termino: string | null;
  duracionDias: number;
  /** Avance 0–100 guardado en la tarea (respaldo si la partida no tiene). */
  avanceReal: number;
}

export interface PuntoProgramadoFuente {
  /** `yyyy-mm-dd`. */
  fecha: string;
  /** Avance programado acumulado 0–100 (curva S del motor CPM). */
  avancePct: number;
}

export interface ParteDiarioFuente {
  /** `yyyy-mm-dd` (id del documento). */
  fecha: string;
  avance: {
    partidaId: string;
    nombre: string;
    unidad: string;
    cantidadHoy: number;
  }[];
  fotosUrls: string[];
  estado?: string;
  horasPerdidas?: number;
}

export type EstadoTarjetaLeanFuente =
  "POR_HACER" | "EN_CURSO" | "BLOQUEADA" | "TERMINADA";

export interface TarjetaLeanFuente {
  id: string;
  estado: EstadoTarjetaLeanFuente | string;
  /** Fin propuesto de la tarjeta, `yyyy-mm-dd`, o `null`. */
  fin: string | null;
}

export interface IncidenciaFuente {
  /** Estado tal como está guardado (sin normalizar). */
  estado: string;
  /** Fecha de emisión/creación en Chile, o `null` si el documento no la trae. */
  fecha: string | null;
}

export interface AccidenteFuente {
  fecha: string | null;
  tipo: string;
  diasPerdidos: number;
  resuelto: boolean;
}

/** `null` = la fuente no se pudo leer (distinto de "0 registros"). */
export interface IncidenciasFuente {
  rdi: IncidenciaFuente[] | null;
  ncr: IncidenciaFuente[] | null;
  sso: AccidenteFuente[] | null;
}

export interface EntradaReporte {
  proyecto: { id: string; nombre: string };
  semana: SemanaReporte;
  /** Instante de generación (queda en el snapshot como `corte`). */
  generadoEn: Date;
  partidas: PartidaFuente[];
  /** `null` = no hay Carta Gantt guardada. */
  tareas: TareaGanttFuente[] | null;
  curvaProgramada: PuntoProgramadoFuente[];
  /**
   * Partidas que tienen tarea en el Gantt (la base de `curvaProgramada`). El SPI
   * y la brecha comparan solo esas. Ausente = todas.
   */
  idsProgramadas?: string[];
  /** Días de trabajo por semana del Gantt. Ausente = lunes a viernes. */
  semanaLaboral?: SemanaLaboral;
  partes: ParteDiarioFuente[];
  /** `null` = no hay plan semanal. */
  tarjetas: TarjetaLeanFuente[] | null;
  incidencias: IncidenciasFuente;
  /** Avance real acumulado al cierre de la semana anterior según su snapshot (si existe). */
  realCierreSemanaAnterior: number | null;
}

// ── Snapshot ────────────────────────────────────────────────────────────────

export interface PuntoCurva {
  /** Domingo de la semana (fin de semana), `yyyy-mm-dd`. */
  fecha: string;
  programado: number | null;
  real: number | null;
}

export interface Indicadores {
  /** Avance programado acumulado al domingo de la semana, 0–100. */
  programadoAcumulado: number | null;
  /** Avance real acumulado al domingo de la semana, 0–100. */
  realAcumulado: number | null;
  /**
   * Avance real de las partidas que están en el Gantt. Solo viene si alguna
   * quedó fuera: es el que se compara con lo programado (brecha y SPI).
   */
  realProgramado?: number | null;
  /** Avance programado dentro de la semana (puntos porcentuales). */
  programadoSemana: number | null;
  realSemana: number | null;
  /** realAcumulado (o realProgramado, si viene) − programadoAcumulado (puntos porcentuales; negativo = atraso). */
  brechaAcumulado: number | null;
  spiSemanal: number | null;
  spiAcumulado: number | null;
  /** De dónde sale el avance real: define cuánto confiar en él. */
  fuenteReal:
    | "avancePct"
    | "cantidadEjecutada"
    | "mixta"
    | "partes_diarios"
    | "sin_datos";
}

export interface PpcSemana {
  planificadas: number;
  cumplidas: number;
  /** 0–100 entero, o `null` si no hubo tarjetas comprometidas para la semana. */
  ppc: number | null;
}

export interface PartidaAtrasada {
  partidaId: string;
  codigo: string | null;
  nombre: string;
  /** Avance que el programa exigía al domingo de la semana, 0–100. */
  planificadoPct: number;
  realPct: number;
  /** planificado − real, en puntos porcentuales (> 0 = atraso). */
  desvioPct: number;
  /** Días de calendario equivalentes de atraso (desvío × duración). */
  diasAtraso: number;
}

export interface FotosSemana {
  /** Todas las fotos de los partes diarios de la semana (con o sin enlace). */
  total: number;
  diasConFotos: number;
  /** Hasta 12 enlaces `https://` de las fotos de la semana. */
  enlaces: string[];
  /**
   * Fotos que no tienen un enlace utilizable: el parte diario las guarda hoy
   * incrustadas (`data:`) o como vista previa local (`blob:`). Se cuentan, pero
   * no se copian al snapshot (pesan megabytes y el documento no puede pasar de 1 MiB).
   */
  sinEnlace: number;
}

export interface MetradoSemana {
  partidaId: string;
  codigo: string | null;
  nombre: string;
  unidad: string;
  cantidadSemana: number;
  /** Acumulado del presupuesto (`cantidadEjecutada`), o `null` si no consta. */
  cantidadAcumulada: number | null;
  cantidadContrato: number | null;
}

export interface ResumenIncidencias {
  /** `false` si la fuente no se pudo leer: no se muestra "0", se muestra "sin datos". */
  disponible: boolean;
  abiertas: number;
  nuevasSemana: number;
}

export interface IncidenciasSemana {
  rdi: ResumenIncidencias;
  ncr: ResumenIncidencias;
  sso: {
    disponible: boolean;
    accidentesSemana: number;
    diasPerdidosSemana: number;
    sinResolver: number;
  };
}

export interface FaltantesReporte {
  sinGantt: boolean;
  sinPresupuesto: boolean;
  sinPartesDiarios: boolean;
  sinPlanSemanal: boolean;
  /** Frases listas para mostrar; nunca contienen cifras. */
  avisos: string[];
}

export interface CifrasSemanales {
  version: 1;
  proyecto: { id: string; nombre: string };
  semana: SemanaReporte;
  /** Instante de generación (ISO UTC): hasta aquí llegan los datos. */
  corte: string;
  faltantes: FaltantesReporte;
  indicadores: Indicadores;
  curva: PuntoCurva[];
  ppc: PpcSemana;
  partidasAtrasadas: PartidaAtrasada[];
  fotos: FotosSemana;
  metrados: MetradoSemana[];
  incidencias: IncidenciasSemana;
  partes: {
    diasConParte: number;
    diasCerrados: number;
    borradores: number;
    horasPerdidas: number;
  };
}
