/**
 * Identidad de la obra de ejemplo (liviano: sin dependencias, se usa en el
 * navegador y en el servidor). El contenido de la obra vive en `obraEjemplo.ts`.
 *
 * Una sola obra de ejemplo por organización, con id DETERMINÍSTICO
 * (`obra_ejemplo_{organizationId}`). Las Firestore Rules no dejan crear
 * proyectos desde el navegador, así que nadie puede fabricar otro documento con
 * ese id: marcar `esEjemplo: true` en una obra real no la saca del cupo del plan
 * ni de los reportes.
 */

export const PREFIJO_ID_OBRA_EJEMPLO = "obra_ejemplo_";

/** Nombre visible: empieza con «Ejemplo» para que nadie lo confunda con una obra real. */
export const NOMBRE_OBRA_EJEMPLO = "Ejemplo · Casa habitación de 2 pisos";

/** Texto que acompaña a la obra en la ficha y en los avisos. */
export const AVISO_OBRA_EJEMPLO =
  "Obra de ejemplo con datos ficticios. No cuenta para tu plan, tus cobros ni el resumen de tu empresa.";

export const MENSAJE_EDP_BLOQUEADO_EJEMPLO =
  "Esta es la obra de ejemplo: sus estados de pago no se envían, aprueban, facturan ni cobran. Crea una obra real para hacerlo.";

/** Id de la obra de ejemplo de una organización. */
export function idObraEjemplo(organizationId: string): string {
  return `${PREFIJO_ID_OBRA_EJEMPLO}${organizationId}`;
}

/** ¿El id corresponde a una obra de ejemplo? (para las acciones que solo reciben el id). */
export function esIdObraEjemplo(proyectoId: unknown): boolean {
  return typeof proyectoId === "string" && proyectoId.startsWith(PREFIJO_ID_OBRA_EJEMPLO);
}

/**
 * ¿Este proyecto es LA obra de ejemplo de su organización?
 * Exige la marca y el id determinístico a la vez: la marca sola la podría
 * escribir un editor en cualquier obra para sacarla del cupo del plan.
 */
export function esProyectoEjemplo(p: { id?: unknown; organizationId?: unknown; esEjemplo?: unknown } | null | undefined): boolean {
  if (!p || p.esEjemplo !== true) return false;
  return typeof p.organizationId === "string" && p.id === idObraEjemplo(p.organizationId);
}

