/**
 * Edición humana de un riesgo (principio 6: la persona manda). Solo se pueden
 * cambiar textos, severidad, estado y nota. La CITA y su verificación no son
 * editables jamás: si la persona cree que la cita está mal, descarta el riesgo.
 */
import { z } from "zod";
import { ESTADOS_RIESGO, SEVERIDADES } from "./constantes";
import type { RiesgoContrato } from "./tipos";

export const CambiosRiesgoSchema = z
  .object({
    titulo: z.string().trim().min(1).max(200).optional(),
    descripcion: z.string().trim().min(1).max(2000).optional(),
    accionSugerida: z.string().trim().max(1000).optional(),
    severidad: z.enum(SEVERIDADES).optional(),
    estado: z.enum(ESTADOS_RIESGO).optional(),
    nota: z.string().trim().max(1000).optional(),
  })
  .strict();
export type CambiosRiesgo = z.infer<typeof CambiosRiesgoSchema>;

export function aplicarCambiosRiesgo(riesgo: RiesgoContrato, cambios: CambiosRiesgo): RiesgoContrato {
  const sig: RiesgoContrato = { ...riesgo };
  let editado = riesgo.editado;

  if (cambios.titulo !== undefined && cambios.titulo !== riesgo.titulo) {
    sig.titulo = cambios.titulo;
    editado = true;
  }
  if (cambios.descripcion !== undefined && cambios.descripcion !== riesgo.descripcion) {
    sig.descripcion = cambios.descripcion;
    editado = true;
  }
  if (cambios.accionSugerida !== undefined && cambios.accionSugerida !== riesgo.accionSugerida) {
    sig.accionSugerida = cambios.accionSugerida;
    editado = true;
  }
  if (cambios.severidad !== undefined && cambios.severidad !== riesgo.severidad) {
    sig.severidadOriginal = riesgo.severidadOriginal ?? riesgo.severidad;
    sig.severidad = cambios.severidad;
    editado = true;
  }
  if (cambios.nota !== undefined) {
    if (cambios.nota) sig.nota = cambios.nota;
    else delete sig.nota;
  }
  if (cambios.estado !== undefined) sig.estado = cambios.estado;
  sig.editado = editado;
  return sig;
}
