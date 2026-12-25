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

export function parecidoACorreo(valor: unknown): valor is string {
  if (typeof valor !== "string") return false;
  const d = valor.trim();
  if (d.length < 3 || d.length > 254 || d === "null" || d === "undefined") return false;
  const arroba = d.indexOf("@");
  return arroba > 0 && arroba < d.length - 1;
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
