/**
 * Lookahead de 4 semanas — tipos del dominio (puros, sin Firebase ni React).
 *
 * El motor (`lookaheadEngine.ts`) recibe datos YA NORMALIZADOS (fechas
 * "YYYY-MM-DD", ids string) y devuelve un `ResultadoLookahead`. La traducción
 * desde los documentos reales de Firestore vive en `adaptadores.ts`.
 *
 * Regla de oro: el motor nunca inventa. Si falta un dato (fecha, vínculo,
 * responsable) lo declara como restricción de tipo `dato_faltante` o como
 * `null`, jamás lo reemplaza por un valor supuesto.
 */

export const VERSION_MOTOR_LOOKAHEAD = 1;
export const SEMANAS_MIN = 3;
export const SEMANAS_MAX = 6;
export const SEMANAS_DEFECTO = 4;

export type EstadoActividad = "lista" | "con_restriccion" | "bloqueada";

export type TipoRestriccion =
  | "material"
  | "mano_obra"
  | "equipo"
  | "diseno_rfi"
  | "permiso"
  | "predecesora"
  | "otro"
  | "dato_faltante";

/** Las 5 fuentes que se cruzan con el cronograma. */
export type FuenteDato = "cronograma" | "requerimientos" | "planos_rfi" | "cuadrillas" | "permisos";

export const FUENTES: readonly FuenteDato[] = [
  "cronograma",
  "requerimientos",
  "planos_rfi",
  "cuadrillas",
  "permisos",
];

// ── Entradas normalizadas ────────────────────────────────────────────────────

export interface ActividadEntrada {
  id: string;
  /** Código de partida / WBS, si existe (solo para mostrar). */
  codigo?: string | null;
  nombre: string;
  /** Inicio planificado "YYYY-MM-DD", o null si el cronograma no lo trae. */
  inicio: string | null;
  /** Término planificado, INCLUSIVO ("YYYY-MM-DD"), o null si no se conoce. */
  fin: string | null;
  /** 0–100; null si no se conoce. */
  avance: number | null;
  /** ids de actividades predecesoras (fin → inicio). */
  predecesoras: string[];
  /** Partida del presupuesto vinculada (permite cruzar con compras y RDI). */
  partidaId: string | null;
  responsable: string | null;
}

export type EstadoRequerimiento =
  /** Material ya recibido en bodega. */
  | "recibido"
  /** OC aprobada/enviada (o recibida en parte): viene en camino. */
  | "en_camino"
  /** Solicitud u OC aún sin aprobar. */
  | "por_aprobar"
  /** Solicitud aprobada/en cotización: todavía no hay OC. */
  | "sin_orden";

export interface RequerimientoEntrada {
  id: string;
  origen: "solicitud" | "orden_compra";
  /** "SM-2026-0007" / "OC-2026-0012". */
  numero: string;
  partidaId: string;
  estado: EstadoRequerimiento;
  /** Resumen de lo pedido ("Cemento 25 kg, Fierro 8 mm"). */
  descripcion: string;
  /** Fecha de entrega comprometida (OC), o null. */
  fechaComprometida: string | null;
  /** Fecha en que la obra necesita el material (solicitud), solo informativa. */
  fechaNecesidad?: string | null;
  /** Quién la libera (proveedor, aprobador, comprador), o null. */
  responsable: string | null;
}

export interface ConsultaEntrada {
  id: string;
  numero: string | null;
  titulo: string;
  abierta: boolean;
  fechaEmision: string | null;
  /** Fecha en que se espera la respuesta, si el registro la tiene. */
  fechaRespuestaEsperada: string | null;
  responsable: string | null;
  /** Vínculos explícitos del registro con actividades / partidas. */
  actividadIds: string[];
  partidaIds: string[];
}

export interface TarjetaEntrada {
  id: string;
  /** `tareaGanttId` de la tarjeta Lean. */
  actividadId: string;
  cuadrilla: string | null;
  estado: "POR_HACER" | "EN_CURSO" | "BLOQUEADA" | "TERMINADA";
  restricciones: string[];
  responsable: string | null;
}

export interface PermisoEntrada {
  id: string;
  nombre: string;
  estado: "aprobado" | "pendiente" | "rechazado";
  /** Detalle del estado tal como lo muestra el módulo de origen. */
  estadoDetalle: string;
  /** true: sin este permiso la obra no puede ejecutar actividades. */
  habilitante: boolean;
  /** "obra" = aplica a todas las actividades; si no, ids concretos. */
  aplicaA: "obra" | string[];
  /** Plazo legal / fecha conocida del pronunciamiento (no garantiza aprobación). */
  fechaReferencia: string | null;
  responsable: string | null;
}

export interface EstadoFuenteEntrada {
  /** Hay registros de esta fuente para la obra. */
  conDatos: boolean;
  registros: number;
  /** Texto breve de dónde se leyó o por qué no hay datos. */
  detalle: string;
}

export interface EntradaLookahead {
  /** Hoy en America/Santiago, "YYYY-MM-DD". */
  hoy: string;
  /** Semanas de la ventana (3–6). */
  semanas?: number;
  actividades: ActividadEntrada[];
  requerimientos?: RequerimientoEntrada[];
  consultas?: ConsultaEntrada[];
  tarjetas?: TarjetaEntrada[];
  permisos?: PermisoEntrada[];
  /** Estado de cada fuente. Si falta una, se infiere de si hay registros. */
  fuentes?: Partial<Record<FuenteDato, EstadoFuenteEntrada>>;
  /** restriccionId → id de tarjeta del plan semanal creada desde el lookahead. */
  seguimiento?: Record<string, string>;
  /**
   * Semanas (contadas desde la actual) en las que exigimos cuadrilla asignada.
   * Más allá, el plan semanal normalmente aún no está armado y exigirla sería
   * ruido. Por defecto 2.
   */
  semanasParaCuadrilla?: number;
}

