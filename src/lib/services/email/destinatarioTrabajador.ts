/**
 * Correo de contacto REAL de un trabajador, para hacerle llegar sus avisos
 * (liquidaciones, contratos, finiquitos, vacaciones).
 *
 * ── Por qué el correo del portal ya no va primero ────────────────────────────
 * Las cuentas que RRHH habilita "por RUT" usan un correo SINTÉTICO
 * (`123456785@portal.obrapro.cl`) que NO es un buzón real: se inventó solo para
 * que Firebase Auth tuviera un identificador con el que crear la cuenta. Antes
 * este helper —y `resolverEmailTrabajador`— preferían ese correo por sobre el
 * personal, así que la liquidación de un trabajador habilitado por RUT se
 * enviaba a una dirección que no existe: el correo nunca llegaba y, como Resend
 * lo aceptaba igual, `notificadaEn` quedaba marcado y nadie volvía a intentarlo.
 *
 * El orden correcto para AVISOS es el de los correos de verdad:
 *   1. correo personal (es del trabajador, no de la empresa);
 *   2. correo de empresa (corporativo, si la empresa se lo da);
 *   3. `portalEmail` SOLO si es un correo real (invitación por correo).
 *
 * La cuenta con la que el trabajador ENTRA al portal sigue siendo su RUT: eso lo
 * resuelve `loginPortal.ts` + `/api/portal/login`. Aquí solo se decide a qué
 * dirección se le puede escribir.
 *
 * Devuelve `null` si la ficha no tiene ningún correo real (no se inventa un
 * destinatario: mejor no prometer un aviso que enviarlo al vacío).
 */

/** Dominio de las cuentas sintéticas de RUT (no son buzones reales). */
export const DOMINIO_CUENTA_PORTAL = "@portal.obrapro.cl";

/** ¿Es un correo sintético de cuenta de portal (no recibe correo)? */
export function esCorreoSinteticoPortal(
  email: string | null | undefined,
): boolean {
  return (
    typeof email === "string" &&
    email.trim().toLowerCase().endsWith(DOMINIO_CUENTA_PORTAL)
  );
}

interface CorreosTrabajador {
  portalEmail?: string | null;
  emailPersonal?: string | null;
  emailEmpresa?: string | null;
}

/** ¿Parece un correo al que se le pueda escribir? */
function utilizable(valor: string | null | undefined): string | null {
  const c = (valor ?? "").trim();
  if (!c || !c.includes("@")) return null;
  if (esCorreoSinteticoPortal(c)) return null;
  return c;
}

export function correoDeTrabajador(
  t: CorreosTrabajador | null | undefined,
): string | null {
  if (!t) return null;
  return (
    utilizable(t.emailPersonal) ??
    utilizable(t.emailEmpresa) ??
    utilizable(t.portalEmail) ??
    null
  );
}
