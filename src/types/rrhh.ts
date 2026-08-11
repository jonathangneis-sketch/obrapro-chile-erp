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
  jornada?: "ordinaria" | "parcial" | "excepcional";
  tipoVisa?: "temporal" | "contrato" | "residencia";
  vencimientoVisa?: Timestamp;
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
    tramo: "A" | "B" | "C" | "D";
    numeroCargas: number;
  };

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
}

export interface AsistenciaDiaria {
  id: string;
  trabajadorId: string;
  fecha: string; // YYYY-MM-DD
  estado: "presente" | "ausente" | "licencia" | "vacaciones";
  horasOrdinarias: number;
  horasExtras: number;
  atrasoMinutos: number;
  organizationId: string;
  partidaId?: string;
  qrToken?: string;
  geocerca?: {
    lat: number;
    lng: number;
    radioMetros: number;
  };
  verificadoODI?: boolean;
  verificadoEPP?: boolean;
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
  causal: "159_1" | "159_2" | "159_4" | "160" | "161";
  fechaTermino: Timestamp;
  indemnizacion: number;
  feriado: number;
  aviso: number;
  total: number;
  firmado: boolean;
  urlDocumento?: string;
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