// ── Salida ───────────────────────────────────────────────────────────────────

export interface Restriccion {
  /** Estable entre ejecuciones: `${actividadId}|${tipo}|${referencia}`. */
  id: string;
  tipo: TipoRestriccion;
  fuente: FuenteDato;
  descripcion: string;
  detalle?: string;
  /** true: mientras no se libere, la actividad no puede arrancar. */
  bloqueante: boolean;
  /** Quién la libera; null = el dato de origen no lo dice. */
  responsable: string | null;
  /**
   * Primer día en que la restricción deja de impedir el inicio, según el
   * compromiso registrado (entrega de la OC, fin de la predecesora + 1…).
   * null = no hay fecha comprometida vigente.
   */
  fechaLiberacion: string | null;
  /** Fecha comprometida que ya pasó sin cumplirse (la restricción sigue abierta). */
  fechaVencida: string | null;
  /** true si no llega a tiempo: sin fecha, vencida o posterior a la fecha de necesidad. */
  enRiesgo: boolean;
  /** Registro de origen para navegar / auditar. */
  referencia?: { tipo: string; id: string; numero?: string | null };
  /** Tarjeta del plan semanal ya creada para esta restricción. */
  tarjetaPlanSemanalId?: string;
}

export interface CumplidaInfo {
  tipo: TipoRestriccion;
  descripcion: string;
}

export interface ActividadEvaluada {
  id: string;
  codigo: string | null;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  avance: number | null;
  responsable: string | null;
  estado: EstadoActividad;
  restricciones: Restriccion[];
  /** Condiciones verificadas como cumplidas (evidencia de por qué está lista). */
  cumplidas: CumplidaInfo[];
  /** Índices de semana (1..N) que toca la actividad. Vacío si no tiene fecha. */
  semanas: number[];
  /** El inicio planificado es anterior a hoy y no registra avance. */
  inicioVencido: boolean;
  /** Días de atraso del término planificado (fin < hoy y avance < 100); null si no aplica. */
  diasAtrasoFin: number | null;
  /** Termina antes de la ventana pero sigue incompleta. */
  atrasada: boolean;
  sinFecha: boolean;
  /** Avisos que no cambian el estado (p. ej. sin partida vinculada para cruzar compras). */
  avisos: string[];
  /** Fuentes sin datos o sin vínculo que impiden afirmar que no hay restricción. */
  fuentesSinCruce: FuenteDato[];
}

export interface ActividadEnSemana {
  id: string;
  /** La actividad arranca dentro de esta semana. */
  inicia: boolean;
  /** La actividad termina dentro de esta semana. */
  termina: boolean;
}

export interface SemanaLookahead {
  /** 1..N */
  indice: number;
  /** "2026-W42" */
  etiqueta: string;
  lunes: string;
  domingo: string;
  actividades: ActividadEnSemana[];
  conteo: Record<EstadoActividad, number>;
}

export interface CoberturaFuente {
  fuente: FuenteDato;
  conDatos: boolean;
  registros: number;
  detalle: string;
}

export interface LiberaPorResponsable {
  responsable: string | null;
  restricciones: number;
  /** Fecha de liberación comprometida más próxima; null si ninguna tiene. */
  proximaFecha: string | null;
  /** Cuántas no llegan a tiempo. */
  enRiesgo: number;
}

export interface PendienteDeObra {
  fuente: FuenteDato;
  descripcion: string;
  detalle?: string;
  responsable: string | null;
  fecha: string | null;
}

export interface ResumenLookahead {
  actividadesEnVentana: number;
  lista: number;
  con_restriccion: number;
  bloqueada: number;
  sinFecha: number;
  atrasadas: number;
  /** Completadas (avance 100) que el motor no lista. */
  completadasOmitidas: number;
  /** Sin evaluar porque están fuera de la ventana (futuras o ya terminadas). */
  fueraDeVentana: number;
  restriccionesAbiertas: number;
  restriccionesEnRiesgo: number;
  porTipo: Record<TipoRestriccion, number>;
}

export interface ResultadoLookahead {
  versionMotor: number;
  hoy: string;
  semanasSolicitadas: number;
  ventana: { desde: string; hasta: string };
  semanas: SemanaLookahead[];
  /** Actividades en la ventana + atrasadas + sin fecha, sin duplicar. */
  actividades: ActividadEvaluada[];
  /** Ids de las que se pueden ejecutar ya (listas y con inicio ≤ fin de la semana 1). */
  puedesEjecutarYa: string[];
  resumen: ResumenLookahead;
  /** Quién libera qué, ordenado por la fecha comprometida más próxima. */
  liberaPorResponsable: LiberaPorResponsable[];
  cobertura: CoberturaFuente[];
  /** Pendientes de la obra que no están vinculados a una actividad concreta. */
  pendientesDeObra: PendienteDeObra[];
  advertencias: string[];
}

export const TIPOS_RESTRICCION: readonly TipoRestriccion[] = [
  "material",
  "mano_obra",
  "equipo",
  "diseno_rfi",
  "permiso",
  "predecesora",
  "otro",
  "dato_faltante",
];
