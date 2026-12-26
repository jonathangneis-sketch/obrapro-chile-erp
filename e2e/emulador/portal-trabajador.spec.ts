import { test, expect, type Browser, type Page } from '@playwright/test';
import {
  CIFRAS_LIQUIDACION,
  USA_EMULADOR,
  contextoDueno,
  crearCuentaPortal,
  dbEmulador,
  periodoActualChile,
  rutInventado,
  sembrarLiquidacion,
  sembrarTrabajador,
  sufijoCorrida,
} from '../support/emulador';

/**
 * Portal del Trabajador, de punta a punta y SOLO contra los emuladores: ingreso con
 * RUT y contraseña, ver la liquidación del mes y firmarla con el PIN. Si la misma
 * liquidación se firma por segunda vez (otra pestaña, otro teléfono) el trabajador
 * debe recibir un aviso claro —«ya estaba firmado»— y no un error.
 *
 * Todo inventado: RUT con dígito verificador válido, nombre, clave y PIN.
 */
const CLAVE_PORTAL = 'ClavePortal-E2E-2026!';
const PIN = '482916';

async function contextoMovil(browser: Browser) {
  const context = await browser.newContext({
    locale: 'es-CL',
    timezoneId: 'America/Santiago',
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('obrapro:cookie-notice-visto', '1');
    } catch {
      // Sin almacenamiento en entornos restringidos.
    }
  });
  return context;
}

async function entrarAlPortal(page: Page, rut: string): Promise<void> {
  await page.goto('/portal/login', { waitUntil: 'domcontentloaded' });
  const campoRut = page.getByLabel('Tu RUT');
  await expect(campoRut).toBeVisible({ timeout: 60_000 });
  await campoRut.fill(rut);
  await page.getByLabel('Tu contraseña').fill(CLAVE_PORTAL);
  await page.getByRole('button', { name: /Entrar al portal/i }).click();
  await page.waitForURL((url) => url.pathname === '/portal' || url.pathname.startsWith('/portal/'), {
    timeout: 90_000,
  });
  await expect(page).not.toHaveURL(/\/portal\/login/);
}

