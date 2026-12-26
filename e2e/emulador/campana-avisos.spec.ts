import { test, expect, type Page } from '@playwright/test';
import {
  USA_EMULADOR,
  contextoDueno,
  dbEmulador,
  iniciarSesionEnPanel,
  sufijoCorrida,
} from '../support/emulador';

/**
 * Campana de avisos del panel, SOLO contra los emuladores y en un viewport de
 * celular (390 px), donde el botón vive en la barra inferior:
 *  - un aviso del servidor aparece con su fecha y hora (horario de Chile);
 *  - si la carga falla NO dice «No tienes avisos pendientes»: avisa del error y
 *    ofrece «Reintentar», que al funcionar trae los avisos.
 */
test.use({ viewport: { width: 390, height: 844 } });

/** 15:30 UTC de un día de diciembre = 12:30 en Santiago (verano, UTC-3). */
const CREADA_EN = '2026-12-10T15:30:00.000Z';

async function sembrarAviso(titulo: string, cuerpo: string): Promise<void> {
  const { orgId } = await contextoDueno();
  // Avisos de corridas anteriores: la bandeja entrega solo los 30 más nuevos.
  const previos = await dbEmulador().collection('notificaciones').where('evento', '==', 'e2e_prueba').get();
  await Promise.all(previos.docs.map((d) => d.ref.delete()));
  await dbEmulador()
    .collection('notificaciones')
    .doc(`e2e-${titulo.replace(/\W+/g, '-').toLowerCase()}`)
    .set({
      organizationId: orgId,
      evento: 'e2e_prueba',
      titulo,
      cuerpo,
      tipo: 'info',
      audienciaRoles: ['SUPER_ADMIN', 'ADMIN'],
      audienciaUids: [],
      leidaPor: [],
      creadaEn: CREADA_EN,
    });
}

async function abrirCampana(page: Page): Promise<void> {
  const boton = page.getByTestId('nav-movil-avisos');
  await expect(boton).toBeVisible({ timeout: 90_000 });
  // El botón está dentro del ancho del celular, no cortado fuera de pantalla.
  const caja = await boton.boundingBox();
  expect(caja, 'El botón de avisos no tiene caja en pantalla').not.toBeNull();
  if (caja) {
    expect(caja.x).toBeGreaterThanOrEqual(0);
    expect(caja.x + caja.width).toBeLessThanOrEqual(390);
  }
  await boton.click();
  await expect(page.getByRole('dialog', { name: 'Avisos' })).toBeVisible({ timeout: 15_000 });
}

test.describe('Campana de avisos en celular (emulador)', () => {
  test.skip(!USA_EMULADOR, 'Define E2E_EMULADOR=1 con los emuladores de Firebase levantados y sembrados.');
  test.setTimeout(180_000);

  test('muestra el aviso sembrado con su fecha y hora de Chile', async ({ page }) => {
    const titulo = `Vencimiento E2E ${sufijoCorrida()}`;
    await sembrarAviso(titulo, 'Hay 2 documentos de la obra por vencer esta semana.');

    await iniciarSesionEnPanel(page);
    await abrirCampana(page);

    const panel = page.getByRole('dialog', { name: 'Avisos' });
    const aviso = panel.getByRole('button').filter({ hasText: titulo });
    await expect(aviso).toBeVisible({ timeout: 60_000 });
    await expect(aviso).toContainText('Hay 2 documentos de la obra por vencer esta semana.');
    await expect(panel.getByText('No tienes avisos pendientes')).toHaveCount(0);
    await expect(panel.getByText('No pudimos cargar tus avisos')).toHaveCount(0);

    // La fecha viaja en el <time> y se lee en hora de Chile (12:30), no en UTC (15:30).
    const hora = aviso.locator('time');
    await expect(hora).toHaveAttribute('datetime', CREADA_EN);
    await expect(hora).toContainText('12:30');
    await expect(hora).not.toContainText('15:30');
    await expect(hora).toContainText(/10/);

    // Sin desborde horizontal con el panel abierto en 390 px.
    const medicion = await page.evaluate(() => ({
      ancho: document.documentElement.scrollWidth,
      ventana: window.innerWidth,
    }));
    expect(medicion.ancho).toBeLessThanOrEqual(medicion.ventana + 1);
  });

  test('si la carga falla avisa del error y «Reintentar» recupera los avisos', async ({ page }) => {
    const titulo = `Aviso tras reintento E2E ${sufijoCorrida()}`;
    await sembrarAviso(titulo, 'Este aviso solo llega cuando la carga funciona.');

    let fallar = true;
    let consultas = 0;
    await page.route('**/api/notificaciones', async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      consultas++;
      if (fallar) {
        return route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Falla simulada por la prueba' }),
        });
      }
      return route.continue();
    });

    await iniciarSesionEnPanel(page);
    await abrirCampana(page);

    const panel = page.getByRole('dialog', { name: 'Avisos' });
    const alerta = panel.getByRole('alert');
    await expect(alerta).toContainText('No pudimos cargar tus avisos', { timeout: 60_000 });
    // Un error de carga no se hace pasar por «no hay avisos».
    await expect(panel.getByText('No tienes avisos pendientes')).toHaveCount(0);
    await expect(panel.getByText(titulo)).toHaveCount(0);
    expect(consultas).toBeGreaterThan(0);

    // El servidor se recupera: Reintentar trae el aviso y retira la alerta.
    fallar = false;
    await alerta.getByRole('button', { name: 'Reintentar' }).click();
    await expect(panel.getByText(titulo)).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByRole('alert')).toHaveCount(0);
    await expect(panel.getByText('No pudimos cargar tus avisos')).toHaveCount(0);
  });
});
