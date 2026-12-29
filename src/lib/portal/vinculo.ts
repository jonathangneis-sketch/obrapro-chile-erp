/**
 * ¿Terminó la relación laboral? (Portal del Trabajador)
 *
 * `crearFiniquito` deja la ficha «inactivo» con `fechaTermino` al EMITIR el
 * finiquito, antes de que se firme; `finiquitado` es el otro estado de término
 * de `EstadoTrabajador`. Quien salió conserva el acceso a lo suyo, pero no
 * marca asistencia, no pide vacaciones ni ve el directorio.
 */
import { claveDia } from "./fechas";

export const MENSAJE_VINCULO_TERMINADO =
  "Tu contrato figura como terminado. Puedes seguir viendo y firmando tus documentos. Si es un error, avisa a Recursos Humanos.";

export function vinculoTerminado(
  ficha: { estado?: unknown; fechaTermino?: unknown } | null | undefined,
  ahora: Date = new Date(),
): boolean {
  if (!ficha) return true;
  if (ficha.estado !== "inactivo" && ficha.estado !== "finiquitado") {
    return false;
  }
  // Un finiquito emitido por adelantado no corta los últimos días trabajados:
  // hasta la fecha de término (inclusive) la persona sigue en la obra.
  const termino = claveDia(ficha.fechaTermino);
  const hoy = claveDia(ahora);
  return !(termino && hoy && termino >= hoy);
}
