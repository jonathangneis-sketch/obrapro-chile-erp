/** Rutas del menú principal del panel (ver MAIN_NAV en src/components/kernel/Sidebar.tsx). */
export const RUTAS_PANEL: ReadonlyArray<{ ruta: string; nombre: string }> = [
  { ruta: '/dashboard', nombre: 'Centro de Operaciones' },
  { ruta: '/dashboard/proyectos', nombre: 'Portafolio de Proyectos' },
  { ruta: '/dashboard/licitaciones-estudios', nombre: 'Licitaciones y Estudios' },
  { ruta: '/dashboard/crm', nombre: 'CRM Comercial' },
  { ruta: '/dashboard/abastecimiento', nombre: 'Centro de Abastecimiento' },
  { ruta: '/dashboard/rrhh', nombre: 'Capital Humano' },
  { ruta: '/dashboard/finanzas', nombre: 'Finanzas y Tesorería' },
  { ruta: '/dashboard/reportes/dashboard', nombre: 'Reportes y BI' },
  { ruta: '/dashboard/perfil', nombre: 'Mi Cuenta' },
  { ruta: '/dashboard/empresa', nombre: 'Organización' },
  { ruta: '/dashboard/configuracion', nombre: 'Equipo de Trabajo' },
];

/** Rutas protegidas adicionales (pantallas de alta y listados que usan los flujos críticos). */
export const RUTAS_PANEL_EXTRA: ReadonlyArray<string> = [
  '/dashboard/proyectos/nuevo',
  '/dashboard/proyectos/portafolio',
  '/dashboard/crm/nueva',
  '/dashboard/crm/propuestas',
  '/dashboard/apu',
  '/dashboard/apu/recursos/nuevo',
  '/dashboard/rrhh/trabajadores',
  '/dashboard/rrhh/trabajadores/nuevo',
];

/** Rutas que cualquiera puede abrir sin iniciar sesión. */
export const RUTAS_PUBLICAS: ReadonlyArray<{ ruta: string; nombre: string }> = [
  { ruta: '/', nombre: 'Landing' },
  { ruta: '/denuncia-karin', nombre: 'Canal de denuncia (Ley Karin)' },
  { ruta: '/portal', nombre: 'Portal del Trabajador' },
  { ruta: '/portal/login', nombre: 'Login del Portal del Trabajador' },
  { ruta: '/privacidad', nombre: 'Privacidad' },
  { ruta: '/legal/terminos', nombre: 'Términos' },
  { ruta: '/legal/privacidad', nombre: 'Política de privacidad' },
];

/** Convierte una ruta en un nombre de archivo seguro (para capturas). */
export function slugRuta(ruta: string): string {
  return ruta === '/' ? 'inicio' : ruta.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-');
}
