import { test, expect } from '@playwright/test';

test.describe('Parte Diario Mobile', () => {

  test('Cargar interfaz de parte diario, agregar dotación y guardar', async ({ page }) => {
    // 1. Navegar a Parte Diario
    await page.goto('/dashboard/proyectos/test-project/herramientas/parte-diario');

    // 2. Verificar que cargó la UI principal
    await expect(page.getByText('Datos Generales')).toBeVisible();
    await expect(page.getByText('Dotación')).toBeVisible();
    
    // 3. Añadir dotación
    // El botón PlusCircle está junto a "Dotación"
    const btnDotacion = page.locator('section').filter({ hasText: 'Dotación' }).locator('button').first();
    await btnDotacion.click();

    // Verificamos que aparece la línea de dotación (select y number input)
    await expect(page.locator('select').filter({ hasText: /Maestro/ })).toBeVisible();

    // Cambiar cantidad
    const inputCantidad = page.locator('input[type="number"]').first();
    await inputCantidad.fill('5');

    // 4. Guardar
    const btnGuardar = page.getByRole('button', { name: /Guardar Parte Diario/i });
    await btnGuardar.click();

    // No testeamos la alerta de success de window.alert fácilmente en playwright 
    // a menos que intercepte el dialog.
    page.on('dialog', dialog => dialog.accept());
  });

});
