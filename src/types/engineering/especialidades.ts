export type EspecialidadTipo = 
  | 'ELECTRICO'
  | 'SANITARIO'
  | 'GAS'
  | 'TERMICO'
  | 'ESTRUCTURAL'
  | 'SUELOS'
  | 'CUBICACIONES'
  | 'TOPOGRAFIA'
  | 'BIM';

export type EspecialidadEstado = 
  | 'SIN_INICIAR'
  | 'EN_PROCESO'
  | 'REVISION'
  | 'APROBADO';

export interface EstadoEspecialidad {
  id: string; // id_especialidad
  projectId: string;
  modulo: EspecialidadTipo;
  estado: EspecialidadEstado;
  fechaAprobacion: string | null;
  responsableId: string | null;
}

export interface IngenieriaElectrica {
  especialidadId: string;
  projectId: string;
  potenciaTotalKw: number;
  factorDemandaAplicado: number;
  cantidadTableros: number;
  cumpleNormaRic: boolean;
  requiereEmpalmeTrifasico: boolean;
  observacionesSec: string | null;
}

export interface IngenieriaSanitaria {
  especialidadId: string;
  projectId: string;
  totalUehAlcantarillado: number;
  caudalMaximoProbableLps: number;
  diametroMatrizPrincipalMm: number;
  presionRedMca: number;
  cumpleNch2485: boolean;
}

export interface MecanicaSuelos {
  especialidadId: string;
  projectId: string;
  clasificacionUscs: string; // ej: "GW", "CH", "ML"
  limiteLiquido: number;
  limitePlasticoValido3mm: boolean; // Validación estricta de laboratorio
  indicePlasticidad: number; // Calculado: LL - LP
  capacidadSoporteEstaticaKgcm2: number;
  selloFundacionMetros: number;
  napaFreaticaMetros: number | null;
}

export interface IngenieriaTopografia {
  especialidadId: string;
  projectId: string;
  volumenCorteM3: number;
  volumenRellenoM3: number;
  porcentajeEsponjamiento: number;
  distanciaBotaderoKm: number;
  requiereEntibacion: boolean;
}
