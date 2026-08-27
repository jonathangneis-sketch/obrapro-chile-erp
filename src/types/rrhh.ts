import { Timestamp } from "firebase/firestore";

export type EstadoTrabajador =
  | "activo"
  | "inactivo"
  | "finiquitado"
  | "licencia"
  | "suspendido";

export type CodigoAsistencia = "P" | "F" | "L" | "V" | "S"; // P: Presente, F: Falta, L: Licencia, V: Vacaciones, S: Suspendido

export interface SeguridadTrabajador {
  tieneODI: boolean;
  fechaODI?: Timestamp;
  eppEntregado: boolean;
  fechaEntregaEPP?: Timestamp;
  eppDetalle?: {
    casco?: boolean;
    botas?: boolean;
    guantes?: boolean;
    arnes?: boolean;
    otros?: string[];
  };
  examenMedico?: {
    tipo: string;
    fecha: Timestamp;
    resultado: string;
    urlDocumento?: string;
  }[];
  /**
   * Reglamento Interno de Orden, Higiene y Seguridad (RIOHS) entregado al
   * trabajador — obligación del Art. 153 CT y condición de la Ley Karin
   * (21.643) sobre protocolo de prevención de acoso.
   *
   * AGREGADO 2026-08-21: `TrabajadorOnboardingWizard` ya tenía el checkbox
   * `riohsEntregado` en el formulario, pero `handleSave` no lo incluía en el
   * objeto persistido — el dato se descartaba en silencio al guardar. Se
   * agrega junto a `fechaEntregaRIOHS` siguiendo el mismo par
   * booleano+fecha que `tieneODI`/`fechaODI` y `eppEntregado`/
   * `fechaEntregaEPP`, para que quede un registro consultable de "quién lo
   * recibió y cuándo" (la fecha) sin inventar un módulo nuevo.
   */
  riohsEntregado?: boolean;
  fechaEntregaRIOHS?: Timestamp;
}

/**
 * Mapa `documentos` que vive dentro del documento `trabajadores/{id}`.
 *
 * Lo escriben `RRHHDocumentosRepository.saveContractPDF` / `saveODIPDF` /
 * `saveEPPPDF` / `saveFiniquitoPDF`, cada uno con su tripleta
 * `<tipo>Url` / `<tipo>Hash` / `<tipo>Fecha`. Todas las claves son
 * opcionales porque un trabajador recién creado no tiene ninguna.
 *
 * Tipado explícitamente el 2026-08-13: `getDocumentosByTrabajador` devolvía
 * `Promise<any>`, lo que dejaba sin verificación a todos sus consumidores.
 */
export interface DocumentosTrabajador {
  contratoUrl?: string;
  contratoHash?: string;
  contratoFecha?: Timestamp;
  finiquitoUrl?: string;
  finiquitoHash?: string;
  finiquitoFecha?: Timestamp;
  odiUrl?: string;
  odiHash?: string;
  odiFecha?: Timestamp;
  eppUrl?: string;
  eppHash?: string;
  eppFecha?: Timestamp;
}

export interface Trabajador {
  id: string; // RUT sin puntos y con guión
  organizationId: string;
  rut: string;
  nombres: string;
  apellidos: string;
  cargoId: string;
  proyectoId?: string;
  tipoContrato: "indefinido" | "plazo_fijo" | "por_faena" | "subcontrato";
  fechaIngreso: Timestamp;
  fechaTermino?: Timestamp;
  sueldoBase: number;
  afp: string;
  prevision: "isapre" | "fonasa";
  mutual: "achs" | "ist" | "museg" | "isl";
  estado: EstadoTrabajador;

  nacionalidad?: string;
  fechaNacimiento?: Timestamp;
  estadoCivil?: "soltero" | "casado" | "viudo" | "divorciado" | "conviviente_civil";
  sexo?: "masculino" | "femenino" | "otro";
  genero?: string;
  profesion?: string;
  jornada?: "ordinaria" | "parcial" | "excepcional";
  tipoVisa?: "temporal" | "contrato" | "residencia";
  vencimientoVisa?: Timestamp;

  // Contacto y Ubicación
  emailEmpresa?: string;
  telefonoEmpresa?: string;
  anexo?: string;
  emailPersonal?: string;
  telefonoPersonal?: string;
  direccion?: string;
  comuna?: string;
  ciudad?: string;

  datosBancarios?: {
    banco: string;
    tipoCuenta: "corriente" | "vista" | "ahorro" | "rut";
    numeroCuenta: string;
  };
  contactoEmergencia?: {
    nombre: string;
    telefono: string;
    parentesco: string;
  };
  asignacionFamiliar?: {
    tramo: "A" | "B" | "C" | "D" | "NO";
    numeroCargas: number;
  };
  planSalud?: string;
  valorPlanSalud?: number;
  
  // Información Adicional
  alergiasEnfermedades?: string;
  acercaDe?: string;

