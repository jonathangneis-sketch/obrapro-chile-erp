/**
 * Reporte del domingo — puertos de entrada/salida del servicio.
 *
 * El servicio (`reporteSemanalService`) solo habla con estas interfaces; las
 * implementaciones de Firestore/Resend viven en repositorios y en el módulo de
 * correo. Así el flujo completo (armado → resumen → persistencia → envío) se
 * prueba con dobles en memoria, sin red ni Firebase.
 */
import type { SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import type {
  IncidenciasFuente,
  ParteDiarioFuente,
  PartidaFuente,
  PuntoProgramadoFuente,
  TareaGanttFuente,
  TarjetaLeanFuente,
} from "./tipos";
import type { ConfigReporte, ReporteSemanalDoc } from "./documento";

export interface FuentesLeidas {
  proyectoNombre: string;
  partidas: PartidaFuente[];
  /** `null` = no hay Carta Gantt guardada. */
  tareas: TareaGanttFuente[] | null;
  curvaProgramada: PuntoProgramadoFuente[];
  idsProgramadas?: string[];
  /** Días de trabajo por semana del Gantt (5 o 6). */
  semanaLaboral?: SemanaLaboral;
  partes: ParteDiarioFuente[];
  /** `null` = no hay plan semanal. */
  tarjetas: TarjetaLeanFuente[] | null;
  incidencias: IncidenciasFuente;
}

export interface PuertoFuentes {
  /**
   * `null` si el proyecto no existe o no pertenece a la organización. `semana`
   * acota la lectura de las fotos (que el parte diario guarda pesadas) a los días
   * del reporte; el avance de TODOS los partes se lee siempre (curva histórica).
   */
  leer(p: { organizationId: string; proyectoId: string; semana?: { inicio: string; fin: string } }): Promise<FuentesLeidas | null>;
}

export interface PuertoReportes {
  leer(proyectoId: string, clave: string): Promise<ReporteSemanalDoc | null>;
  /** Más recientes primero. Nunca incluye el documento de configuración. */
  listar(proyectoId: string, limite: number): Promise<ReporteSemanalDoc[]>;
  /** Crea solo si no existe. `false` = ya existía (otro proceso llegó primero). */
  crear(doc: ReporteSemanalDoc): Promise<boolean>;
  /** Reemplaza (o crea) en una transacción: `construir` recibe el previo y puede lanzar para abortar. */
  reemplazar(proyectoId: string, clave: string, construir: (previo: ReporteSemanalDoc | null) => ReporteSemanalDoc): Promise<ReporteSemanalDoc>;
  /** Lee, transforma y guarda en una transacción. Lanza `ErrorReporte("no_existe")` si no hay documento. */
  modificar(proyectoId: string, clave: string, fn: (doc: ReporteSemanalDoc) => ReporteSemanalDoc): Promise<ReporteSemanalDoc>;
  leerConfig(proyectoId: string): Promise<ConfigReporte | null>;
  guardarConfig(proyectoId: string, config: ConfigReporte): Promise<void>;
}

export interface CorreoReporte {
  destinatarios: string[];
  asunto: string;
  organizacionNombre: string;
  obraNombre: string;
  semanaEtiqueta: string;
  texto: string;
  puntosAtencion: string[];
  /** Pares etiqueta/valor ya formateados (sin cálculo). */
  cifras: { etiqueta: string; valor: string }[];
  /** Enlace al reporte en la aplicación. */
  enlace: string;
  /** El correo sale desde el cron sin que una persona haya revisado el reporte. */
  borradorSinRevisar: boolean;
  /** El resumen lo redactó el asistente. */
  conIA: boolean;
  /** Se intentó el resumen del asistente y no estuvo disponible: el texto es la plantilla con las cifras reales. */
  resumenAutomaticoNoDisponible?: boolean;
}

export interface PuertoCorreo {
  enviar(c: CorreoReporte): Promise<{ ok: boolean; error?: string }>;
}

/** Acceso a la IA: consume cuota antes y la devuelve si el modelo falla. */
export interface PuertoIA {
  consumir(): Promise<{ mes: string }>;
  devolver(mes: string): Promise<void>;
}
