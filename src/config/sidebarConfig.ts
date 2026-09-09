// Configuración runtime para la barra lateral: ocultar módulos incompletos
// o marcar como "pronto" sin eliminarlos del código.

export const sidebarConfig = {
  // Módulos a ocultar completamente del menú (ids de MAIN_NAV / PROJECT_GROUPS)
  hidden: [
    "licitacion", "crm", "abastecimiento-hub", "ia"
  ] as string[],

  // Módulos a marcar con badge "pronto" para indicar que están en construcción
  pronto: [
    "rrhh", "finanzas"
  ] as string[],
};

export default sidebarConfig;
