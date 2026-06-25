import { RolObrasPro } from "@/types/core";

export const PERMISSIONS: Record<string, RolObrasPro[]> = {
  empresa:        ['SUPER_ADMIN', 'ADMIN'],
  crm:            ['SUPER_ADMIN', 'ADMIN', 'GERENTE_PROYECTO'],
  legal:          ['SUPER_ADMIN', 'ADMIN', 'GERENTE_PROYECTO', 'ITO'],
  proyectos:      ['SUPER_ADMIN', 'ADMIN', 'GERENTE_PROYECTO', 'JEFE_TERRENO', 'PRESUPUESTADOR', 'ITO'],
  rrhh:           ['SUPER_ADMIN', 'ADMIN', 'RRHH'],
  finanzas:       ['SUPER_ADMIN', 'ADMIN', 'CONTADOR', 'GERENTE_PROYECTO'],
  abastecimiento: ['SUPER_ADMIN', 'ADMIN', 'BODEGUERO', 'GERENTE_PROYECTO'],
  activos:        ['SUPER_ADMIN', 'ADMIN', 'JEFE_TERRENO'],
  configuracion:  ['SUPER_ADMIN', 'ADMIN'],
  control_obra:   ['SUPER_ADMIN', 'ADMIN', 'GERENTE_PROYECTO', 'JEFE_TERRENO', 'ITO'],
  ia:             ['SUPER_ADMIN', 'ADMIN', 'GERENTE_PROYECTO', 'PRESUPUESTADOR'],
};
