import { Timestamp } from "firebase/firestore";
import { resolverJornadaSemanalMaxima } from "@/lib/domain/hr/previredIndicadores";

export type EstadoTrabajador =
  "activo" | "inactivo" | "finiquitado" | "licencia" | "suspendido";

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
  /**
   * Asignaciones no imponibles acordadas al contratar (colación y
   * movilización). Valor de referencia para redactar el contrato: lo que se
   * paga en la liquidación es lo pactado en el CONTRATO vigente.
   */
  bonoColacion?: number;
  bonoMovilizacion?: number;
  afp: string;
  prevision: "isapre" | "fonasa";
  mutual: "achs" | "ist" | "museg" | "isl";
  estado: EstadoTrabajador;

  nacionalidad?: string;
  fechaNacimiento?: Timestamp;
  estadoCivil?:
    "soltero" | "casado" | "viudo" | "divorciado" | "conviviente_civil";
  sexo?: "masculino" | "femenino" | "otro";
  genero?: string;
  profesion?: string;
  /**
   * Régimen de jornada de la ficha.
   *
   * `"exenta"` es el Art. 22 inc. 2 CT: trabajadores sin fiscalización
   * superior inmediata, que NO tienen jornada pactada y por lo tanto no
   * generan horas extraordinarias. `jornadaContrato.ts` ya lo produce y
   * `normalizarJornadaFicha` ya lo devuelve, pero el tipo no lo declaraba:
   * el valor entraba a Firestore y salía correcto, y aun así el compilador
   * fallaba en todo consumidor tipado (`next build` no pasaba).
   */
  jornada?: "ordinaria" | "parcial" | "excepcional" | "exenta";
  /**
   * Distribución real de días de trabajo a la semana, elegida en el formulario
   * de contrato (sección 5. Jornada). Determina las horas ordinarias diarias:
   *
   *   lunes_a_viernes → jornada semanal legal vigente / 5
   *   lunes_a_sabado  → jornada semanal legal vigente / 6 ← habitual en construcción
   *   turnos          → el gestor ingresa el valor manualmente por fila
   *
   * Si el campo está ausente, `horasOrdinariasDesdeDistribucion` cae a 6 días
   * (7 h/día) — en obra es más seguro pagar el recargo de más que de menos.
   *
   * AGREGADO 2026-09-03: antes el dato se concatenaba en el texto de las
   * cláusulas PDF y se perdía como dato consultable; ahora se persiste en el
   * objeto del trabajador y en `ContratoTrabajo.distribucionJornada`.
   */
  distribucionJornada?: "lunes_a_viernes" | "lunes_a_sabado" | "turnos";
  /**
   * Días de trabajo a la semana, en número, tal como lo pacta el contrato
   * (`jornadaFichaDesdeContrato`). Es la forma que leen el marcaje
   * (`api/asistencia/marcar`), el portal (`api/portal/asistencia`) y
   * `jornadaLegal.ts` para repartir horas ordinarias y extraordinarias.
   *
   * Convive con `distribucionJornada` —la representación anterior, en texto—
   * mientras dure la migración: ambas se escriben y ambas se leen. Ausente
   * cuando el régimen no se reparte en días fijos (turnos del Art. 38, o
   * jornada exenta).
   */
  distribucionDias?: 5 | 6;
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
   * Años trabajados con empleadores anteriores, ACREDITADOS (certificado de
   * cotizaciones, Inspección del Trabajo, etc.). Alimenta el feriado
   * progresivo del Art. 68; la ley permite hacer valer hasta 10.
   */
  aniosTrabajoPrevios?: number;
  /** Con qué documento se acreditaron (`aniosTrabajoPrevios`). */
  aniosTrabajoPreviosRespaldo?: string;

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
   * Documentos legales generados y sus hashes de integridad — `contratoUrl`,
   * `odiUrl`, `eppUrl`, `finiquitoUrl` con su `<tipo>Hash`/`<tipo>Fecha`.
   * `RRHHDocumentosRepository.saveContractPDF` ya escribe acá
   * `documentos.contratoUrl`, pero el campo faltaba en este tipo — cualquier
   * lectura tipada de `documentos` quedaba sin verificación del compilador.
   * Es el dato que decide si la escrituración del contrato (Art. 9 CT,
   * `vencimientosRRHHService`) está o no resuelta.
   */
  documentos?: DocumentosTrabajador;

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
  /** Ruta del PDF oficial en Storage (lo escribe `/api/rrhh/contratos/generar/[id]`). */
  pdfStoragePath?: string;
  pdfGeneradoEn?: Timestamp;
  creadoEn?: Timestamp;
  firmadaEn?: string;
  firmaIp?: string;
  /**
   * Distribución de días copiada del formulario de alta — idéntica semántica
   * que `Trabajador.distribucionJornada`. Se persiste aquí además para que
   * los motores de cálculo (liquidación, horas extra) puedan consultarla sin
   * necesitar un join al documento del trabajador.
   */
  distribucionJornada?: "lunes_a_viernes" | "lunes_a_sabado" | "turnos";

  /**
   * ── Jornada pactada (menciones obligatorias del Art. 10 N°5 CT) ─────────
   *
   * ⚠ CORREGIDO 2026-10-08 — este comentario decía que `ContratoFormModal`
   * ya escribía estos campos. No era así: el formulario los pedía y los
   * descartaba al guardar, y el PDF imprimía en su lugar valores fijos
   * ("40 horas", "08:00 a 18:00 hrs.", "60 minutos"). Desde 0.19.0 el
   * formulario los persiste y el PDF los lee de aquí.
   *
   * Todos opcionales: los contratos creados antes no los tienen, y el
   * documento sigue siendo válido sin ellos (el PDF dice "No pactado").
   */
  jornadaTipo?: "ordinaria" | "parcial" | "exenta";
  /** Horas semanales pactadas. Ausente en jornada exenta: no hay jornada. */
  jornadaHorasSemanales?: number;
  /** Días fijos a la semana. Ausente en turnos y en jornada exenta. */
  distribucionDias?: 5 | 6;
  /** Sistema excepcional de turnos (Art. 38 CT). */
  sistemaTurnos?: boolean;
  /** Horario pactado, en texto libre (p. ej. "08:00 a 18:00"). */
  horario?: string;
  /** Minutos de colación. No son jornada (Art. 34 CT) salvo pacto expreso. */
  colacionMinutos?: number;
  /** Descripción de las funciones convenidas (Art. 10 N°3 CT). */
  funciones?: string;
  /** Lugar o ciudad donde se prestan los servicios (Art. 10 N°3 CT). */
  lugarTrabajo?: string;
  /** Forma de pago de la remuneración (Art. 10 N°4 CT). */
  formaPago?: string;
  /** Período de pago — no puede exceder de un mes (Art. 44 CT). */
  periodoPago?: "mensual" | "quincenal" | "semanal";
  /** Lugar (comuna/ciudad) y fecha en que se celebra el contrato (Art. 10 N°1 CT). */
  lugarCelebracion?: string;
  /** "YYYY-MM-DD". */
  fechaCelebracion?: string;
  /** Plazo fijo de hasta 2 años por tratarse de gerente o profesional/técnico titulado (Art. 159 N°4). */
  esProfesional?: boolean;
}

