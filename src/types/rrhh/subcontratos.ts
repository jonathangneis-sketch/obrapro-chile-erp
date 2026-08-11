import { Timestamp } from "firebase/firestore";

export type EstadoF30_1 = 'VIGENTE' | 'VENCIDO' | 'CON_ANOTACIONES';
export type EstadoPrevired = 'PAGADO' | 'DECLARADO_NO_PAGADO' | 'NO_REGISTRA';

export interface EmpresaSubcontratista {
  id_subcontrato: string;
  rut_empresa: string;
  razon_social: string;
  especialidad: string;
  estado_f30_1: EstadoF30_1;
  fecha_vencimiento_f30_1: string; // ISO 8601 Timestamp
  bloqueo_estado_pago: boolean; // Triggered if F30-1 is expired or issues exist
  // Campos extra para la UI
  total_trabajadores?: number;
  trabajadores_con_problemas?: number;
}

export interface NominaTrabajadoresSubcontrato {
  id_trabajador: string;
  id_subcontrato: string;
  rut_trabajador: string;
  nombre_completo: string;
  estado_previred_mes_anterior: EstadoPrevired;
  charla_odi_firmada: boolean;
}

export interface Subcontrato {
  id: string;
  organizationId: string;
  proyectoId: string;
  rutEmpresa: string;
  razonSocial: string;
  especialidad: string;
  montoTotal: number;
  fechaInicio: Timestamp;
  fechaTermino?: Timestamp;
  estado: "vigente" | "terminado" | "suspendido";
  vencimientoF30?: string; // YYYY-MM-DD
  vencimientoF30_1?: string; // YYYY-MM-DD
  tasaSiniestralidad?: number;
  estadoPreviredMesAnterior?: "al_dia" | "con_deuda" | "no_verificado";
  retencionAplicada: number;
  porcentajeRetencionGarantia?: number;
  bloqueoEstadoPago: boolean;
  documentosRespaldo?: {
    tipo: string;
    url: string;
    fecha: Timestamp;
  }[];
  creadoEn: string;
  _ts?: unknown;
}

export interface AprobacionPago {
  id: string;
  organizationId: string;
  subcontratoId: string;
  montoAPagar: number;
  retenciones: number;
  retencionAplicada: number;
  estado: "borrador" | "aprobado" | "rechazado";
  motivoRechazo?: string;
  fechaAprobacion?: string;
  aprobadoPor?: string;
  cumplimientoPrevired: boolean;
  cumplimientoF30_1: boolean;
}
