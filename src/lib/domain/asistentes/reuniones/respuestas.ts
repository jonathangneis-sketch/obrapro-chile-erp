/**
 * Formas de lo que devuelven las rutas de reuniones (contrato servidor ↔ cliente).
 */

import type {
  CompromisoConEstado,
  EstadoCompromiso,
  PpcConfirmado,
  Reunion,
  ResultadoPpc,
  Segmento,
  TipoReunion,
} from "./tipos";
import type { EstadoAsistente } from "@/lib/ai/asistentes/tipos";

export interface ResumenReunion {
  id: string;
  titulo: string;
  fecha: string;
  hora: string | null;
  tipo: TipoReunion;
  estado: EstadoAsistente;
  asistentes: number;
  tieneTranscripcion: boolean;
  tieneActa: boolean;
  ppc: number | null;
  ppcSemana: string | null;
  compromisos: Record<EstadoCompromiso, number>;
}

export interface ListaReuniones {
  reuniones: ResumenReunion[];
  /** Compromisos de TODA la obra, por estado efectivo hoy. */
  compromisos: Record<EstadoCompromiso, number>;
}

export interface DetalleReunion {
  reunion: Reunion;
  segmentos: Segmento[];
  compromisos: CompromisoConEstado[];
}

export interface RespuestaPpc {
  calculo: ResultadoPpc;
  /** Lo ya confirmado en la reunión para esa semana, si coincide. */
  confirmado: PpcConfirmado | null;
}

export interface RespuestaConfirmarPpc {
  reunion: Reunion;
  descartadas: { tarjetaId: string; motivo: string }[];
}

export interface RespuestaActa {
  reunion: Reunion;
  /** `true` si se devolvió el acta ya generada con las mismas entradas (no se gastó una consulta). */
  desdeCache: boolean;
}

export interface RespuestaCompromisos {
  compromisos: CompromisoConEstado[];
  resumen: Record<EstadoCompromiso, number>;
}
