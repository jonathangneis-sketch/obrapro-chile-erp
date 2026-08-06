import { Timestamp } from "firebase/firestore";

export type EstadoTrabajador =
  | "activo"
  | "inactivo"
  | "finiquitado"
  | "licencia"
  | "suspendido";
export type CodigoAsistencia = "P" | "F" | "L" | "V" | "S"; // P: Presente, F: Falta, L: Licencia, V: Vacaciones, S: Suspendido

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
  /**
   * Organismo administrador Ley 16.744 (seguro de accidentes del trabajo).
   * "museg" = Mutual de Seguridad CChC — faltaba en el tipo hasta ago-2026
   * pese a que PreviredService.mapMutual() ya tenía su código Previred
   * ("03") desde antes: el backend estaba listo, el formulario no ofrecía
   * la opción, así que ningún trabajador podía quedar asignado a la
   * mutualidad más común en construcción.
   */
  mutual: "achs" | "ist" | "museg" | "isl";
  estado: EstadoTrabajador;

  /**
   * Campos exigidos por el Art. 10 del Código del Trabajo (contenido mínimo
   * del contrato de trabajo) y por Previred, agregados ago-2026 tras
   * auditoría — faltaban por completo, así que un contrato generado desde
   * la app no cumplía el mínimo legal. TODOS opcionales a propósito: no
   * romper los ~13 archivos que ya construyen un Trabajador sin ellos
   * (datos de trabajadores existentes, dados de alta antes de este cambio,
   * también quedan válidos — se completan al editar la ficha).
   */
  nacionalidad?: string;
  /** Necesaria para indemnización por años de servicio y edad de jubilación. */
  fechaNacimiento?: Timestamp;
  estadoCivil?: "soltero" | "casado" | "viudo" | "divorciado" | "conviviente_civil";
  /** Jornada excepcional (Art. 38) es habitual en construcción/faenas por turnos. */
  jornada?: "ordinaria" | "parcial" | "excepcional";
  /** Para el pago de sueldo (Art. 10 N°5 — forma de pago). */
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
  /**
   * Asignación familiar (Ley 18.987) — tramo según renta imponible del
   * trabajador (A/B/C = con derecho, montos decrecientes; D = renta sobre
   * el tope, sin derecho).
   *
   * ⚠ Solo se captura el dato acá — ningún motor de liquidación/finiquito
   * de este repo usa `asignacionFamiliar` todavía (verificado: cero
   * referencias en src/lib). Los montos por tramo no están hardcodeados en
   * ningún lado; hay que agregarlos a previredIndicadores.ts y cablear el
   * cálculo antes de que este campo tenga efecto real en una liquidación.
   */
  asignacionFamiliar?: {
    tramo: "A" | "B" | "C" | "D";
    numeroCargas: number;
  };
  /** Ley 21.015 (inclusión laboral) — relevante para el cupo legal de la empresa. */
  discapacidad?: boolean;

  // Prevención de Riesgos (Mantenido de la versión original)
  tieneODI?: boolean;
  fechaEntregaEPP?: Timestamp;
  tallaRopa?: string;
  numeroCalzado?: string;

  // Auditoría (Mantenido de la versión original)
  urlContratoAdjunto?: string;
  creadoPor?: string;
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
