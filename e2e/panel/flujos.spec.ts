import { test, expect, type Page } from '@playwright/test';
import { ARCHIVO_SESION, HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES } from '../support/entorno';
import { nombreE2E, rutDePrueba } from '../support/datos';
import { forzarTemaClaro } from '../support/panel';

/**
 * Flujos críticos mínimos con datos marcados `E2E-`.
 * Cada prueba crea un registro por la interfaz y comprueba que aparece en su lista.
 * NO se borran los datos: se identifican por el prefijo E2E- (ver e2e/README.md).
 *
 * Aviso: crean datos reales en el proyecto Firebase al que apunte `.env.local`.
 * Usa un proyecto de PRUEBAS, nunca producción.
 */
test.skip(!HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES);
test.use({ storageState: ARCHIVO_SESION, colorScheme: 'light' });

/** Si el guardado falla, la app lo avisa con un toast: se lee para dar un mensaje útil. */
async function textoDeToasts(page: Page): Promise<string> {
  return (await page.locator('[data-sonner-toast]').allInnerTexts()).join(' | ');
}

test.describe('Flujos críticos (datos E2E-)', () => {
  test.beforeEach(async ({ page }) => {
    await forzarTemaClaro(page);
  });

  test('crear proyecto y verlo en el portafolio', async ({ page }) => {
    const nombre = nombreE2E('Proyecto');

    await page.goto('/dashboard/proyectos/nuevo');
    await expect(page.locator('input[name="nombre"]')).toBeVisible();

    await page.fill('input[name="nombre"]', nombre);
    await page.fill('input[name="cliente"]', 'E2E-Cliente Mandante');
    await page.fill('input[name="direccion"]', 'E2E-Calle de prueba 123');
    await page.fill('input[name="region"]', 'Metropolitana');
    await page.fill('input[name="comuna"]', 'Santiago');
    await page.fill('input[name="presupuestoTotal"]', '1000000');
    await page.fill('input[name="plazoDias"]', '30');

    await page.getByRole('button', { name: /INICIAR ESTUDIO/i }).click();

    // El alta redirige al resumen del proyecto recién creado.
    await page
      .waitForURL(/\/dashboard\/proyectos\/[^/]+\/resumen/, { timeout: 45_000 })
      .catch(async () => {
        throw new Error(`El proyecto no se creó. Avisos en pantalla: ${await textoDeToasts(page)}`);
      });

    await page.goto('/dashboard/proyectos/portafolio');
    await page.getByPlaceholder(/BUSCAR POR NOMBRE/i).fill(nombre);
    await expect(page.getByText(nombre, { exact: false }).first()).toBeVisible({ timeout: 30_000 });
  });

  test('crear propuesta CRM y verla en el listado de propuestas', async ({ page }) => {
    const cliente = nombreE2E('Cliente');

    await page.goto('/dashboard/crm/nueva');
    await page.locator('input[name="nombreCliente"]').fill(cliente);
    await page.locator('input[name="email"]').fill('e2e@example.com');
    await page.locator('textarea[name="descripcion"]').fill('E2E-Propuesta de prueba automática');

    await page.getByRole('button', { name: /AGREGAR PARTIDA/i }).click();
    await page.getByPlaceholder('Descripción de la partida').first().fill('E2E-Partida de prueba');
    await page.getByLabel('Precio unitario').first().fill('50000');

    await page.getByRole('button', { name: /GUARDAR BORRADOR/i }).click();
    await page
      .waitForURL(/\/dashboard\/crm\/?$/, { timeout: 30_000 })
      .catch(async () => {
        throw new Error(`La propuesta no se guardó. Avisos en pantalla: ${await textoDeToasts(page)}`);
      });

    await page.goto('/dashboard/crm/propuestas');
    await page.getByPlaceholder(/Buscar por cliente o proyecto/i).fill(cliente);
    await expect(page.getByText(cliente).first()).toBeVisible({ timeout: 30_000 });
  });

  test('crear recurso APU y verlo en el maestro', async ({ page }) => {
    const descripcion = nombreE2E('Recurso');
    const codigo = descripcion.replace('E2E-Recurso-', 'E2E-R-');

    await page.goto('/dashboard/apu/recursos/nuevo');
    await page.getByPlaceholder('Ej: MAT-001').fill(codigo);
    await page.getByPlaceholder('Ej: Cemento Melón Especial 25kg').fill(descripcion);
    await page.getByPlaceholder('Ej: un, m3, hh, gl').fill('un');
    await page.getByPlaceholder('Ej: 4500').fill('4500');

    await page.getByRole('button', { name: /GUARDAR RECURSO/i }).click();
    await page
      .waitForURL(/\/dashboard\/apu\/?$/, { timeout: 30_000 })
      .catch(async () => {
        throw new Error(`El recurso no se guardó. Avisos en pantalla: ${await textoDeToasts(page)}`);
      });

    await expect(page.getByText(descripcion).first()).toBeVisible({ timeout: 30_000 });
  });

  test('crear trabajador (RUT válido) y verlo en el directorio', async ({ page }) => {
    const rut = rutDePrueba();
    const apellidos = nombreE2E('Apellido');

    await page.goto('/dashboard/rrhh/trabajadores/nuevo');
    await page.locator('input[name="rut"]').fill(rut);
    await page.locator('input[name="nombres"]').fill('E2E-Trabajador');
    await page.locator('input[name="apellidos"]').fill(apellidos);
    await page.locator('input[name="sueldoBase"]').fill('600000');

    await page.getByRole('button', { name: /GUARDAR FICHA/i }).last().click();
    await page
      .waitForURL(/\/dashboard\/rrhh\/trabajadores\/?$/, { timeout: 30_000 })
      .catch(async () => {
        throw new Error(`El trabajador no se guardó (RUT usado: ${rut}). Avisos en pantalla: ${await textoDeToasts(page)}`);
      });

    await page.getByPlaceholder(/BUSCAR POR NOMBRE, RUT/i).fill(apellidos);
    await expect(page.getByText(apellidos, { exact: false }).first()).toBeVisible({ timeout: 30_000 });
  });
});
