/**
 * OBRAPRO CHILE — Roles de organización: una sola fuente de verdad (lógica pura).
 *
 * Hay DOS capas de rol y hasta sep-2026 cada ruta /api/org/* y /api/auth/claims
 * mantenía su propia copia de las reglas que las relacionan:
 *
 *   1. Rol de TENANCY (`owner` | `editor` | `lector`) — vive en
 *      `organizaciones/{id}.members`. Es el que hacen cumplir las Firestore Rules.
 *   2. Rol de APLICACIÓN (`RolObrasPro`) — vive en `usuarios/{uid}.rolAplicacion`
 *      y en el claim del token. Decide qué módulos ve la UI y, en las
 *      colecciones sensibles, qué puede tocar (`tieneRolAplicacion()`).
 *
 * La relación es un TECHO: el rol de tenancy acota qué roles de aplicación puede
 * tener una persona (un `editor` nunca es SUPER_ADMIN; un `lector` nunca escribe).
 * Sin un único módulo que lo exprese, las copias divergían: /api/org/join
 * estampaba `rolAplicacion: "editor"` (valor que no es un RolObrasPro) y
 * /api/auth/claims lo degradaba en silencio en el siguiente login.
 *
 * Sin dependencias de Firebase ni de React: se puede importar desde rutas API,
 * UI y tests.
 */

import type { RolObrasPro } from "@/types/core";

export type RolTenancy = "owner" | "editor" | "lector";

/** Debe coincidir con `RolObrasPro` (`src/types/core.ts`) y `ROLES_VALIDOS`. */
export const ROLES_APLICACION_VALIDOS: readonly RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "PRESUPUESTADOR",
  "RRHH",
  "CONTADOR",
  "BODEGUERO",
  "ITO",
  "CLIENTE",
  "SUBCONTRATISTA",
];

/** Roles de aplicación que por definición son de solo lectura. */
export const ROLES_SOLO_LECTURA: readonly RolObrasPro[] = [
  "ITO",
  "CLIENTE",
  "SUBCONTRATISTA",
];

/**
 * Roles que existen en tipos y permisos pero que todavía no tienen portal: se
 * pueden tener (cuentas antiguas) pero NO se pueden invitar, porque quien
 * recibiera la invitación no tendría adónde entrar.
 */
export const ROLES_SIN_PORTAL: readonly RolObrasPro[] = ["CLIENTE", "SUBCONTRATISTA"];

export const MENSAJE_ROL_SIN_PORTAL =
  "Los roles Cliente y Subcontratista todavía no tienen portal, así que no se pueden invitar. Elige otro rol.";

/** ¿Se puede invitar a alguien con este rol? */
export function esRolInvitable(rol: string): boolean {
  return !(ROLES_SIN_PORTAL as readonly string[]).includes(rol);
}

/**
 * Techo de privilegio por rol de tenancy. SUPER_ADMIN queda reservado a `owner`:
 * no es auto-asignable ni se entrega por invitación a un editor.
 */
export const ROLES_PERMITIDOS_POR_TENANCY: Record<RolTenancy, readonly RolObrasPro[]> = {
  owner: ROLES_APLICACION_VALIDOS,
  editor: [
    "ADMIN",
    "GERENTE_PROYECTO",
    "JEFE_TERRENO",
    "PRESUPUESTADOR",
    "RRHH",
    "CONTADOR",
    "BODEGUERO",
  ],
  lector: ROLES_SOLO_LECTURA,
};

/** Rol de aplicación de MENOR privilegio compatible con cada tenancy. */
export const DEFAULT_POR_TENANCY: Record<RolTenancy, RolObrasPro> = {
  owner: "SUPER_ADMIN",
  editor: "JEFE_TERRENO",
  lector: "CLIENTE",
};

export function esRolAplicacion(valor: unknown): valor is RolObrasPro {
  return (
    typeof valor === "string" &&
    (ROLES_APLICACION_VALIDOS as readonly string[]).includes(valor)
  );
}

export function esRolTenancy(valor: unknown): valor is RolTenancy {
  return valor === "owner" || valor === "editor" || valor === "lector";
}

/**
 * Rol de tenancy que corresponde a un rol de aplicación:
 * SUPER_ADMIN → owner · ITO/CLIENTE/SUBCONTRATISTA → lector · resto → editor.
 */
export function tenancyParaRolAplicacion(rol: RolObrasPro): RolTenancy {
  if (rol === "SUPER_ADMIN") return "owner";
  if ((ROLES_SOLO_LECTURA as readonly string[]).includes(rol)) return "lector";
  return "editor";
}

