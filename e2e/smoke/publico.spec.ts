import { test, expect } from '@playwright/test';
import { formatearLista, PATRON_HIDRATACION, vigilarPagina } from '../support/consola';
import { RUTAS_PUBLICAS } from '../support/rutas';

/**
 * Pruebas de humo SIN credenciales: siempre se pueden ejecutar.
 * Nota: /login (y /api/auth) tienen límite de 10 solicitudes por minuto por IP en
 * desarrollo; por eso estas pruebas visitan /login lo justo.
 */

test.describe('Landing y login (sin sesión)', () => {
  test('la landing carga @movil', async ({ page }) => {
    const vig = vigilarPagina(page);
    const resp = await page.goto('/');
    expect(resp?.status(), 'la landing no debe responder con error HTTP').toBeLessThan(400);
    await expect(page).toHaveTitle(/ObraPro/i);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(vig.coinciden(PATRON_HIDRATACION), formatearLista('Errores de hidratación', vig.coinciden(PATRON_HIDRATACION))).toEqual([]);
  });

  test('/login muestra el formulario de ingreso @movil', async ({ page }) => {
    const vig = vigilarPagina(page);
    const resp = await page.goto('/login');
    expect(resp?.status()).toBeLessThan(400);
    await expect(page.getByRole('heading', { name: /Ingresar a tu cuenta/i })).toBeVisible();
    await expect(page.locator('form input[type="email"]')).toBeVisible();
    await expect(page.locator('form input[type="password"]')).toBeVisible();
    await expect(page.locator('form button[type="submit"]')).toBeVisible();
    expect(vig.coinciden(PATRON_HIDRATACION), formatearLista('Errores de hidratación', vig.coinciden(PATRON_HIDRATACION))).toEqual([]);
  });

  test('credenciales inválidas no dan acceso y muestran un aviso', async ({ page }) => {
    // Sin Firebase configurado la app entra en "modo demo" y simula el login: no hay error que mostrar.
    test.skip(
      !process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      'Firebase no está configurado (.env.local): el login corre en modo demo.',
    );
    await page.goto('/login');
    await page.locator('form input[type="email"]').fill('e2e-no-existe@example.invalid');
    await page.locator('form input[type="password"]').fill('ClaveIncorrecta1');
    await page.locator('form button[type="submit"]').click();

    // Aviso (toast de sonner) y seguimos en /login.
    await expect(page.locator('[data-sonner-toast]').first()).toBeVisible({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test('/dashboard sin sesión redirige a /login?callbackUrl=', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard/);
    await expect(page.locator('form input[type="email"]')).toBeVisible();
  });
});

test.describe('Rutas públicas', () => {
  for (const { ruta, nombre } of RUTAS_PUBLICAS) {
    test(`${nombre} (${ruta}) carga sin errores graves de consola`, async ({ page }, testInfo) => {
      const vig = vigilarPagina(page);
      const resp = await page.goto(ruta);
      expect(resp?.status(), `${ruta} respondió con error HTTP`).toBeLessThan(400);
      await expect(page.locator('body')).not.toContainText(/Error 404|Esta página no existe|Error Fatal Inesperado/i);
      await expect(page.locator('h1, h2').first()).toBeVisible();
      // Deja pasar la hidratación y las primeras lecturas.
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);

      // Ruido (recursos externos bloqueados, etc.) se adjunta al reporte pero no falla.
      if (vig.errores.length > 0) {
        await testInfo.attach('consola-errores.txt', { body: vig.errores.join('\n'), contentType: 'text/plain' });
      }
      expect(vig.graves(), formatearLista('Errores graves de consola', vig.graves())).toEqual([]);
    });
  }
});
