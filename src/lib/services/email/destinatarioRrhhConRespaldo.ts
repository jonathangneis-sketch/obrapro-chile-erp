/**
 * OBRAPRO CHILE — Destinatario de RR.HH. con respaldo en un administrador.
 *
 * Orden: `emailRrhh` → `emailContacto` → `emailAdmin` → correo de un
 * administrador de la organización (`adminOrg`, ver `adminOrganizacion.ts`).
 * Devuelve también el origen, para dejar dicho cuando se usó el respaldo y el
 * dueño deba cargar el correo de RR.HH. SERVER-ONLY.
 */
import {
  resolverDestinatarioRrhhConOrigen,
  type CorreosOrganizacionRrhh,
  type DestinatarioRrhh,
} from "@/lib/services/email/destinatarioRrhh";
import { correoAdministradorOrganizacion } from "@/lib/services/email/adminOrganizacion";

export async function resolverDestinatarioRrhhConRespaldo(
  orgId: string,
  org: (CorreosOrganizacionRrhh & { members?: unknown }) | null | undefined,
): Promise<DestinatarioRrhh | null> {
  const directo = resolverDestinatarioRrhhConOrigen(org);
  if (directo) return directo;
  const admin = await correoAdministradorOrganizacion(orgId, org?.members);
  return admin ? { email: admin, origen: "adminOrg" } : null;
}
