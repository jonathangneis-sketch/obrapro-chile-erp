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

/** Genera un RUT chileno válido (módulo 11) distinto al sembrado y único por corrida. */
function generarRutValidoUnico(): string {
  // Base de 8 dígitos entre 15.000.000 y 24.999.999 para no chocar con 12.345.678-5.
  const cuerpoNum = 15_000_000 + (Date.now() % 9_999_999);
  const cuerpo = String(cuerpoNum);
  let suma = 0;
  let mult = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const resto = 11 - (suma % 11);
  const dv = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return `${cuerpo}-${dv}`;
}

async function sinDesbordeHorizontal(page: Page): Promise<void> {
  const medicion = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    medicion.scrollWidth,
    `Desborde horizontal detectado: scrollWidth=${medicion.scrollWidth} > innerWidth=${medicion.innerWidth}`,
  ).toBeLessThanOrEqual(medicion.innerWidth + 1);
}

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
  // Señal de hidratación (React adjunta sus props al nodo del formulario): reemplaza la espera fija de 800 ms.
  await expect
    .poll(() =>
      page
        .locator('form')
        .first()
        .evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps$'))),
    )
    .toBe(true);
  // Sin espera fija: se reintenta el llenado hasta que el valor persiste (los inputs controlados
  // pierden lo escrito si se rellenan antes de hidratar).
  await expect(async () => {
    await page.locator('form input[type="email"]').fill(E2E_EMAIL);
    await page.locator('form input[type="password"]').fill(E2E_PASS);
    await expect(page.locator('form input[type="email"]')).toHaveValue(E2E_EMAIL, { timeout: 1_000 });
    await expect(page.locator('form input[type="password"]')).toHaveValue(E2E_PASS, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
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

  test('4) RRHH: crear trabajador con RUT válido y verificarlo en el directorio', async ({ page }) => {
    const sufijo = String(Date.now()).slice(-6);
    const rutNuevo = generarRutValidoUnico();
    const nombres = 'Camila';
    const apellidos = `Rojas E2E ${sufijo}`;

    await iniciarSesionEmulador(page);

    await page.goto('/dashboard/rrhh/trabajadores/nuevo', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('#trabajador-rut')).toBeVisible({ timeout: 45_000 });

    await page.fill('#trabajador-rut', rutNuevo);
    await page.fill('#trabajador-nombres', nombres);
    await page.fill('#trabajador-apellidos', apellidos);
    await page.locator('select[name="sexo"]').selectOption('femenino');
    await page.fill('#trabajador-cargo-id', 'Trazadora');
    await page.fill('#trabajador-sueldo-base', '950000');

    await page.getByRole('button', { name: /GUARDAR FICHA/i }).first().click();

    await page
      .waitForURL(/\/dashboard\/rrhh\/trabajadores\/?$/, { timeout: 60_000 })
      .catch(async () => {
        throw new Error(
          `No se registró el trabajador (${rutNuevo}). Avisos: ${await textoDeToasts(page)}`,
        );
      });

    const buscador = page.getByPlaceholder(/BUSCAR POR NOMBRE, RUT O CARGO/i);
    await expect(buscador).toBeVisible({ timeout: 45_000 });
    await buscador.fill(apellidos);

    await expect(page.getByText(apellidos, { exact: false }).first()).toBeVisible({
      timeout: 30_000,
    });
  });

  test('5) confirmación DOM con B2BConfirmModal sin window.confirm en documentación', async ({ page }) => {
    let dialogosNativos = 0;
    page.on('dialog', async (dialog) => {
      dialogosNativos++;
      await dialog.dismiss();
    });

    await iniciarSesionEmulador(page);

    await page.goto(`/dashboard/proyectos/${E2E_PROY_ID}/documentacion`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.getByRole('heading', { name: /Documentación del proyecto/i }),
    ).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/Cargando documentos/i)).toBeHidden({
      timeout: 30_000,
    });

    const botonesEliminar = page.locator('button[aria-label^="Eliminar "]');
    if ((await botonesEliminar.count()) === 0) {
      const nombreSubido = `Plano-Confirm-${Date.now()}.pdf`;
      await page.getByLabel('Elegir archivos para subir').setInputFiles({
        name: nombreSubido,
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n%%EOF\n'),
      });
      await expect(page.getByText(nombreSubido)).toBeVisible({ timeout: 30_000 });
    }

    const botonEliminar = botonesEliminar.first();
    await expect(botonEliminar).toBeVisible({ timeout: 30_000 });
    const ariaLabel = (await botonEliminar.getAttribute('aria-label')) ?? '';
    const nombreDoc = ariaLabel.replace(/^Eliminar\s+/i, '').trim();
    expect(nombreDoc.length).toBeGreaterThan(0);

    // 1. Abrir modal DOM y cancelar: no debe borrar ni abrir window.confirm.
    await botonEliminar.click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible({ timeout: 10_000 });
    await expect(dialogo.getByText(/Eliminar documento/i)).toBeVisible();
    await expect(dialogo.getByText(nombreDoc, { exact: false })).toBeVisible();
    expect(dialogosNativos).toBe(0);

    await dialogo.getByRole('button', { name: /^Cancelar$/i }).click();
    await expect(dialogo).toBeHidden({ timeout: 10_000 });
    await expect(page.getByText(nombreDoc, { exact: true }).first()).toBeVisible();

    // 2. Reabrir modal DOM y confirmar: debe ejecutar el borrado sin window.confirm.
    await page.getByRole('button', { name: `Eliminar ${nombreDoc}` }).first().click();
    await expect(dialogo).toBeVisible({ timeout: 10_000 });
    await dialogo.getByRole('button', { name: /^Eliminar$/i }).click();

    await expect(dialogo).toBeHidden({ timeout: 20_000 });
    await expect(page.getByText(nombreDoc, { exact: true })).toHaveCount(0, {
      timeout: 20_000,
    });
    expect(dialogosNativos).toBe(0);
  });

  test('6) flujos públicos y responsivos en 320 px (/portal y /denuncia-karin)', async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'es-CL',
      timezoneId: 'America/Santiago',
      viewport: { width: 320, height: 640 },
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
      // 6A. /portal → redirige a /portal/login, valida RUT inválido en español y sin desborde en 320 px.
      await page.goto('/portal', { waitUntil: 'domcontentloaded' });
      await page.waitForURL(/\/portal\/login/, { timeout: 45_000 });

      const inputRut = page.getByLabel('Tu RUT');
      const inputClave = page.getByLabel('Tu contraseña');
      await expect(inputRut).toBeVisible({ timeout: 30_000 });
      await expect(inputClave).toBeVisible();
      await sinDesbordeHorizontal(page);

      await inputRut.fill('12.345.678-0');
      await inputClave.click();
      await expect(inputRut).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#portal-rut-error')).toContainText(/Dígito verificador incorrecto/i);

      await inputClave.fill('ClavePrueba123!');
      await page.getByRole('button', { name: /Entrar al portal/i }).click();
      await expect(
        page.getByText(/Escribe tu RUT completo, con su dígito verificador/i),
      ).toBeVisible({ timeout: 20_000 });
      await sinDesbordeHorizontal(page);

      // 6B. /denuncia-karin en 320 px: render limpio, 0 desbordes y campos accesibles.
      await page.goto('/denuncia-karin?org=org-e2e-demo', {
        waitUntil: 'domcontentloaded',
      });
      await expect(
        page.getByRole('heading', { name: /Canal de Denuncia Segura/i }),
      ).toBeVisible({ timeout: 30_000 });
      await sinDesbordeHorizontal(page);

      await page.getByRole('button', { name: /Ingresar Denuncia Anónima/i }).click();
      await expect(page.locator('select')).toBeVisible();
      await expect(page.locator('textarea')).toBeVisible();
      const botonEnviar = page.getByRole('button', {
        name: /Enviar Denuncia Confidencial/i,
      });
      await expect(botonEnviar).toBeVisible();
      const cajaBoton = await botonEnviar.boundingBox();
      expect(cajaBoton).not.toBeNull();
      if (cajaBoton) {
        expect(cajaBoton.x).toBeGreaterThanOrEqual(0);
        expect(cajaBoton.x + cajaBoton.width).toBeLessThanOrEqual(321);
      }
      await sinDesbordeHorizontal(page);

      await page.getByRole('button', { name: /^Cancelar$/i }).click();
      await page.getByRole('button', { name: /Consultar Estado de Denuncia/i }).click();
      await expect(page.getByPlaceholder('KARIN-2026-XXXXX')).toBeVisible();
      await sinDesbordeHorizontal(page);
    } finally {
      await context.close();
    }
  });
});

