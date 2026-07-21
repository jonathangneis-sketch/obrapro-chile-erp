import { BaseEntity } from "./core";

export type EstadoEDP = "BORRADOR" | "EN_REVISION" | "APROBADO" | "FACTURADO";

export interface LineaEDP {
  partidaId: string;
  codigoPartida: string;
  descripcionPartida: string;
  unidad: string;
  precioUnitario: number;
  cantidadTotal: number;
  cantidadEjecutadaAnterior: number; // Histórico antes de este corte
  cantidadEjecutadaPeriodo: number; // Avance real a cobrar (Progreso de este mes)
  cantidadAcumulada: number; // Anterior + Periodo
  montoCobrarPeriodo: number; // cantidadEjecutadaPeriodo * precioUnitario
}

export interface EstadoPago extends BaseEntity {
  empresaId: string;
  proyectoId: string;
  subcontratoId?: string; // Si es un EDP de un subcontratista
  numeroEDP: number;
  fechaCorte: string; // ISO String o formato de visualización

  // Montos
  montoTotalBruto: number; // Suma de montoCobrarPeriodo de todas las líneas
  porcentajeRetencion: number; // ej. 0.10 (10%)
  montoRetencion: number; // montoTotalBruto * porcentajeRetencion
  montoLiquidoAPagar: number; // montoTotalBruto - montoRetencion
  montoAnticipoAmortizado?: number;

  estado: EstadoEDP;
  lineas: LineaEDP[];

  creadoPor: string;
  creadoEn: string;
  aprobadoPor?: string;
  aprobadoEn?: string;
}