  /**
   * Indica si el cargo está calificado como Trabajo Pesado (DS 71),
   * lo que implica una sobretasa de cotización.
   */
  trabajoPesado?: boolean;

  /**
   * Acreditaciones técnicas (SEC, SISS, Licencia D, etc.)
   */
  acreditaciones?: {
    tipo: string;
    numero: string;
    vencimiento: Timestamp;
  }[];

  // Control interno
  creadoEn?: Timestamp | string;

  seguridad: SeguridadTrabajador;
  discapacidad?: boolean;

  // Prevención de Riesgos (Legacy)
  tieneODI?: boolean;
  fechaEntregaEPP?: Timestamp;
  tallaRopa?: string;
  numeroCalzado?: string;

  // Auditoría
  urlContratoAdjunto?: string;
  creadoPor?: string;

  /**
   * Acceso al Portal del Trabajador (self-service). `portalUid` es el uid de
   * Firebase Auth de la cuenta creada por RRHH vía
   * POST /api/rrhh/trabajadores/[id]/portal-invite — NO es el uid de un
   * usuario de staff (`usuarios/{uid}`), es una identidad separada con
   * custom claims { portal: true, organizationId, trabajadorId } y SIN
   * membresía en organizaciones/{orgId}.members (el trabajador no es
   * miembro de tenancy, solo puede leer sus propios documentos vía rutas
   * API dedicadas — ver /api/portal/*).
   */
  portalUid?: string;
  portalInvitadoEn?: string;
  portalEmail?: string;

  /**
   * Confirmación de RRHH, al momento de la alta, de que el trabajador firmó
   * su contrato en papel. Es una atestación administrativa (checkbox del
   * onboarding), NO la firma electrónica del `ContratoTrabajo` — esa vive en
   * `ContratoTrabajo.firmado`/`firmadaEn` y se registra desde el Portal del
   * Trabajador (ver `/api/portal/contratos/[id]/firmar`).
   *
   * AGREGADO 2026-08-21: `TrabajadorOnboardingWizard` tenía el checkbox
   * `contratoFirmado` en el formulario pero `handleSave` no lo persistía.
   */
  contratoFirmado?: boolean;
  _ts?: unknown;
}

export interface ContratoTrabajo {
  id: string;
  organizationId: string;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  cargo: string;
  tipoContrato: Trabajador["tipoContrato"];
  proyectoId?: string;
  proyectoNombre?: string;
  sueldoBase: number;
  bonoColacion?: number;
  bonoMovilizacion?: number;
  viaticos?: number;
  clausulas?: string;
  fechaInicio: Timestamp;
  fechaTermino?: Timestamp;
  firmado: boolean;
  codigoPrevired: string;
  estadoContrato: "borrador" | "vigente" | "terminado" | "finiquitado";
  anexosFaena?: {
    id: string;
    fecha: Timestamp;
    obraId: string;
    descripcion: string;
    firmado: boolean;
  }[];
  documentoUrl?: string;
  creadoEn?: Timestamp;
  firmadaEn?: string;
  firmaIp?: string;
}

/**
 * Estado de la jornada de un trabajador en un día.
 *
 * Definición canónica. `@/lib/domain/hr/remuneracionesTypes` la re-exporta
 * para no romper los imports existentes — ver la nota de `AsistenciaDiaria`.
 */
export type EstadoAsistencia =
  | "presente"
  | "ausente"
  | "licencia"
  | "vacaciones";

/**
 * Registro de asistencia de un trabajador en un día — colección
 * `asistencia_diaria`, escrita por `HRRepository`.
 *
 * ── Unificación (08-ago-2026) ───────────────────────────────────────────────
 * Existían DOS interfaces con este mismo nombre, en módulos distintos y con
 * campos distintos, ambas describiendo la misma colección de Firestore:
 *
 *   - `@/types/rrhh` (ésta)                    → consumida por
 *     `RrhhComplianceService` y sus tests. Tenía `qrToken`, `geocerca`,
 *     `verificadoODI`, `verificadoEPP`, y el estado como unión en línea.
 *   - `@/lib/domain/hr/remuneracionesTypes`    → consumida por
 *     `HRRepository` y `rrhhApplicationService`. Tenía `horaEntrada` y
 *     `horaSalida`, y el estado tipado como `EstadoAsistencia`.
 *
 * El riesgo no era teórico: dependiendo del import, `AsistenciaDiaria`
 * significaba una cosa distinta, sin que el compilador pudiera advertirlo
 * porque ninguna de las dos era "la" definición. Un campo agregado a una
 * quedaba invisible para los consumidores de la otra.
 *
 * Ahora ésta es la única definición y contiene la unión de ambas. Se
 * descartaron `verificadoODI` y `verificadoEPP`: verificado por grep, no
 * tenían ningún uso fuera de la propia declaración.
 *
 * ⚠ No confundir con `MarcajeAsistencia` (`@/types/asistencia`), que es el
 * marcaje individual por QR con cadena de hashes (Res. Ex. N°38 DT). Son dos
 * cosas distintas: el marcaje es el evento legal inmutable; esto es el
 * resumen diario que alimenta la liquidación. Que hoy no exista un puente
 * entre ambos es el gap G-02.
 */
