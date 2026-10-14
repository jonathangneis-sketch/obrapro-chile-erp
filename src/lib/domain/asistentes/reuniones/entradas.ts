/**
 * Esquemas (zod) de lo que el cliente puede enviar a las rutas de reuniones.
 * Todo con tope de largo: un campo sin límite es un documento de Firestore de
 * 1 MiB esperando a pasar. Nada de lo que decide el servidor (estado de
 * verificación de citas, PPC, trazabilidad, organización) se acepta aquí.
 */

import { z } from "zod";
import { CAUSAS_INCUMPLIMIENTO, TIPOS_REUNION } from "./tipos";
import { esFechaISO } from "./fechas";

const fecha = z.string().refine(esFechaISO, "Fecha inválida (use AAAA-MM-DD).");
const fechaONull = fecha.nullable();
const texto = (max: number) => z.string().trim().max(max);

export const AsistenteSchema = z.object({
  nombre: texto(120).min(1),
  cargo: texto(120).optional(),
  empresa: texto(120).optional(),
  email: texto(254).optional(),
  presente: z.boolean(),
});

export const ItemAgendaManualSchema = z.object({
  id: z.string().max(60).optional(),
  titulo: texto(200).min(1),
  detalle: texto(600).nullable().optional(),
  responsable: texto(120).nullable().optional(),
});

export const ReunionCrearSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  titulo: texto(160).optional(),
  fecha,
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  lugar: texto(160).nullable().optional(),
  tipo: z.enum(TIPOS_REUNION),
  asistentes: z.array(AsistenteSchema).max(60).optional(),
});
export type ReunionCrear = z.infer<typeof ReunionCrearSchema>;

export const ReunionEditarSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  titulo: texto(160).optional(),
  fecha: fecha.optional(),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  lugar: texto(160).nullable().optional(),
  tipo: z.enum(TIPOS_REUNION).optional(),
  asistentes: z.array(AsistenteSchema).max(60).optional(),
  /** Solo los ítems agregados a mano: los generados no se editan, se regeneran. */
  agendaManual: z.array(ItemAgendaManualSchema).max(20).optional(),
});
export type ReunionEditar = z.infer<typeof ReunionEditarSchema>;

export const CompromisoCrearSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  reunionId: z.string().max(128).nullable().optional(),
  descripcion: texto(1000).min(1),
  responsable: texto(120).min(1),
  fechaCompromiso: fechaONull.optional(),
  nota: texto(500).nullable().optional(),
});

export type CompromisoCrearEntrada = z.infer<typeof CompromisoCrearSchema>;

export const CompromisoEditarSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  descripcion: texto(1000).min(1).optional(),
  responsable: texto(120).min(1).optional(),
  fechaCompromiso: fechaONull.optional(),
  nota: texto(500).nullable().optional(),
  /** Solo se guarda abierto|cumplido: `vencido` lo calcula el código por fecha. */
  estado: z.enum(["abierto", "cumplido"]).optional(),
});

export type CompromisoEditarEntrada = z.infer<typeof CompromisoEditarSchema>;

export const PpcConfirmarSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  /** Cualquier fecha de la semana a confirmar: el servidor deduce lunes–domingo. */
  semana: fecha,
  causas: z
    .array(
      z.object({
        tarjetaId: z.string().min(1).max(128),
        causa: z.enum(CAUSAS_INCUMPLIMIENTO),
        nota: texto(300).nullable().optional(),
        origen: z.enum(["ia", "manual"]).optional(),
      }),
    )
    .max(200),
});

export const CambioEstadoSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  estado: z.enum(["borrador", "revisado", "emitido"]),
  /** La persona vio que hay citas «No verificadas» y aun así revisa el acta. */
  confirmarNoVerificadas: z.boolean().optional(),
});

export type CambioEstadoEntrada = z.infer<typeof CambioEstadoSchema>;

export const CorreoEnviarSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  destinatarios: z.array(z.string().trim().toLowerCase().max(254)).min(1).max(20),
  asunto: texto(200).min(1),
  cuerpo: texto(8000).min(1),
  /** Tiene que ser exactamente `true`: es el «sí, envíalo» explícito de la persona. */
  confirmado: z.literal(true),
});

export const TranscripcionTextoSchema = z.object({
  proyectoId: z.string().min(1).max(128),
  texto: z.string().min(1).max(700_000),
  formato: z.enum(["pegado", "txt", "vtt", "srt"]).optional(),
  nombreArchivo: texto(200).optional(),
});
