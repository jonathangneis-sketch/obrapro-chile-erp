import { RolObrasPro } from "@/types/core";

/**
 * Lista en tiempo de ejecución de los roles válidos.
 *
 * `RolObrasPro` es solo un tipo: desaparece al compilar, así que un
 * `valor as RolObrasPro` no comprueba nada. Esto permite validar de verdad lo
 * que viene de Firestore antes de usarlo como rol.
 */
export const ROLES_VALIDOS: readonly RolObrasPro[] = [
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

export function esRolValido(valor: unknown): valor is RolObrasPro {
  return typeof valor === "string" && (ROLES_VALIDOS as readonly string[]).includes(valor);
}

export const PERMISSIONS: Record<string, RolObrasPro[]> = {
  empresa: ["SUPER_ADMIN", "ADMIN"],
  crm: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"],
  legal: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "ITO"],
  proyectos: [
    "SUPER_ADMIN",
    "ADMIN",
    "GERENTE_PROYECTO",
    "JEFE_TERRENO",
    "PRESUPUESTADOR",
    "ITO",
  ],
  rrhh: ["SUPER_ADMIN", "ADMIN", "RRHH"],
  finanzas: ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"],
  abastecimiento: ["SUPER_ADMIN", "ADMIN", "BODEGUERO", "GERENTE_PROYECTO"],
  activos: ["SUPER_ADMIN", "ADMIN", "JEFE_TERRENO"],
  configuracion: ["SUPER_ADMIN", "ADMIN"],
  control_obra: [
    "SUPER_ADMIN",
    "ADMIN",
    "GERENTE_PROYECTO",
    "JEFE_TERRENO",
    "ITO",
  ],
  ia: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "PRESUPUESTADOR"],
  licitaciones: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "PRESUPUESTADOR"],
};