/**
 * Estado de la jornada de un trabajador en un día.
 *
 * Definición canónica. `@/lib/domain/hr/remuneracionesTypes` la re-exporta
 * para no romper los imports existentes — ver la nota de `AsistenciaDiaria`.
 */
export type EstadoAsistencia =
  "presente" | "ausente" | "licencia" | "vacaciones";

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
   * Horas ordinarias trabajadas el día (Art. 22 CT). La jornada semanal
   * máxima depende de la fecha de vigencia de la Ley 21.561; validar el tope
   * semanal es responsabilidad de la capa de servicio, no de este tipo.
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
  /** Proyecto al que se imputó el día (los registros antiguos no lo traen). */
  proyectoId?: string;
  /**
   * Costo ESTIMADO que este día sumó a la partida. Mientras el mes no tenga
   * liquidación es una estimación; al liquidar se retira y queda en 0.
   */
  costoImputado?: number;
  /** Estimación original retirada cuando el mes fue liquidado (auditoría). */
  costoEstimadoPorAsistencia?: number;
  /** Id de la liquidación que reemplazó la estimación de este día. */
  costoReemplazadoPorLiquidacion?: string;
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

export interface PagoPendienteFiniquito {
  concepto: string;
  monto: number;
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
  causal: import("@/lib/domain/hr/finiquitoCalculos").CausalFiniquito;
  fechaTermino: Timestamp;
  indemnizacion: number;
  /** Ley 21.122 (Art. 163 inc. 3°): 2,5 días por mes en contratos por obra o faena terminados por 159 N°5. */
  indemnizacionObraFaena?: number;
  feriado: number;
  aviso: number;
  /** Remuneraciones u otras sumas devengadas y aún pendientes al otorgar el finiquito (Arts. 63 bis y 177 inc. 3° CT). */
  pagosPendientes?: PagoPendienteFiniquito[];
  /** Días de feriado adicional pendientes por compensación escrita de horas extra (Art. 32 inc. 4° CT). */
  diasCompensacionHorasExtraPendientes?: number;
  /** Importe acordado para pagar esos días al término, conforme al Art. 73 CT. */
  montoCompensacionHorasExtraPendientes?: number;
  /** Conceptos que el trabajador declara reservar; opcional para finiquitos históricos. */
  reservaDerechos?: string[];
  total: number;
  firmado: boolean;
  urlDocumento?: string;
  firmadaEn?: string;
  firmaIp?: string;
  /**
   * Snapshot de los datos usados al calcular (DATA_MODEL: los documentos
   * legales son snapshots inmutables). Opcionales: finiquitos anteriores no
   * los tienen y las pantallas caen a leer el trabajador vivo.
   */
  trabajadorNombre?: string;
  trabajadorRut?: string;
  sueldoBaseSnapshot?: number;
  /** Fecha de ingreso YYYY-MM-DD usada en el cálculo de años de servicio. */
  fechaIngresoSnapshot?: string;
  /** UF usada para el tope de 90 UF del Art. 172 (null si no había indicador confiable). */
  valorUFSnapshot?: number | null;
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

// ─── Helpers de jornada ──────────────────────────────────────────────────────

export type DistribucionJornada = NonNullable<
  Trabajador["distribucionJornada"]
>;

/**
 * Horas ordinarias diarias según la distribución real de días.
 *
 * La reducción gradual de la Ley 21.561 es SEMANAL, no diaria. Dividir el
 * máximo legal vigente en la fecha entre los días efectivos que trabaja el
 * operario deriva el umbral diario de horas ordinarias.
 *
 * Cuando no se conoce la distribución, se cae conservadoramente a 6 días
 * (7 h/día): en fiscalización de la DT es mejor haber pagado recargo de más
 * que de menos.
 *
 * @param distribucion - El valor guardado en `Trabajador.distribucionJornada`.
 * @param jornadaSemanal - Horas semanales pactadas; si falta, resuelve el límite
 *   legal según `fecha` (calendario de la Ley 21.561).
 * @param fecha - Fecha de vigencia que se evalúa.
 * @returns Número de horas ordinarias que corresponden a un día de trabajo normal.
 */
export function horasOrdinariasDesdeDistribucion(
  distribucion: DistribucionJornada | undefined | null,
  fecha: Date | string,
  jornadaSemanal?: number,
): number {
  const semanal =
    typeof jornadaSemanal === "number" &&
    Number.isFinite(jornadaSemanal) &&
    jornadaSemanal > 0
      ? jornadaSemanal
      : resolverJornadaSemanalMaxima(fecha);
  switch (distribucion) {
    case "lunes_a_viernes":
      return Math.round((semanal / 5) * 10) / 10;
    case "lunes_a_sabado":
      return Math.round((semanal / 6) * 10) / 10;
    case "turnos":
      // Turnos variables: devolver el valor de 5 días como referencia,
      // pero el capaz lo sobreescribe manualmente en la grilla de asistencia.
      return Math.round((semanal / 5) * 10) / 10;
    default:
      // Sin dato: asumir 6 días (lo más habitual en construcción y lo más
      // conservador en términos de pago de horas extras).
      return Math.round((semanal / 6) * 10) / 10;
  }
}
