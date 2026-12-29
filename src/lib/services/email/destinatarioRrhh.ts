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
 * transporte: solo frena lo que con certeza no es una dirección o lo que nunca
 * puede recibir correo, como `example.com`). Devuelve la
 * dirección ya recortada o `null` si la organización no tiene ninguna.
 */
export interface CorreosOrganizacionRrhh {
  emailRrhh?: unknown;
  emailContacto?: unknown;
  emailAdmin?: unknown;
}

/**
 * Dominios reservados para documentación y pruebas (RFC 2606 y RFC 6761): nunca
 * reciben correo y Resend rechaza el envío completo ("Invalid `to` field"). El
 * 29-dic-2026 la revisión de vencimientos falló en una organización porque uno
 * de sus correos era de `example.com`: ahora se ignoran y se pasa al siguiente
 * de la lista (o al administrador), igual que un campo vacío.
 */
const DOMINIOS_RESERVADOS = ["example.com", "example.net", "example.org"] as const;
const TLD_RESERVADOS = ["example", "test", "invalid", "localhost"] as const;

export function esDominioReservado(correo: string): boolean {
  const dominio = correo.slice(correo.lastIndexOf("@") + 1).trim().toLowerCase().replace(/\.+$/, "");
  if (!dominio) return false;
  if (DOMINIOS_RESERVADOS.some((d) => dominio === d || dominio.endsWith(`.${d}`))) return true;
  const tld = dominio.slice(dominio.lastIndexOf(".") + 1);
  return (TLD_RESERVADOS as readonly string[]).includes(tld);
}

export function parecidoACorreo(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  const d = valor.trim();
  if (d.length < 3 || d.length > 254 || d === "null" || d === "undefined") return false;
  const arroba = d.indexOf("@");
  if (!(arroba > 0 && arroba < d.length - 1)) return false;
  return !esDominioReservado(d);
}

/** De dónde salió el correo: el campo de la organización o, de respaldo, un administrador. */
export type OrigenDestinatarioRrhh = "emailRrhh" | "emailContacto" | "emailAdmin" | "adminOrg";

export interface DestinatarioRrhh {
  email: string;
  origen: OrigenDestinatarioRrhh;
}

/**
 * Igual que `resolverDestinatarioRrhh`, pero dice de qué campo salió el correo.
 * Solo mira los tres campos de la organización (sin consultas): el respaldo con
 * un administrador vive en `destinatarioRrhhConRespaldo.ts` porque necesita Admin SDK.
 */
export function resolverDestinatarioRrhhConOrigen(
  org: CorreosOrganizacionRrhh | null | undefined,
): DestinatarioRrhh | null {
  if (!org) return null;
  const campos = ["emailRrhh", "emailContacto", "emailAdmin"] as const;
  for (const origen of campos) {
    const candidato = org[origen];
    if (parecidoACorreo(candidato)) return { email: candidato.trim(), origen };
  }
  return null;
}

export function resolverDestinatarioRrhh(
  org: CorreosOrganizacionRrhh | null | undefined,
): string | null {
  return resolverDestinatarioRrhhConOrigen(org)?.email ?? null;
}
