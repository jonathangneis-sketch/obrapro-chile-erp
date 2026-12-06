import { test, expect, type Page } from '@playwright/test';

/**
 * Flujos críticos E2E ejecutados EXCLUSIVAMENTE contra los emuladores locales
 * de Firebase (Auth + Firestore + Storage) con cuentas sembradas por
 * `e2e/auditoria/scripts/sembrar-flujos-e2e.mjs`.
 *
 * Nunca toca datos reales: si falta `E2E_EMULADOR=1`, se omite por completo.
 */
const USA_EMULADOR = process.env.E2E_EMULADOR === '1';

const E2E_EMAIL = 'e2e-dueno@obrapro.cl';
const E2E_PASS = 'ObraProE2E!2026Test';
const E2E_PROY_ID = 'proy-e2e-1';
const E2E_QR_TOKEN = 'qr-e2e-obra-1';
const E2E_TRAB_RUT = '12.345.678-5';
const E2E_TRAB_PIN = '654321';

async function textoDeToasts(page: Page): Promise<string> {
  return (await page.locator('[data-sonner-toast]').allInnerTexts()).join(' | ');
}

async function iniciarSesionEmulador(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('obrapro:cookie-notice-visto', '1');
      localStorage.setItem('obrapro:recorrido_v1', 'visto');
      localStorage.setItem('obrapro:theme', 'obrapro-canvas');
    } catch {
      // Sin almacenamiento en entornos restringidos.
    }
  });

  await page.goto('/login', { waitUntil: 'load' });
  await expect(page.locator('form input[type="email"]')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.locator('form input[type="email"]').fill(E2E_EMAIL);
  await page.locator('form input[type="password"]').fill(E2E_PASS);
  await page.locator('form button[type="submit"]').click();

  await page.waitForURL(/\/dashboard/, { timeout: 60_000 }).catch(async () => {
    throw new Error(
      `El inicio de sesión en el emulador no llegó al panel. Avisos: ${await textoDeToasts(page)}`,
    );
  });
}

test.describe('Flujos críticos en emulador (sin datos reales)', () => {
  test.skip(
    !USA_EMULADOR,
    'Define E2E_EMULADOR=1 con los emuladores de Firebase levantados y sembrados.',
  );

  test.setTimeout(180_000);

  test('1) login y creación de obra nueva visible en portafolio', async ({ page }) => {
    const nombreObra = `E2E-Obra-${Date.now()}`;

    await iniciarSesionEmulador(page);

    await page.goto('/dashboard/proyectos/nuevo', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[name="nombre"]')).toBeVisible({ timeout: 45_000 });

    await page.fill('input[name="nombre"]', nombreObra);
    await page.fill('input[name="cliente"]', 'Inmobiliaria Emulador SpA');
    await page.fill('input[name="presupuestoTotal"]', '45000000');
    await page.fill('input[name="plazoDias"]', '90');
    await page.fill('input[name="direccion"]', 'Av. Apoquindo 4500');
    await page.fill('input[name="region"]', 'Metropolitana');
    await page.fill('input[name="comuna"]', 'Las Condes');

    await page.getByRole('button', { name: /INICIAR ESTUDIO/i }).click();

    await page
      .waitForURL(/\/dashboard\/proyectos\/[^/]+\/resumen/, { timeout: 60_000 })
      .catch(async () => {
        throw new Error(`No se creó la obra. Avisos: ${await textoDeToasts(page)}`);
      });

    await expect(page.getByText(nombreObra, { exact: false }).first()).toBeVisible({
      timeout: 45_000,
    });

    await page.goto('/dashboard/proyectos/portafolio', { waitUntil: 'domcontentloaded' });
    await expect(page.getByPlaceholder(/BUSCAR POR NOMBRE/i)).toBeVisible({ timeout: 60_000 });
    await page.getByPlaceholder(/BUSCAR POR NOMBRE/i).fill(nombreObra);
    await expect(page.getByText(nombreObra, { exact: false }).first()).toBeVisible({
      timeout: 30_000,
    });
  });

  test('2) emitir estado de pago en borrador', async ({ page }) => {
    const nombreEdp = `EDP Borrador E2E ${Date.now()}`;

    await iniciarSesionEmulador(page);

    await page.goto(`/dashboard/proyectos/${E2E_PROY_ID}/finanzas/edp`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByRole('button', { name: /Nuevo EDP/i })).toBeVisible({
      timeout: 45_000,
    });

    await page.getByRole('button', { name: /Nuevo EDP/i }).click();
    await expect(page.getByRole('heading', { name: /Nuevo Estado de Pago/i })).toBeVisible();

    await page.fill('input[name="nombreCorto"]', nombreEdp);
    await page.fill('input[name="porcentajeAvanceAcumulado"]', '25');
    await page.fill('input[name="porcentajeRetencionGarantia"]', '5');
    await page.fill('input[name="montoNetoCobrado"]', '5000000');

    await page.getByRole('button', { name: /Crear EDP/i }).click();

    await expect(page.getByText(nombreEdp, { exact: false }).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/Borrador/i).first()).toBeVisible();
  });

  test('3) marcar asistencia por QR con validación de RUT y PIN', async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'es-CL',
      timezoneId: 'America/Santiago',
      permissions: ['geolocation'],
      geolocation: { latitude: -33.425, longitude: -70.615 },
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      try {
        localStorage.setItem('obrapro:cookie-notice-visto', '1');
      } catch {
        // Sin almacenamiento en entornos restringidos.
      }
    });

    try {
      await page.goto(`/marca-asistencia/${E2E_QR_TOKEN}`, {
        waitUntil: 'domcontentloaded',
      });

      const inputRut = page.getByPlaceholder('Escribe tu RUT');
      await expect(inputRut).toBeVisible({ timeout: 30_000 });
      await inputRut.fill(E2E_TRAB_RUT);

      // El servidor confirma el trabajador por RUT sin exponer la nómina.
      await expect(page.getByText('Pedro Campos E2E')).toBeVisible({
        timeout: 20_000,
      });

      const inputPin = page.getByLabel('PIN de firma del trabajador');
      await inputPin.fill(E2E_TRAB_PIN);

      const botonMarcar = page.getByRole('button', {
        name: /Marcar Entrada\s*—\s*Pedro/i,
      });
      await expect(botonMarcar).toBeEnabled();
      await botonMarcar.click();

      await expect(page.getByRole('heading', { name: /¡Buen día!/i })).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByText('Pedro Campos E2E')).toBeVisible();
      await expect(page.getByText('Hora registrada')).toBeVisible();
      await expect(page.getByText('Hash')).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

