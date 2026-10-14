/**
 * Contrato del formulario "Agenda una demo" (landing pública).
 *
 * Lo comparten el modal (validación en el navegador, mismos mensajes) y
 * `POST /api/leads` (validación real, la única que cuenta). No importa nada de
 * servidor: se puede cargar desde un componente cliente.
 */
import { z } from "zod";

export const LEAD_LIMITES = {
  email: 254,
  empresa: 120,
  nombre: 100,
  mensaje: 1000,
} as const;

/** Orígenes válidos: de qué botón de la landing salió la solicitud. */
export const LEAD_ORIGENES = ["hero", "nav", "precios", "cierre", "otro"] as const;
export type LeadOrigen = (typeof LEAD_ORIGENES)[number];

export const leadSchema = z.object({
  email: z
    .string({ error: "Ingresa tu correo." })
    .trim()
    .toLowerCase()
    .max(LEAD_LIMITES.email, { error: "El correo es demasiado largo." })
    .pipe(z.email({ error: "Ingresa un correo válido." })),
  empresa: z
    .string({ error: "Ingresa el nombre de la empresa." })
    .trim()
    .min(2, { error: "El nombre de la empresa es muy corto." })
    .max(LEAD_LIMITES.empresa, { error: "El nombre de la empresa es demasiado largo." }),
  nombre: z
    .string()
    .trim()
    .max(LEAD_LIMITES.nombre, { error: "El nombre es demasiado largo." })
    .optional()
    .transform((v) => (v ? v : undefined)),
  mensaje: z
    .string()
    .trim()
    .max(LEAD_LIMITES.mensaje, { error: "El mensaje es demasiado largo." })
    .optional()
    .transform((v) => (v ? v : undefined)),
  origen: z.enum(LEAD_ORIGENES).optional().default("otro"),
  /**
   * Honeypot: campo invisible para personas ("Sitio web"). Un bot que rellena
   * todo lo que ve lo completa; una persona nunca. No se valida aquí a
   * propósito: se detecta con `esSpam` para poder responder "éxito" sin guardar
   * nada y no darle pistas al bot.
   */
  website: z.string().optional(),
});

/** Lo que el formulario captura (antes de normalizar). */
export type LeadEntrada = z.input<typeof leadSchema>;
/** Lead ya validado y normalizado. */
export type Lead = z.output<typeof leadSchema>;

/** `true` si el honeypot venía relleno: se descarta en silencio. */
export function esSpam(lead: { website?: string | undefined }): boolean {
  return typeof lead.website === "string" && lead.website.trim().length > 0;
}

/** Mensajes por campo, para devolver al cliente y pintar bajo cada input. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = String(issue.path[0] ?? "formulario");
    if (!(campo in out)) out[campo] = issue.message;
  }
  return out;
}
