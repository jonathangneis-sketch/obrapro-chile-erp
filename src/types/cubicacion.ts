import { BaseEntity } from "./core";

export type EstadoCubicacion =
  | "BORRADOR"
  | "EN_REVISION"
  | "OBSERVADO"
  | "APROBADO"
  | "OBSOLETO"
  | "REQUIERE_RECUBICACION";

export type MetodoIngreso =
  | "PARAMETRICO"
  | "DESPIECE"
  | "MEDICION_PLANO"
  | "BIM_IFC";

export interface ReferenciaPlanimetrica {
  documentoId: string;
  revisionId: string;
  ubicacionId?: string;
  nivelId?: string;
  ejeDesde?: string;
  ejeHasta?: string;
  elementoId?: string;
  tagElemento: string;

  // Respaldo inmutable para auditoría y exportación
  codigoDocumentoSnapshot: string; // E-305
  revisionSnapshot: string; // Rev.04
  ubicacionSnapshot: string; // Torre A · Nivel 05
  ejesSnapshot: string; // C-5
  paginaPlano?: number;
  detalle?: string; // D-08
  corte?: string; // A-A
  coordenadaMarcacion?: {
    x: number;
    y: number;
    width?: number;
    height?: number;
  };
}

export interface EspecificacionHormigon {
  tipo: "HORMIGON";
  gradoResistencia:
    | "G05" | "G10" | "G15" | "G17"
    | "G20" | "G25" | "G30" | "G35"
    | "G40" | "G45" | "G50" | "G55" | "G60";
  docilidad?: "S1" | "S2" | "S3" | "S4" | "S5";
  tamanoMaximoAridoMm?: number;
  claseExposicion?: string;
  contenidoMaxCloruros?: number;
  aditivos?: string[];
  resistenciaEspecificadaMPa?: number;
  proveedorEspecificado?: string;
  observaciones?: string;
}

export type EspecificacionTecnica = EspecificacionHormigon | EspecificacionExcavacion | BarraAcero;

export interface ClasificacionSueloExcavacion {
  tipo:
    | "VEGETAL_ARENA"
    | "ARCILLA_COMPACTA"
    | "RIPIO_GRUESO"
    | "ROCA_SUELTA"
    | "ROCA_COMPACTA"
    | string;
}

export interface EspecificacionExcavacion {
  tipo: "EXCAVACION";
  tipoExcavacion:
    | "ESCARPE" | "MASIVA" | "ZANJA"
    | "FUNDACION" | "ZAPATA" | "MURO"
    | "PILOTE" | "ROCA";

  geometria:
    | "RECTANGULAR" | "TRAPEZOIDAL" | "POLIGONO"
    | "SECCIONES_TRANSVERSALES" | "SUPERFICIES_TIN";

  cotaTerrenoNatural: number;
  cotaFondoExcavacion: number;
  profundidad: number;

  largo?: number;
  anchoFondo?: number;
  anchoSuperior?: number;
  taludHorizontal?: number;
  taludVertical?: number;
  sobreanchoTrabajo?: number;

  requiereMoldaje: boolean;
  requiereEntibacion: boolean;
  requiereAgotamiento: boolean;

  suelo: ClasificacionSueloExcavacion;
  volumenBancoM3: number;
  esponjamientoPct?: number;
  fuenteEsponjamiento:
    | "NCH353_REFERENCIAL" | "GEOTECNIA"
    | "EETT" | "USUARIO_APROBADO";
  volumenSueltoM3?: number;

  destinoMaterial: "REUTILIZACION" | "ACOPIO" | "BOTADERO" | "PLANTA_AUTORIZADA";
  distanciaTransporteKm?: number;
}

export interface BarraAcero {
  tipo: "BARRA_ACERO";
  marca: string;
  funcion:
    | "LONGITUDINAL" | "ESTRIBO" | "REPARTICION"
    | "REFUERZO_NEGATIVO" | "SUPLE" | "ARRANQUE" | "BARRA_BORDE";
  diametroMm: number;
  forma: "RECTA" | "L" | "U" | "ESTRIBO" | "DOBLADA";
  largoDesarrolladoM: number;
  traslapoM?: number;
  ganchoM?: number;
  pesoNominalKgM: number;
  pesoNetoKg: number;
}

export interface ReglaCubicacion {
  id: string;
  codigo: string;
  norma: "NCh353:2018" | string;
  version: string;
  partidaId: string;
  unidad: "m" | "m2" | "m3" | "kg" | "un" | "gl";
  metodoPermitido: MetodoIngreso[];
  formula: string;
  camposObligatorios: string[];
  validaciones: string[];
  reglasDescuento: string[];
  reglasInterseccion: string[];
  requiereEspecificacionTecnica: boolean;
}
export interface DescuentoCubicacion {
  id: string;
  descripcion: string;
  volumenOArea: number;
}

export interface InterseccionCubicacion {
  id: string;
  elementoId: string;
  volumenCompartido: number;
}

export interface ResultadoCubicacion {
  unidadNormativa: "m" | "m2" | "m3" | "kg" | "un" | "gl";

  cantidadNeta: number;       // Cubicación técnica estricta
  precision: number;          // Ej.: 2 o 3 decimales
  redondeoAplicado?: string;

  cantidadCompra?: number;    // No modifica cantidad neta
  mermaCompraPct?: number;    // Política comercial / APU
  cantidadEjecutada?: number; // Integración futura con terreno
}

export interface LineaCubicacion extends BaseEntity {
  proyectoId: string;

  capituloId: string;
  especialidadId: string;
  partidaId: string;
  reglaCubicacionId: string;
  versionRegla: string; // Ej.: NCh353:2018

  metodoIngreso: MetodoIngreso;
  referencia: ReferenciaPlanimetrica;

  cantidadElementos: number;
  camposGeometria: Record<string, number | string | boolean>;

  especificacionTecnica?: EspecificacionTecnica;
  descuentos: DescuentoCubicacion[];
  intersecciones: InterseccionCubicacion[];

  formulaSnapshot: string;
  variablesFormulaSnapshot: Record<string, number | string>;
  resultadoNeto: ResultadoCubicacion;

  estado: EstadoCubicacion;
  calculistaId: string;
  revisorId?: string;
  aprobadorId?: string;

  creadoEn: string;
  actualizadoEn: string;
  aprobadoEn?: string;
  motivoCambio?: string;

  version: number;
  eliminadoEn?: string;
}
