import { z } from "zod";

export const InvoiceCreateSchema = z.object({
  organizationId: z.string().uuid("El tenant ID debe ser un UUID válido"),
  montoNeto: z.number().positive("El monto neto debe ser mayor a 0"),
  tasaIva: z.number().min(0).max(1),
  retencion: z.number().min(0).max(1),
});

export const InvoiceResponseSchema = z.object({
  id: z.string(),
  organizationId: z.string().uuid(),
  montoNeto: z.number(),
  tasaIva: z.number(),
  montoIva: z.number(),
  retencion: z.number(),
  montoRetencion: z.number(),
  montoTotal: z.number(),
  estado: z.string().default("EMITIDA"),
  createdAt: z.date().or(z.string()),
});
