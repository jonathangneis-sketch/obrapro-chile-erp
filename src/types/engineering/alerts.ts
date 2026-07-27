export type AlertaOrigen = 'SANITARIO' | 'ELECTRICO' | 'SUELOS' | 'TOPOGRAFIA';
export type AlertaImpactoCosto = 'ALTO' | 'MEDIO' | 'BAJO' | 'DESCONOCIDO';
export type AlertaEstadoResolucion = 'PENDIENTE' | 'ASUMIDO_EN_PRESUPUESTO' | 'RECHAZADO';

export interface AlertaPresupuesto {
  id_alerta: string;
  id_proyecto: string;
  origen: AlertaOrigen;
  mensaje_tecnico: string;
  impacto_costo: AlertaImpactoCosto;
  estado_resolucion: AlertaEstadoResolucion;
  fecha_creacion: string;
}

export interface EngineeringUpdatePayload {
  projectId: string;
  disciplina: AlertaOrigen | string;
  data: any; // Contains the specific parameters (e.g., UEH, RIC norm)
  isCriticalAlert: boolean;
  alertMessage?: string;
  impactLevel?: AlertaImpactoCosto;
}