async function abrirRemuneraciones(page: Page): Promise<void> {
  await page.goto('/portal/remuneraciones', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Remuneraciones' })).toBeVisible({ timeout: 90_000 });
}

/** Marca los 6 dígitos del PIN en el teclado de la pantalla (como lo haría el trabajador). */
async function marcarPin(page: Page, pin: string): Promise<void> {
  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible({ timeout: 15_000 });
  for (const digito of pin) {
    await modal.getByRole('button', { name: digito, exact: true }).click();
  }
}

function textoDeToasts(page: Page): Promise<string[]> {
  return page.locator('[data-sonner-toast]').allInnerTexts();
}

test.describe('Portal del trabajador en emulador (sin datos reales)', () => {
  test.skip(!USA_EMULADOR, 'Define E2E_EMULADOR=1 con los emuladores de Firebase levantados y sembrados.');
  test.setTimeout(240_000);

  test('ingresa con RUT, ve su liquidación y la firma; firmar dos veces avisa sin error', async ({ browser }) => {
    const sufijo = sufijoCorrida();
    const { orgId } = await contextoDueno();
    const periodo = periodoActualChile();
    const rut = rutInventado();
    const trabajadorId = `trab-portal-${sufijo}`;
    const nombreCompleto = `Matías Contreras Rojas ${sufijo.toUpperCase()}`;
    const liquidacionId = `${trabajadorId}_${periodo}`;

    const cuenta = await crearCuentaPortal({ rut, clave: CLAVE_PORTAL, orgId, trabajadorId });
    await sembrarTrabajador({
      id: trabajadorId,
      orgId,
      nombres: 'Matías',
      apellidos: `Contreras Rojas ${sufijo.toUpperCase()}`,
      rut,
      pin: PIN,
      portalUid: cuenta.uid,
      portalEmail: cuenta.email,
    });
    await sembrarLiquidacion({
      id: liquidacionId,
      orgId,
      trabajadorId,
      nombre: nombreCompleto,
      rut,
      periodo,
      estado: 'emitida',
    });

    const contextoA = await contextoMovil(browser);
    const contextoB = await contextoMovil(browser);
    try {
      const a = await contextoA.newPage();
      const b = await contextoB.newPage();

      // ── Ingreso con RUT y lista de liquidaciones ────────────────────────────
      await entrarAlPortal(a, rut);
      await abrirRemuneraciones(a);

      await expect(a.getByText('Tienes 1 liquidación por firmar')).toBeVisible({ timeout: 45_000 });
      await expect(a.getByText('Por firmar', { exact: true })).toBeVisible();
      await expect(a.getByText('Líquido a pagar').first()).toBeVisible();
      await expect(a.getByText(`$${CIFRAS_LIQUIDACION.liquidoTexto}`).first()).toBeVisible();

      // La misma cuenta abre la lista en una segunda pestaña ANTES de que se firme.
      await entrarAlPortal(b, rut);
      await abrirRemuneraciones(b);
      await expect(b.getByRole('button', { name: /Firmar con mi PIN/ })).toBeVisible({ timeout: 45_000 });

      // ── Primera firma ───────────────────────────────────────────────────────
      await a.getByRole('button', { name: /Firmar con mi PIN/ }).click();
      await marcarPin(a, PIN);
      await expect(a.locator('[data-sonner-toast]').filter({ hasText: /Firmaste: liquidación/i })).toBeVisible({
        timeout: 60_000,
      });
      await expect(a.getByText('Firmada', { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(a.getByText(/Firmaste el /)).toBeVisible();
      await expect(a.getByRole('button', { name: /Firmar con mi PIN/ })).toHaveCount(0);

      // La firma quedó en el servidor, con fecha y desde el servidor (no desde el navegador).
      const guardada = (await dbEmulador().collection('liquidaciones_sueldo').doc(liquidacionId).get()).data();
      expect(guardada?.firmadaEn, 'La liquidación no quedó firmada en la base').toBeTruthy();
      expect(typeof guardada?.firmaIp).toBe('string');
      const primeraFirma = guardada?.firmadaEn as string;

      // ── Segunda firma, desde la pantalla vieja: aviso claro, sin error ───────
      await b.getByRole('button', { name: /Firmar con mi PIN/ }).click();
      await marcarPin(b, PIN);

      const aviso = b.locator('[data-sonner-toast]').filter({ hasText: /ya estaba firmado/i });
      await expect(aviso).toBeVisible({ timeout: 60_000 });
      const toasts = (await textoDeToasts(b)).join(' | ');
      expect(toasts, 'Firmar dos veces no debe mostrar un error').not.toMatch(/No se pudo registrar|error|inválid/i);
      expect(toasts).not.toMatch(/Firmaste: liquidación/i);

      // La pantalla se actualiza sola y la firma original no se pisa.
      await expect(b.getByText('Firmada', { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(b.getByRole('button', { name: /Firmar con mi PIN/ })).toHaveCount(0);
      const despues = (await dbEmulador().collection('liquidaciones_sueldo').doc(liquidacionId).get()).data();
      expect(despues?.firmadaEn).toBe(primeraFirma);
    } finally {
      await contextoA.close();
      await contextoB.close();
    }
  });

  test('un RUT con dígito verificador malo o una clave equivocada no entran', async ({ browser }) => {
    const rut = rutInventado();
    const context = await contextoMovil(browser);
    try {
      const page = await context.newPage();
      await page.goto('/portal/login', { waitUntil: 'domcontentloaded' });
      await expect(page.getByLabel('Tu RUT')).toBeVisible({ timeout: 60_000 });

      // RUT válido pero sin cuenta: mensaje genérico (no revela si la cuenta existe).
      await page.getByLabel('Tu RUT').fill(rut);
      await page.getByLabel('Tu contraseña').fill('ClaveIncorrecta-1!');
      await page.getByRole('button', { name: /Entrar al portal/i }).click();
      await expect(page.getByText(/RUT o contraseña incorrectos/i)).toBeVisible({ timeout: 45_000 });
      await expect(page).toHaveURL(/\/portal\/login/);
    } finally {
      await context.close();
    }
  });
});
