import type { RolObrasPro } from "@/types/core";

/**
 * Quién crea, ve y cierra registros con firma. Quedan fuera ITO, cliente y
 * subcontratista: el detalle trae el RUT de la cuadrilla.
 */
export const ROLES_PREVENCION: readonly RolObrasPro[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
  "RRHH",
];
