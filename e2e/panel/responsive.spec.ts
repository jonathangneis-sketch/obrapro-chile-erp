import { test, expect, type Page } from '@playwright/test';
import { ARCHIVO_SESION, HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES } from '../support/entorno';
import { forzarTemaClaro } from '../support/panel';

/**
 * Regresión de responsividad del panel: ninguna página se descompagina.
 *
 * Recorre las rutas estáticas del panel en los anchos que de verdad usan los
 * clientes (teléfono, tablet, laptop con menú lateral, escritorio, monitor
 * grande) y falla si hay:
 *  - desborde horizontal de la página, o
 *  - contenido cortado: algo que se sale por la derecha del área de contenido,
 *    que tiene `overflow-x-hidden` y por eso lo deja inalcanzable sin avisar.
 *
 * Los contenedores con scroll horizontal propio (tablas, kanban, lienzos
 * técnicos) están permitidos: se miden por sus hijos fuera de ellos.
 *
 * Mantener al día: una ruta nueva bajo src/app/dashboard debe agregarse aquí.
 */
test.skip(!HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES);
test.use({ storageState: ARCHIVO_SESION, colorScheme: 'light' });

const ANCHOS = [
  { nombre: 'telefono-360', ancho: 360, alto: 740 },
  { nombre: 'telefono-390', ancho: 390, alto: 844 },
  { nombre: 'tablet-768', ancho: 768, alto: 1024 },
  { nombre: 'laptop-1024', ancho: 1024, alto: 768 },
  { nombre: 'escritorio-1366', ancho: 1366, alto: 768 },
  { nombre: 'monitor-1920', ancho: 1920, alto: 1080 },
  { nombre: 'monitor-2560', ancho: 2560, alto: 1440 },
];

const RUTAS = [
  '/dashboard',
  '/dashboard/proyectos',
  '/dashboard/proyectos/portafolio',
  '/dashboard/proyectos/mapa',
  '/dashboard/proyectos/nuevo',
  '/dashboard/licitaciones-estudios',
  '/dashboard/crm',
  '/dashboard/crm/pipeline',
  '/dashboard/crm/propuestas',
  '/dashboard/abastecimiento',
  '/dashboard/abastecimiento/ordenes-compra',
  '/dashboard/abastecimiento/solicitudes',
  '/dashboard/abastecimiento/cotizaciones',
  '/dashboard/abastecimiento/proveedores',
  '/dashboard/abastecimiento/bodega-central',
  '/dashboard/activos',
  '/dashboard/activos/maquinaria',
  '/dashboard/activos/inventario',
  '/dashboard/rrhh',
  '/dashboard/rrhh/trabajadores',
  '/dashboard/rrhh/liquidaciones',
  '/dashboard/rrhh/asistencia',
  '/dashboard/rrhh/contratos',
  '/dashboard/rrhh/finiquitos',
  '/dashboard/rrhh/vacaciones',
  '/dashboard/rrhh/ley-karin',
  '/dashboard/finanzas',
  '/dashboard/finanzas/cxc',
  '/dashboard/finanzas/cxp',
  '/dashboard/finanzas/facturacion',
  '/dashboard/finanzas/flujo-caja',
  '/dashboard/finanzas/libros',
  '/dashboard/finanzas/tesoreria',
  '/dashboard/finanzas/tributario',
  '/dashboard/reportes/dashboard',
  '/dashboard/apus',
  '/dashboard/catalogo',
  '/dashboard/perfil',
  '/dashboard/empresa',
  '/dashboard/configuracion',
  '/dashboard/configuracion/equipo',
  '/dashboard/billing',
];

/**
 * Elementos visibles cuyo borde derecho se pasa del área de contenido y que NO
 * están dentro de un contenedor con scroll horizontal propio.
 */
async function elementosCortados(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const main =
      document.querySelector<HTMLElement>('.\\@container\\/main') ?? document.body;
    const limite = main.getBoundingClientRect().right + 1;
    const dentroDeScroll = (el: Element): boolean => {
      for (let p = el.parentElement; p && p !== main; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth) return true;
      }
      return false;
    };
    const malos: string[] = [];
    for (const el of Array.from(main.querySelectorAll<HTMLElement>('*'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') continue;
      if (r.right > limite && !dentroDeScroll(el)) {
        const id = el.id ? `#${el.id}` : '';
        const cl = typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 3).join('.') : '';
        malos.push(`${el.tagName.toLowerCase()}${id}${cl ? '.' + cl : ''} (+${Math.round(r.right - limite)}px)`);
        if (malos.length >= 5) break;
      }
    }
    return malos;
  });
}

test.describe('Responsividad del panel', () => {
  for (const { nombre, ancho, alto } of ANCHOS) {
    test.describe(nombre, () => {
      test.use({ viewport: { width: ancho, height: alto } });

      for (const ruta of RUTAS) {
        test(ruta, async ({ page }) => {
          await forzarTemaClaro(page);
          await page.goto(ruta, { waitUntil: 'domcontentloaded' });
          await page.waitForLoadState('networkidle').catch(() => undefined);
          // Si la sesión expiró, el panel redirige al login: eso es un fallo de entorno, no de layout.
          await expect(page).toHaveURL(new RegExp(`${ruta.replace(/[/-]/g, '\\$&')}`));

          const { sw, cw } = await page.evaluate(() => ({
            sw: document.documentElement.scrollWidth,
            cw: document.documentElement.clientWidth,
          }));
          expect(sw, `la página se desborda horizontalmente (${sw}px > ${cw}px)`).toBeLessThanOrEqual(cw + 1);

          const cortados = await elementosCortados(page);
          expect(cortados, `contenido que se sale del área visible:\n${cortados.join('\n')}`).toEqual([]);
        });
      }
    });
  }
});
