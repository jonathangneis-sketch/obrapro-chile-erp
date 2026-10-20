/**
 * Aviso de portal cuando el trabajador sale de la empresa (P6).
 *
 * ── El problema ─────────────────────────────────────────────────────────────
 * `RRHHDocumentosRepository.crearFiniquito` deja al trabajador «inactivo» en la
 * misma escritura atómica en que nace el finiquito, pero la cuenta del Portal
 * del Trabajador sigue viva: liquidaciones, documentos e historial quedan
 * disponibles indefinidamente después del término de la relación laboral.
 *
 * ── Por qué NO se revoca solo ───────────────────────────────────────────────
 * El finiquito se entrega y se firma POR EL PORTAL
 * (`/api/portal/finiquitos/[id]/firmar`). Cortar el acceso en el mismo acto en
 * que se emite el finiquito dejaría al trabajador sin poder leerlo ni firmarlo
 * — el documento legal que da por cerrada la relación quedaría sin su firma, y
 * el trabajador sin poder revisar las causales del Art. 159/160/161 CT.
 *
 * ── La decisión (opción 2) ──────────────────────────────────────────────────
 * Revocación MANUAL ASISTIDA: no se toca el portal al emitir el finiquito, y la
 * ficha de RR.HH. muestra esta instrucción. RR.HH. revoca el acceso desde el
 * mismo botón «Revocar acceso» de la tarjeta una vez que el documento está
 * firmado o ratificado ante ministro de fe (Art. 177 CT). Sin lecturas extra en
 * Firestore por request y sin jobs de fondo.
 */

export interface DatosAvisoPortalFiniquito {
  /** Estado del trabajador en su ficha (`Trabajador.estado`). */
  estado?: string;
  /** ¿Tiene cuenta de portal activa? (`Boolean(trabajador.portalUid)`). */
  tienePortal: boolean;
}

/**
 * Estados que implican que la relación laboral terminó. `crearFiniquito` marca
 * «inactivo»; «finiquitado» es el estado explícito del tipo `EstadoTrabajador`.
 */
const ESTADOS_DE_TERMINO = new Set(["inactivo", "finiquitado"]);

/**
 * Devuelve el texto del aviso si corresponde, o `null` si no hay nada que
 * advertir (el trabajador sigue activo, o ya no tiene portal que revocar).
 */
export function avisoPortalFiniquito({
  estado,
  tienePortal,
}: DatosAvisoPortalFiniquito): string | null {
  if (!tienePortal) return null;
  if (!estado || !ESTADOS_DE_TERMINO.has(estado)) return null;

  return "El trabajador mantiene acceso al portal para revisar y firmar su finiquito. Podrás revocar el acceso definitivamente desde esta ficha una vez que el documento esté firmado o ratificado.";
}
