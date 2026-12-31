import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import {
  CIFRAS_LIQUIDACION,
  USA_EMULADOR,
  contextoDueno,
  iniciarSesionEnPanel,
  periodoActualChile,
  rutInventado,
  sembrarLiquidacion,
  sembrarTrabajador,
  sufijoCorrida,
} from '../support/emulador';

/**
 * RR.HH. emite una liquidación de sueldo desde el panel y descarga el PDF oficial.
 *
 * Solo contra los emuladores locales (sin `E2E_EMULADOR=1` se omite). Trabajador y
 * cifras inventados. Storage no existe en estas pruebas: el servidor guarda la ruta
 * del archivo y, al no encontrarlo, regenera el mismo documento al descargarlo.
 *
 * Qué protege: que el botón «Emitir y enviar» deje la liquidación emitida, que el
 * PDF descargado sea de verdad un PDF con el nombre y el líquido del trabajador, y
 * que NO imprima el código de verificación ni el enlace del QR (son de uso interno;
 * ver `LiquidacionPdfDocument`).
 */
test.describe('Liquidación de sueldo: emisión y PDF desde RR.HH. (emulador)', () => {
  test.skip(!USA_EMULADOR, 'Define E2E_EMULADOR=1 con los emuladores de Firebase levantados y sembrados.');
  test.setTimeout(240_000);

  test('emite desde el panel, descarga el PDF y su texto es el correcto', async ({ page }, testInfo) => {
    const sufijo = sufijoCorrida();
    const { orgId } = await contextoDueno();
    const periodo = periodoActualChile();
    const rut = rutInventado();
    const nombres = 'Valentina';
    const apellidos = `Quispe Soto ${sufijo.toUpperCase()}`;
    const nombreCompleto = `${nombres} ${apellidos}`;
    const trabajadorId = `trab-liq-${sufijo}`;

    await sembrarTrabajador({ id: trabajadorId, orgId, nombres, apellidos, rut });
    await sembrarLiquidacion({
      id: `${trabajadorId}_${periodo}`,
      orgId,
      trabajadorId,
      nombre: nombreCompleto,
      rut,
      periodo,
      estado: 'borrador',
    });

    await iniciarSesionEnPanel(page);
    await page.goto('/dashboard/rrhh/liquidaciones', { waitUntil: 'domcontentloaded' });

    const buscador = page.getByPlaceholder('Buscar por trabajador o RUT…');
    await expect(buscador).toBeVisible({ timeout: 90_000 });
    await buscador.fill(rut);

    const fila = page.getByRole('row').filter({ hasText: nombreCompleto });
    await expect(fila).toBeVisible({ timeout: 45_000 });
    await expect(fila.getByText('Sin emitir')).toBeVisible();
    await expect(fila.getByText('Borrador', { exact: true })).toBeVisible();

    // Antes de emitir no existe documento oficial: el botón para verlo está deshabilitado.
    const ver = fila.locator('button').filter({ has: page.locator('svg.lucide-eye') });
    await expect(ver).toBeDisabled();

    // Emitir. El trabajador no tiene correo: se emite igual y se avisa con claridad.
    await fila.getByRole('button', { name: /Emitir y enviar/ }).click();
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: /emitida/i }).first()).toBeVisible({
      timeout: 90_000,
    });

    await expect(fila.getByText('Emitida', { exact: true })).toBeVisible({ timeout: 45_000 });
    await expect(fila.getByRole('button', { name: /Reenviar/ })).toBeVisible();
    await expect(ver).toBeEnabled();

    // Se abre la vista previa y desde ahí se descarga el PDF oficial.
    await ver.click();
    const visor = page.getByRole('dialog');
    await expect(visor).toBeVisible({ timeout: 90_000 });
    const [descarga] = await Promise.all([
      page.waitForEvent('download', { timeout: 90_000 }),
      visor.getByRole('button', { name: 'Descargar' }).click(),
    ]);
    expect(descarga.suggestedFilename()).toBe(`Liquidacion_${periodo}_${rut}.pdf`);
    const ruta = await descarga.path();
    expect(ruta, 'La descarga no dejó archivo en disco').toBeTruthy();
    const bytes = await readFile(ruta);

    expect(bytes.subarray(0, 5).toString('latin1'), 'El archivo descargado no es un PDF').toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(2_000);

    await testInfo.attach('liquidacion.pdf', { body: bytes, contentType: 'application/pdf' });

    const pdfParse = (await import('pdf-parse')).default;
    // El PDF separa las letras de los rótulos (interletraje): se compara sin espacios,
    // sin tildes y sin distinguir mayúsculas.
    const compacto = (t: string) =>
      t
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '')
        .toUpperCase();
    const texto = compacto((await pdfParse(bytes)).text);

    // Lo que el trabajador y RR.HH. tienen que poder leer.
    expect(texto).toContain(compacto(nombres));
    expect(texto).toContain(compacto(apellidos));
    expect(texto).toContain(compacto(rut));
    expect(texto).toContain(compacto('Líquido a pagar'));
    expect(texto).toContain(compacto(CIFRAS_LIQUIDACION.liquidoTexto));

    // Lo que NO debe imprimirse: código de verificación ni enlace de verificación del QR.
    expect(texto).not.toContain(compacto('Código de verificación'));
    expect(texto).not.toContain('VERIFIC');
    expect(texto).not.toContain('PORTAL/VERIFICAR');
  });
});