export interface AsistenciaDiaria {
  id: string;
  trabajadorId: string;
  /** Fecha del registro, ISO-8601 (YYYY-MM-DD). Único por trabajador+día. */
  fecha: string;
  estado: EstadoAsistencia;
  /** Hora de entrada efectiva, ISO-8601 datetime. Vacío si estado !== "presente". */
  horaEntrada?: string;
  /** Hora de salida efectiva, ISO-8601 datetime. Vacío si la jornada sigue abierta. */
  horaSalida?: string;
  /**
   * Horas ordinarias trabajadas el día (Art. 22 CT). La jornada ordinaria
   * semanal máxima vigente es 42 horas (Ley 21.561, segunda reducción desde
   * el 26-abr-2026) — validar el tope semanal es responsabilidad de la capa
   * de servicio, no de este tipo.
   */
  horasOrdinarias: number;
  /** Horas por sobre la jornada pactada (Art. 32 CT — recargo mínimo 50%). */
  horasExtras: number;
  /** Minutos de atraso respecto del horario pactado de entrada. */
  atrasoMinutos: number;
  /** Multi-tenancy — inyectado server-side por HRRepository, nunca por el cliente. */
  organizationId: string;
  /** Enlace a la partida de presupuesto, para trazar el costo real de MO. */
  partidaId?: string;
  /** Token del QR con que se registró, cuando el origen fue marcaje en terreno. */
  qrToken?: string;
  /** Geocerca de la faena al momento del registro. */
  geocerca?: {
    lat: number;
    lng: number;
    radioMetros: number;
  };
  /** ISO-8601 — última escritura del registro. */
  actualizadoEn: string;
}

export interface LreExport {
  id: string;
  organizationId: string;
  periodo: string; // YYYY-MM
  formato: "CSV" | "TXT";
  lineas: string[];
  errores?: string[];
  estado: "generado" | "error";
  generadoEn: string;
  generadoPor: string;
  hash?: string;
}

export interface SeguridadRRHH {
  id: string;
  organizationId: string;
  trabajadorId: string;
  proyectoId?: string;
  tieneODI: boolean;
  fechaODI?: Timestamp;
  eppEntregado: boolean;
  fechaEntregaEPP?: Timestamp;
  eppDetalle?: {
    casco?: boolean;
    botas?: boolean;
    guantes?: boolean;
    arnes?: boolean;
    otros?: string[];
  };
  examenes?: {
    tipo: string;
    fecha: Timestamp;
    resultado: string;
    urlDocumento?: string;
  }[];
  accidentes?: {
    fecha: Timestamp;
    descripcion: string;
    diasPerdidos: number;
    tipoAccidente: string;
    urlDiat?: string;
    urlDiep?: string;
  }[];
  tasaSiniestralidad?: number;
  _ts?: unknown;
}

export interface PeriodoVacacion {
  inicio: Timestamp;
  fin: Timestamp;
  diasConsumidos: number;
}

export interface Vacacion {
  id: string;
  organizationId: string;
  trabajadorId: string;
  diasDisponibles: number;
  diasUsados: number;
  periodos: PeriodoVacacion[];
}

export interface Finiquito {
  id: string;
  organizationId: string;
  trabajadorId: string;
  /**
   * Causal de término del contrato (Código del Trabajo).
   * ⚠ AGREGADO 2026-08-21: "159_5" (conclusión del trabajo o servicio que dio
   * origen al contrato — causal de fin de obra/faena, Art. 159 N°5) faltaba
   * por completo: ni el tipo ni el selector de `FiniquitoFormModal` la
   * ofrecían, así que un finiquito por término de obra debía forzarse en otra
   * causal que no le corresponde (típicamente "161", que SÍ da derecho a
   * indemnización por años de servicio — la 159 N°5, igual que la 159 N°4,
   * no la da). Especialmente relevante en trabajadores con
   * `Trabajador.tipoContrato === "por_faena"`.
   */
  causal: "159_1" | "159_2" | "159_4" | "159_5" | "160" | "161";
  fechaTermino: Timestamp;
  indemnizacion: number;
  feriado: number;
  aviso: number;
  total: number;
  firmado: boolean;
  urlDocumento?: string;
  firmadaEn?: string;
  firmaIp?: string;
}

export interface RegistroAsistenciaMensual {
  id: string; // Formato: YYYY-MM
  organizationId: string;
  projectId: string;

  mesCorte: string; // YYYY-MM

  // Matriz llave-valor: { rutTrabajador: { "YYYY-MM-DD": "P", ... } }
  matriz: Record<string, Record<string, CodigoAsistencia>>;

  // Horas Extras: { rutTrabajador: { "YYYY-MM-DD": 2, ... } }
  horasExtras: Record<string, Record<string, number>>;

  actualizadoPor: string;
  _ts?: unknown;
}
