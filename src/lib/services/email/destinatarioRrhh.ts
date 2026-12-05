/**
 * OBRAPRO CHILE — A quién se le escribe en RRHH de una organización.
 *
 * Una sola regla para los tres avisos que van al responsable de RRHH (denuncia
 * Ley Karin, plazos legales y vencimientos): `emailRrhh` → `emailContacto` →
 * `emailAdmin`. Antes cada uno tenía su copia y la de vencimientos usaba `??`
 * sin recortar, así que un `emailRrhh: ""` guardado desde un formulario ganaba
 * sobre el correo de contacto y la organización quedaba sin aviso.
 *
 * Se ignoran los campos vacíos, con solo espacios, que no sean texto o que no
 * tengan forma de correo (la validación es laxa a propósito, igual que la del
 * transporte: solo frena lo que con certeza no es una dirección). Devuelve la
 * dirección ya recortada o `null` si la organización no tiene ninguna.
 */
export interface CorreosOrganizacionRrhh {
  emailRrhh?: unknown;
  emailContacto?: unknown;
  emailAdmin?: unknown;
}

function parecidoACorreo(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  const d = valor.trim();
  if (d.length < 3 || d.length > 254 || d === "null" || d === "undefined") return false;
  const arroba = d.indexOf("@");
  return arroba > 0 && arroba < d.length - 1;
}

export function resolverDestinatarioRrhh(
  org: CorreosOrganizacionRrhh | null | undefined,
): string | null {
  if (!org) return null;
  for (const candidato of [org.emailRrhh, org.emailContacto, org.emailAdmin]) {
    if (parecidoACorreo(candidato)) return candidato.trim();
  }
  return null;
}
