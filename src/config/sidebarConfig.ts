// Configuración runtime para la barra lateral: ocultar módulos incompletos
// o marcar como "pronto" sin eliminarlos del código.

export const sidebarConfig = {
  // Módulos a ocultar completamente del menú (ids de MAIN_NAV / PROJECT_GROUPS)
  // Vacío: CRM, Licitaciones y Centro de Abastecimiento tienen pantallas reales
  // y conectadas a datos (verificado en la auditoría de sep-2026).
  hidden: [] as string[],

  // Módulos a marcar con badge "pronto". Vacío a propósito: no se publica en
  // el menú nada "en construcción" — lo que no está terminado se oculta.
  pronto: [] as string[],
};

export default sidebarConfig;
