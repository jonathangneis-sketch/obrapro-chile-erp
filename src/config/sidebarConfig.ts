// Configuración runtime para la barra lateral: ocultar módulos incompletos
// o marcar como "pronto" sin eliminarlos del código.

export const sidebarConfig = {
  // Módulos a ocultar completamente del menú (ids de MAIN_NAV / PROJECT_GROUPS)
  hidden: [
    // example: "legal", "crm"
  ] as string[],

  // Módulos a marcar con badge "pronto" para indicar que están en construcción
  pronto: [
    // example: "legal", "rrhh"
  ] as string[],
};

export default sidebarConfig;