/**
 * Rol de aplicación efectivo: honra el solicitado solo si es un rol real Y cabe
 * bajo el techo del tenancy; si no, cae al de menor privilegio del tenancy.
 * Es exactamente la regla de `/api/auth/claims`.
 */
export function resolverRolAplicacion(
  tenancy: RolTenancy | string | undefined,
  solicitado: unknown,
): RolObrasPro {
  const t: RolTenancy = esRolTenancy(tenancy) ? tenancy : "lector";
  if (
    esRolAplicacion(solicitado) &&
    (ROLES_PERMITIDOS_POR_TENANCY[t] as readonly string[]).includes(solicitado)
  ) {
    return solicitado;
  }
  return DEFAULT_POR_TENANCY[t];
}

/**
 * Normaliza lo que trae una invitación (datos nuevos y legados) a un par
 * coherente { rolTenancy, rolAplicacion }.
 *
 *  - Invitación nueva: trae `rolAplicacion` (RolObrasPro) y `rol` (tenancy).
 *  - Invitación de /api/org/invitations (legado): `rol` ES el RolObrasPro.
 *  - Invitación más antigua: `rol` es el tenancy ("editor") y no hay rolAplicacion.
 *
 * Nunca devuelve un valor que no sea un RolObrasPro real, ni un rol de aplicación
 * fuera del techo de su tenancy.
 */
export function normalizarRolesInvitacion(inv: {
  rol?: unknown;
  rolAplicacion?: unknown;
}): { rolTenancy: RolTenancy; rolAplicacion: RolObrasPro } {
  const appSolicitado = esRolAplicacion(inv.rolAplicacion)
    ? inv.rolAplicacion
    : esRolAplicacion(inv.rol)
      ? inv.rol
      : undefined;

  const rolTenancy: RolTenancy = appSolicitado
    ? tenancyParaRolAplicacion(appSolicitado)
    : esRolTenancy(inv.rol)
      ? inv.rol
      : "editor";

  return {
    rolTenancy,
    rolAplicacion: resolverRolAplicacion(rolTenancy, appSolicitado),
  };
}

/** Datos mínimos de quien ejecuta una acción de gobierno del equipo. */
export interface ActorEquipo {
  /** Rol de tenancy LEÍDO de `organizaciones/{id}.members` (no del token). */
  rolTenancy: string | undefined;
  /** Claim `rolAplicacion` del token (lo estampa el servidor). */
  rolAplicacion: string | undefined;
}

/**
 * ¿Puede esta persona invitar, revocar, remover o cambiar roles?
 *
 * Exige tenancy owner/editor Y (ser owner, o tener rol de aplicación de
 * administración). Antes cualquier `editor` —un JEFE_TERRENO, un BODEGUERO—
 * podía expulsar a un administrador o revocar sus invitaciones, porque solo se
 * miraba el tenancy. Falla cerrada si falta el claim.
 */
export function puedeGestionarEquipo(actor: ActorEquipo): boolean {
  if (actor.rolTenancy === "owner") return true;
  if (actor.rolTenancy !== "editor") return false;
  return actor.rolAplicacion === "SUPER_ADMIN" || actor.rolAplicacion === "ADMIN";
}

export type ResultadoPermiso = { ok: true } | { ok: false; motivo: string };

/**
 * ¿Puede `actor` otorgar el rol de aplicación `destino`?
 * Solo un owner puede otorgar SUPER_ADMIN (o dejar a alguien como owner).
 */
export function puedeOtorgarRol(
  actor: ActorEquipo,
  destino: RolObrasPro,
): ResultadoPermiso {
  if (!puedeGestionarEquipo(actor)) {
    return { ok: false, motivo: "No tienes permiso para gestionar el equipo." };
  }
  if (destino === "SUPER_ADMIN" && actor.rolTenancy !== "owner") {
    return { ok: false, motivo: "Solo el dueño de la cuenta puede otorgar el rol Super Administrador." };
  }
  return { ok: true };
}

/** Etiquetas legibles para la UI. */
export const ROL_APLICACION_LABEL: Record<RolObrasPro, string> = {
  SUPER_ADMIN: "Super Administrador",
  ADMIN: "Administrador",
  GERENTE_PROYECTO: "Gerente de Proyecto",
  JEFE_TERRENO: "Jefe de Terreno",
  PRESUPUESTADOR: "Presupuestador",
  RRHH: "Recursos Humanos",
  CONTADOR: "Contador",
  BODEGUERO: "Bodeguero",
  ITO: "Inspector Técnico (ITO)",
  CLIENTE: "Cliente",
  SUBCONTRATISTA: "Subcontratista",
};
