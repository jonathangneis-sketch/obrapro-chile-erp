import { BaseEntity } from "@/types/core";

export type EstadoProyecto = 
  | "EN_ESTUDIO" // Licitación en curso o cotización
  | "ADJUDICADO" // Ganado, pero no ha iniciado obra
  | "ACTIVO"     // En construcción
  | "PAUSADO"    // Obra detenida
  | "RECEPCION"  // En trámite de recepción municipal / mandante
  | "FINALIZADO" // Recepcionado conforme
  | "HISTORICO"; // Archivado

export type TipoContrato = 
  | "SUMA_ALZADA"
  | "SERIE_PRECIOS_UNITARIOS"
  | "ADMINISTRACION_DELEGADA"
  | "COSTO_MAS_HONORARIOS";

export interface UbicacionProyecto {
  region: string;
  comuna: string;
  direccion: string;
  coordenadas?: {
    lat: number;
    lng: number;
  };
}

/**
 * Entidad Root del Dominio de Proyectos.
 * Funciona como el "Centro de Costo" maestro para todo el ERP.
 */
export interface Proyecto extends BaseEntity {
  // BaseEntity provee id y organizationId
  
  codigo: string; // Ej: "P-2026-001"
  nombre: string;
  descripcion?: string;
  
  estado: EstadoProyecto;
  tipoContrato: TipoContrato;
  tipoProyecto?: "VIAL" | "EDIFICACION" | "MINERIA" | "INDUSTRIAL" | "HIDRAULICA" | "OTRO";
  
  mandante: string; // RUT o Nombre del cliente/gobierno
  ubicacion: UbicacionProyecto;

  /**
   * RUT de la obra/faena, cuando la obra se declara ante la Dirección del
   * Trabajo con un RUT propio distinto del RUT de la empresa (Res. Ex. DT,
   * habitual en obras grandes o consorcios). OPCIONAL: muchas obras no lo
   * tienen y se declaran bajo el RUT de la matriz (la empresa) — en ese caso
   * este campo queda vacío y los reportes de fiscalización DT siguen
   * filtrando por el `id`/`codigo` interno del proyecto, como antes.
   * Auditoría 2026-08-21: no existía ningún campo de RUT de obra en el
   * sistema; el filtro de fiscalización DT (`TabReporteGlobal.tsx`) solo
   * conocía el `proyectoId` interno, que la DT no reconoce.
   */
  rutObra?: string;

  /**
   * Código de actividad económica del SII (Servicio de Impuestos Internos)
   * de ESTA faena/obra en particular — override por proyecto del código de
   * actividad económica de la organización (`Organizacion.codigoActividadSII`
   * en `@/types/organizacion`). Obras distintas de una misma constructora
   * pueden declarar actividades económicas distintas ante Previred (ej. obra
   * civil vs. montaje industrial); cuando no se informa aquí, el generador
   * Previred (`PreviredService`) usa el código a nivel de organización.
   * Auditoría 2026-08-21: `ContratoTrabajo.codigoPrevired` existía pero
   * nunca se leía al generar el archivo Previred real — este campo reemplaza
   * ese propósito con un lugar que el generador SÍ lee.
   */
  codigoActividadSII?: string;

  // Plazos
  fechaInicio?: string; // ISO 8601
  fechaEntregaTerreno?: string; // Hito cero
  plazoDias: number;
  fechaEntregaEstimada?: string; // ISO 8601
  
  // Financiero
  moneda?: "UF" | "CLP";
  presupuestoVenta: number;
  presupuestoMeta?: number; // Lo que permite gastar la empresa
  costoDirectoEstimado: number;
  
  // Vínculos a otros módulos
  licitacionOrigenId?: string; // Si provino del módulo de Licitaciones
  /** Cliente del CRM (`crm_clientes`) al que pertenece la obra; `mandante` queda como texto de respaldo. */
  clienteId?: string;
  propuestaOrigenId?: string; // Si nació de una propuesta aceptada del CRM
  oportunidadOrigenId?: string; // Si nació de una oportunidad del pipeline del CRM
  /** Origen único (licitación, propuesta u oportunidad): evita crear dos proyectos para lo mismo. */
  origenProyecto?: { tipo: "licitacion" | "propuesta" | "oportunidad"; id: string };
  gerenteProyectoId?: string;  // uid del responsable
  
  creadoEn: string;
  actualizadoEn: string;
}
