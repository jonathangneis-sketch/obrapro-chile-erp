import { test, expect } from '@playwright/test';
import { ARCHIVO_SESION, ESPERA_ASENTAR_MS, HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES } from '../support/entorno';
import { PATRON_FIRESTORE, formatearLista, vigilarPagina } from '../support/consola';
import { forzarTemaClaro, PATRON_INCONCLUSO, PATRON_PANTALLA_ERROR } from '../support/panel';
import { RUTAS_PANEL, slugRuta } from '../support/rutas';

/**
 * Recorrido de las 11 rutas del menú con sesión iniciada.
 * Por cada ruta verifica: sin 404/500, sin pantalla de error, sin textos
 * "Próximamente"/"en construcción", sin errores de permisos/índices de Firestore
 * en consola, y adjunta una captura de pantalla (tema claro) al reporte.
 */
test.skip(!HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES);
test.use({ storageState: ARCHIVO_SESION, colorScheme: 'light' });

test.describe('Recorrido del panel', () => {
  test.beforeEach(async ({ page }) => {
    await forzarTemaClaro(page);
  });

  for (const { ruta, nombre } of RUTAS_PANEL) {
    test(`${nombre} (${ruta})`, async ({ page }, testInfo) => {
      const vig = vigilarPagina(page);

      const resp = await page.goto(ruta, { waitUntil: 'domcontentloaded' });
      // Espera a que el cliente hidrate y lleguen las lecturas de Firestore.
      await page.waitForSelector('h1, h2, main', { timeout: 30_000 }).catch(() => undefined);
      // Condición en vez de reloj: red quieta y sin esqueletos de carga (aria-busy) visibles.
      await page.waitForLoadState('networkidle', { timeout: ESPERA_ASENTAR_MS }).catch(() => undefined);
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 }).catch(() => undefined);

      // La captura se toma antes de las aserciones para que quede en el reporte aunque la prueba falle.
      await testInfo.attach(`captura-${slugRuta(ruta)}.png`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      });

      const url = new URL(page.url());
      expect(url.pathname, 'La sesión no es válida: la ruta redirigió a /login. Revisa E2E_EMAIL/E2E_PASSWORD o borra playwright/.auth').not.toBe('/login');
      expect(url.pathname.startsWith('/dashboard'), `terminó fuera del panel: ${page.url()}`).toBe(true);

      expect(resp?.status(), `${ruta} respondió con error HTTP`).toBeLessThan(400);

      const texto = await page.locator('body').innerText();
      expect(texto, `${ruta}: aparece una pantalla de error (404/500/error de módulo)`).not.toMatch(PATRON_PANTALLA_ERROR);
      expect(texto, `${ruta}: aparece un texto de pantalla inconclusa ("Próximamente"/"en construcción")`).not.toMatch(PATRON_INCONCLUSO);

      // Errores de Firestore: se reportan con el texto exacto para poder actuar sobre reglas/índices.
      const firestore = vig.coinciden(PATRON_FIRESTORE);
      expect(firestore, formatearLista(`${ruta}: errores de Firestore en consola`, firestore)).toEqual([]);

      // Otros graves: excepciones no capturadas, hidratación, respuestas 5xx.
      expect(vig.graves(), formatearLista(`${ruta}: errores graves`, vig.graves())).toEqual([]);

      if (vig.errores.length > 0) {
        await testInfo.attach('consola-errores.txt', { body: vig.errores.join('\n'), contentType: 'text/plain' });
      }
    });
  }
});
