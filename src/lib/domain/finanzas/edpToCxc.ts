import { Timestamp } from "firebase/firestore";

export interface EstadoDePago {
  id: string;
  organizationId: string;
  proyectoId: string;
  montoNeto: number;
  fechaAprobacion: Timestamp;
  estado: 'borrador' | 'revision' | 'aprobado_mandante';
}

export interface CuentaPorCobrar {
  id: string;
  organizationId: string;
  proyectoId: string;
  montoNeto: number;
  clienteId: string; // proyecto.mandanteId
  fechaEmision: Timestamp;
  fechaVencimiento: Timestamp;
  estado: 'pendiente_pago' | 'pagada' | 'vencida';
  edpOrigenId: string;
}

/**
 * Función pura que convierte un Estado de Pago aprobado en una CxC.
 */
export function edpToCxc(edp: EstadoDePago, clienteId: string): CuentaPorCobrar {
  if (edp.estado !== 'aprobado_mandante') {
    throw new Error('Solo EDP aprobados pueden generar CxC');
  }

  // Vencimiento a 30 días
  const fechaVenc = edp.fechaAprobacion.toDate();
  fechaVenc.setDate(fechaVenc.getDate() + 30);

  return {
    id: `cxc_${edp.id}`,
    organizationId: edp.organizationId,
    proyectoId: edp.proyectoId,
    montoNeto: edp.montoNeto,
    clienteId,
    fechaEmision: edp.fechaAprobacion,
    fechaVencimiento: Timestamp.fromDate(fechaVenc),
    estado: 'pendiente_pago',
    edpOrigenId: edp.id
  };
}
