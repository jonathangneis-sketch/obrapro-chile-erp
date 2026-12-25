/**
 * ¿Esta persona puede abrir esta obra? Misma regla que usa el layout de la obra:
 * la obra es de su organización, o (documentos antiguos sin organización) la
 * creó ella misma. Una obra de otra empresa, o que no existe, no se abre.
 */
export function puedeAbrirObra(
  obra: { organizationId?: string | null; userId?: string | null } | null | undefined,
  organizationId: string | null | undefined,
  uid: string | null | undefined,
): boolean {
  if (!obra) return false;
  const esDeLaOrg = !!obra.organizationId && obra.organizationId === organizationId;
  const esLegadoPropio = !obra.organizationId && !!uid && obra.userId === uid;
  return esDeLaOrg || esLegadoPropio;
}
