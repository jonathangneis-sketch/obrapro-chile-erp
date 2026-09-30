import { BaseEntity } from "@/types/core";

export type EstadoPropuesta = 
  | "EN_PREPARACION" // Borrador interno, calculando APUs
  | "ENVIADA"        // PDF enviado al cliente
  | "APROBADA"       // Cliente aceptó
  | "RECHAZADA";     // Cliente rechazó

export interface ClientePropuesta {
  nombre: string;
  rut?: string;
  contacto: string;
  email: string;
  telefono: string;
}

export interface ArchivoPropuesta {
  url: string;
  tipo: "plano" | "foto" | "documento";
  nombre: string;
}

export interface ItemCotizado {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number; // Costo directo unitario
  subtotal: number;       // cantidad * precioUnitario
  fuente: "BASE_PROPIA" | "IA" | "MANUAL";
}

/**
 * Entidad Root del Motor de Cotizaciones (CRM B2B)
 */
export interface PropuestaComercial extends BaseEntity {
  cliente: ClientePropuesta;
  descripcion: string; // Requerimiento bruto (ej: "Galpón 300m2")
  
  archivos: ArchivoPropuesta[];
  items: ItemCotizado[];
  
  // Financiero
  costoDirecto: number;   // Suma de los subtotales de los items
  gastosGenerales: number; // Porcentaje (ej: 15)
  utilidad: number;        // Porcentaje (ej: 10)
  impuestos: number;       // Porcentaje (ej: 19 para IVA)
  precioVenta: number;     // Total final a cobrar al cliente
  
  estado: EstadoPropuesta;
  
  // Fechas y Trazabilidad
  creadoEn: string;
  actualizadoEn: string;
  fechaEnvio?: string;
  fechaValidez?: string;
  fechaAprobacion?: string;

  // Vínculos del registro rápido (pantalla Propuestas) — opcionales
  clienteId?: string;
  oportunidadId?: string;
  proyecto?: string;
  
  // Vínculo E2E: Si se aprueba, se convierte en un Proyecto real
  proyectoGeneradoId?: string; 
}
