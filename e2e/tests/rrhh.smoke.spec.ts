import { test, expect } from '@playwright/test';

// Smoke test para el módulo de RRHH
// Flujo: Crear Empleado -> Ejecutar Liquidación -> Verificar Boleta

test('RRHH E2E: Flujo completo de nómina (Crear Empleado y Liquidar)', async ({ page }) => {
  // 1. Navegar al dashboard de RRHH
  await page.goto('/dashboard/rrhh');
  await expect(page.locator('h1')).toContainText('Recursos Humanos');

  // 2. Crear empleado
  await page.getByRole('button', { name: 'Nuevo Trabajador' }).click();
  
  // Llenar formulario (simulado)
  await page.getByLabel('RUT').fill('12345678-9');
  await page.getByLabel('Nombres').fill('Juan');
  await page.getByLabel('Apellidos').fill('Pérez E2E');
  await page.getByLabel('Sueldo Base').fill('850000');
  await page.getByLabel('Tipo de Contrato').selectOption('indefinido');
  
  await page.getByRole('button', { name: 'Guardar' }).click();
  
  // Verificar notificación de éxito
  await expect(page.locator('.toast')).toContainText('Trabajador creado exitosamente');

  // 3. Navegar a liquidaciones
  await page.goto('/dashboard/rrhh/liquidaciones');
  await expect(page.locator('h1')).toContainText('Liquidaciones');

  // 4. Ejecutar liquidación para el trabajador
  const row = page.locator('tr', { hasText: 'Juan Pérez E2E' });
  await row.getByRole('button', { name: 'Calcular' }).click();

  // Validar resultados de la liquidación en el modal
  await expect(page.getByTestId('sueldo-base-modal')).toContainText('$ 850.000');
  
  // 5. Descargar boleta
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar PDF' }).click();
  const download = await downloadPromise;
  
  // Verificar descarga
  expect(download.suggestedFilename()).toContain('liquidacion');
});
