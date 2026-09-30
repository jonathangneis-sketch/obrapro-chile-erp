/**
 * Correo de contacto de un trabajador, en el mismo orden de preferencia que usa
 * la aprobación de vacaciones: correo del portal → personal → de empresa.
 * Devuelve `null` si la ficha no tiene ninguno (no se inventa un destinatario).
 */
export function correoDeTrabajador(
  t: { portalEmail?: string; emailPersonal?: string; emailEmpresa?: string } | null | undefined,
): string | null {
  const c = t?.portalEmail || t?.emailPersonal || t?.emailEmpresa || "";
  return c.trim() && c.includes("@") ? c.trim() : null;
}
