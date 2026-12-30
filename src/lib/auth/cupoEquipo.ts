/**
 * ObraPro Chile — Conteo del cupo de usuarios del plan (función pura).
 *
 * Lo usan el servidor (`cupoUsuariosService`) y la pantalla de Equipo, para que
 * los dos cuenten exactamente igual. Antes la pantalla contaba a todos los
 * miembros e invitaciones: en el plan gratuito (1 usuario) el botón «Invitar»
 * quedaba deshabilitado desde el primer día, aunque el servidor ya dejaba
 * invitar sin tope a un ITO o mandante de solo lectura.
 *
 * Reglas:
 *  - Un miembro o invitación de tenancy `lector` (ITO, mandante, subcontrato)
 *    no ocupa cupo.
 *  - Una invitación vencida no ocupa cupo. Antes solo pasaba a `expirada` cuando
 *    alguien abría el enlace, así que dos invitaciones ignoradas bloqueaban el
 *    equipo hasta que el administrador las revocara a mano.
 */
import { esRolTenancy, normalizarRolesInvitacion } from "@/lib/auth/rolesOrg";

export interface InvitacionParaCupo {
  rol?: unknown;
  rolAplicacion?: unknown;
  expiresAt?: unknown;
}

/** Milisegundos de un vencimiento guardado como ISO, número, Date o Timestamp. */
function msDe(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (valor instanceof Date) return valor.getTime();
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "string") {
    const ms = new Date(valor).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof valor === "object") {
    const v = valor as { toMillis?: () => number; toDate?: () => Date };
    if (typeof v.toMillis === "function") return v.toMillis();
    if (typeof v.toDate === "function") return v.toDate().getTime();
  }
  return null;
}

/**
 * ¿Sigue vigente la invitación? Sin fecha de vencimiento legible se trata como
 * vigente: es preferible contar de más que dejar pasar más usuarios que el plan.
 */
export function invitacionVigente(inv: InvitacionParaCupo, ahora: number = Date.now()): boolean {
  const ms = msDe(inv.expiresAt);
  return ms === null || ms >= ahora;
}

/** ¿Esta invitación pendiente ocupa un lugar del plan? */
export function invitacionOcupaCupo(inv: InvitacionParaCupo, ahora: number = Date.now()): boolean {
  if (!invitacionVigente(inv, ahora)) return false;
  return normalizarRolesInvitacion(inv).rolTenancy !== "lector";
}

/** Usuarios internos que ocupan cupo: miembros no lectores + invitaciones vigentes no lectoras. */
export function contarCupoOcupado(
  tenancyMiembros: Iterable<unknown>,
  invitacionesPendientes: Iterable<InvitacionParaCupo>,
  ahora: number = Date.now(),
): number {
  let total = 0;
  for (const t of tenancyMiembros) {
    // Un valor desconocido cuenta: fallar hacia el lado del plan, no a favor del abuso.
    if (!(esRolTenancy(t) && t === "lector")) total++;
  }
  for (const inv of invitacionesPendientes) {
    if (invitacionOcupaCupo(inv, ahora)) total++;
  }
  return total;
}
