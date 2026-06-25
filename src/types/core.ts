import { Timestamp } from "firebase/firestore";

export type RolObrasPro =
  | 'SUPER_ADMIN'        // Dueño de la cuenta (ve todo)
  | 'ADMIN'              // Administrador de la empresa
  | 'GERENTE_PROYECTO'   // Ve y gestiona sus proyectos
  | 'JEFE_TERRENO'       // Solo su obra, solo campo
  | 'PRESUPUESTADOR'     // APU, itemizado, cubicaciones
  | 'RRHH'               // Personal, liquidaciones, asistencia
  | 'CONTADOR'           // Finanzas, facturas, F29
  | 'BODEGUERO'          // Inventario, órdenes de compra
  | 'ITO'                // Solo lectura + observaciones
  | 'CLIENTE'            // Portal cliente (solo su proyecto)
  | 'SUBCONTRATISTA';    // Ve solo su subcontrato + sus EDPs

export interface BaseEntity {
  id: string;
  organizationId: string;
  _ts?: unknown;
}

export interface UnidadMedida {
  codigo: 'm2' | 'm3' | 'ml' | 'kg' | 'ton' | 'gl' | 'un' | 'pt';
  descripcion: string;
}

export interface Material extends BaseEntity {
  codigo: string;
  descripcion: string;
  unidad: UnidadMedida;
  precioUnitario: number;
  proveedorPreferidoId?: string;
  stockActual?: number;
  stockMinimo?: number;
}

export interface Partida extends BaseEntity {
  proyectoId: string;
  codigo: string;          // ej: "2.1.3"
  descripcion: string;
  unidad: UnidadMedida;
  cantidad: number;
  precioUnitario: number;
  avanceReal: number;      // 0 a 100
  apuId?: string;
  ganttTareaId?: string;
}

export type ModuloOrigen =
  | 'especialidades' | 'apu' | 'itemizado' | 'presupuesto'
  | 'gantt' | 'parte_diario' | 'estados_pago' | 'bodega';

export type ModuloDestino =
  | 'apu' | 'itemizado' | 'presupuesto' | 'gantt'
  | 'parte_diario' | 'estados_pago' | 'cxc' | 'f29'
  | 'bodega' | 'liquidaciones' | 'ordenes_compra';

export type TipoEvento =
  | 'MATERIAL_CALCULADO'      // Especialidad -> APU
  | 'APU_APROBADO'            // APU -> Itemizado
  | 'PARTIDA_PROGRAMADA'      // Itemizado -> Gantt
  | 'AVANCE_REGISTRADO'       // Parte Diario -> EDP
  | 'EDP_APROBADO'            // EDP -> CxC
  | 'FACTURA_EMITIDA'         // CxC -> F29
  | 'MATERIAL_CONSUMIDO'      // Parte Diario -> Bodega
  | 'HH_REGISTRADAS'          // Parte Diario -> Liquidaciones
  | 'REQUERIMIENTO_COMPRA';   // Especialidades -> OC

export interface EventoIntegracion extends BaseEntity {
  origen: ModuloOrigen;
  destino: ModuloDestino;
  entidadId: string;
  tipo: TipoEvento;
  payload: Record<string, unknown>;
  procesado: boolean;
  creadoEn: Timestamp;
}

export type TipoAlerta =
  | 'STOCK_MINIMO'           // Bodega bajo minimo
  | 'PERMISO_POR_VENCER'     // DOM vence en X dias
  | 'EDP_SIN_APROBAR'        // Mas de 7 dias sin aprobar
  | 'PARTIDA_ATRASADA'       // Gantt en rojo
  | 'NC_ABIERTA'             // No conformidad sin cerrar
  | 'LIQUIDACION_PENDIENTE'  // Fin de mes sin liquidar
  | 'FACTURA_VENCIDA'        // CxC vencida sin pago
  | 'TRABAJADOR_SIN_CONTRATO';// RRHH sin documento

export interface Alerta extends BaseEntity {
  tipo: TipoAlerta;
  nivel: 'critico' | 'advertencia' | 'info';
  mensaje: string;
  modulo: ModuloOrigen;
  entidadId: string;
  url: string;           // link directo al problema
  resuelta: boolean;
  creadoEn: Timestamp;
}
