/**
 * OBRAPRO CHILE — Dotación: lo que se puede mostrar de un trabajador a quien NO
 * es de nómina.
 *
 * La ficha `trabajadores/{rut}` trae sueldo base, AFP, previsión, datos
 * bancarios, dirección y fecha de nacimiento (datos personales protegidos por la
 * Ley 21.719). Firestore no puede ocultar campos de un documento: o se lee
 * entero o no se lee. Hasta nov-2026 el jefe de terreno y el gerente de
 * proyecto leían la ficha completa desde el navegador solo para pintar un
 * directorio de obra y contar personal.
 *
 * Desde la Parte 29 la ficha completa es solo de nómina (reglas) y el resto de
 * los roles pasa por `/api/rrhh/dotacion`, que usa esta función. Es una LISTA
 * BLANCA: un campo nuevo en la ficha NO sale al navegador a menos que alguien lo
 * agregue aquí a propósito.
 */

/**
 * Espejo de `ROLES_NOMINA` (`src/lib/auth/apiSession.ts`) y de
 * `rolesPermitidos('trabajadores')` en firestore.rules. Se duplica aquí para que
 * el dominio no importe Firebase; una prueba exige que sigan iguales.
 */
export const ROLES_FICHA_COMPLETA: readonly string[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
  "CONTADOR",
];

export interface TrabajadorDotacion {
  id: string;
  proyectoId?: string;
  /** Lo exigen el parte diario y los documentos de obra. */
  rut?: string;
  nombres: string;
  apellidos: string;
  cargoId?: string;
  estado: string;
}

/** Roles que, además de nómina, pueden ver la dotación (sin datos sensibles). */
export const ROLES_DOTACION: readonly string[] = [
  ...ROLES_FICHA_COMPLETA,
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
];

export function proyectarDotacion(
  id: string,
  data: Record<string, unknown>,
): TrabajadorDotacion {
  const texto = (v: unknown): string => (typeof v === "string" ? v : "");
  const opcional = (v: unknown): string | undefined =>
    typeof v === "string" && v ? v : undefined;
  return {
    id,
    ...(opcional(data.proyectoId) ? { proyectoId: opcional(data.proyectoId) } : {}),
    ...(opcional(data.rut) ? { rut: opcional(data.rut) } : {}),
    nombres: texto(data.nombres),
    apellidos: texto(data.apellidos),
    ...(opcional(data.cargoId) ? { cargoId: opcional(data.cargoId) } : {}),
    estado: texto(data.estado),
  };
}

export function esRolDeNomina(rolAplicacion: string): boolean {
  return ROLES_FICHA_COMPLETA.includes(rolAplicacion);
}
