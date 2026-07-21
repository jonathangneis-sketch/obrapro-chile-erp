/**
 * ObraPro Chile — Tipos de Dominio: Bodega
 * Módulo: Inventario + Recepción de OC + Movimientos
 */

import type { Timestamp } from "firebase/firestore";

// ── Item de inventario ────────────────────────────────────────────────────────

export interface ItemBodega {
  id: string;
  proyectoId: string;
  nombre: string;
  descripcion?: string;
  unidad: string;
  stockActual: number;
  stockCritico: number; // alerta cuando stockActual <= stockCritico
  precioUnitarioRef: number; // precio de referencia (última OC)
  ocReferencia?: string; // última OC que abasteció este ítem
  partidasVinculadas: string[]; // IDs de partidas APU que consumen este material
  categoria?: string; // "hormigón", "acero", "eléctrico", etc.
  creadoEn: Timestamp;
  actualizadoEn: Timestamp;
}

export type ItemBodegaInput = Omit<
  ItemBodega,
  "id" | "proyectoId" | "stockActual" | "creadoEn" | "actualizadoEn"
>;

// ── Movimiento ────────────────────────────────────────────────────────────────

export type TipoMovimiento = "ENTRADA" | "SALIDA" | "AJUSTE";

export const TIPO_MOVIMIENTO_LABEL: Record<TipoMovimiento, string> = {
  ENTRADA: "Entrada",
  SALIDA: "Salida",
  AJUSTE: "Ajuste",
};

export const TIPO_MOVIMIENTO_COLOR: Record<TipoMovimiento, string> = {
  ENTRADA: "#16a34a", // green
  SALIDA: "#dc2626", // red
  AJUSTE: "#d97706", // amber
};

export interface MovimientoBodega {
  id: string;
  proyectoId: string;
  itemId: string;
  itemNombre: string; // desnormalizado
  tipo: TipoMovimiento;
  cantidad: number; // siempre positivo; la dirección la da el tipo
  stockAnterior: number;
  stockResultante: number;
  ocId?: string; // si viene de recepción de OC
  ocNumero?: string; // desnormalizado
  responsableUid: string;
  responsableNombre: string; // desnormalizado
  partidaId?: string; // Enlace obligatorio para SALIDA
  partidaCodigo?: string; // Desnormalizado para auditoría
  observacion?: string;
  fecha: Timestamp;
}

// ── Recepción de OC ───────────────────────────────────────────────────────────

export interface ItemRecepcion {
  itemOCId: string; // id del ItemOC en la OC
  descripcion: string;
  unidad: string;
  cantidadPedida: number;
  cantidadRecibida: number; // puede ser parcial
}

export interface RecepcionOC {
  ocId: string;
  ocNumero: string;
  proyectoId: string;
  items: ItemRecepcion[];
  observacion?: string;
  responsableUid: string;
  responsableNombre: string;
  fechaRecepcion: Timestamp;
}

// ── Alertas ───────────────────────────────────────────────────────────────────

export interface AlertaBodega {
  itemId: string;
  itemNombre: string;
  unidad: string;
  stockActual: number;
  stockCritico: number;
  deficit: number; // stockCritico - stockActual
}
