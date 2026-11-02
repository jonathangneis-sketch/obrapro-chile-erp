/**
 * OBRAPRO CHILE — Tokens y enlace firmado para cotización sin cuenta de proveedor.
 *
 * Permite a un proveedor externo cotizar ítems solicitados sin requerir login en el ERP.
 * Seguridad:
 * - Token opaco de alta entropía.
 * - Fecha de expiración estricta (no mayor a 15 días o a la fecha límite de la cotización).
 * - Límite de intentos de envío (máximo 5) para prevenir fuerza bruta o spam.
 * - Mínimo privilegio: la vista pública NO expone montos presupuestados, otros proveedores ni datos internos.
 */

import { randomBytes } from "crypto";

export interface TokenCotizacionProveedor {
  id: string; // Token ID
  token: string;
  organizationId: string;
  cotizacionId: string;
  proveedorId: string;
  proveedorNombre: string;
  proveedorEmail?: string;
  fechaCreacion: string; // ISO
  fechaExpiracion: string; // ISO
  intentos: number;
  maxIntentos: number;
  respondida: boolean;
  respondidaEn?: string; // ISO
}

export interface ItemCotizacionPublica {
  itemSolicitudId: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
}

export interface CotizacionPublicaVista {
  titulo: string;
  descripcion?: string;
  moneda: "CLP" | "UF" | "USD";
  fechaLimite?: string;
  proveedorNombre: string;
  items: ItemCotizacionPublica[];
}

export type VistaPublicaCotizacion = CotizacionPublicaVista;

export interface OfertaProveedorPublicaInput {
  token: string;
  plazoEntregaDias?: number;
  validezOfertaDias?: number;
  formaPago?: string;
  notas?: string;
  items: Array<{
    itemSolicitudId: string;
    precioUnitario: number;
    cantidadDisponible?: number;
    observaciones?: string;
  }>;
}

export const MAX_INTENTOS_DEFECTO = 5;
export const DIAS_EXPIRACION_DEFECTO = 7;

/** Genera un token criptográficamente seguro de 32 bytes (64 caracteres hex). */
export function generarTokenSeguro(): string {
  return randomBytes(32).toString("hex");
}

/** Calcula la fecha de expiración por defecto en formato ISO. */
export function calcularFechaExpiracion(diasValidez: number = DIAS_EXPIRACION_DEFECTO): string {
  const ahora = new Date();
  ahora.setDate(ahora.getDate() + diasValidez);
  return ahora.toISOString();
}

/**
 * Valida si un token está activo y apto para recibir ofertas.
 */
export function validarTokenActivo(tokenData: TokenCotizacionProveedor): {
  valido: boolean;
  motivo?: string;
} {
  if (tokenData.intentos >= tokenData.maxIntentos) {
    return {
      valido: false,
      motivo: "Se ha superado el número máximo de intentos permitidos para este enlace.",
    };
  }

  const ahora = new Date().getTime();
  const expira = new Date(tokenData.fechaExpiracion).getTime();
  if (ahora > expira) {
    return {
      valido: false,
      motivo: "El enlace de cotización ha expirado. Contacta al emisor de la obra para solicitar una prórroga.",
    };
  }

  return { valido: true };
}

/**
 * Filtra los datos de la cotización para entregar únicamente lo estrictamente
 * necesario al proveedor (zero-knowledge de costos internos o competidores).
 */
export function construirVistaPublicaCotizacion(
  cotizacion: {
    titulo: string;
    descripcion?: string;
    moneda: "CLP" | "UF" | "USD";
    fechaLimite?: string;
    items: Array<{ id: string; descripcion: string; unidad: string; cantidad: number }>;
  },
  proveedorNombre: string,
): CotizacionPublicaVista {
  return {
    titulo: cotizacion.titulo,
    descripcion: cotizacion.descripcion,
    moneda: cotizacion.moneda,
    fechaLimite: cotizacion.fechaLimite,
    proveedorNombre,
    items: cotizacion.items.map((i) => ({
      itemSolicitudId: i.id,
      descripcion: i.descripcion,
      unidad: i.unidad,
      cantidad: i.cantidad,
    })),
  };
}
