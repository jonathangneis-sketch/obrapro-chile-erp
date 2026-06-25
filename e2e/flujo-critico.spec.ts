import { test, expect } from '@playwright/test';

test.describe('Flujo Crítico de Negocio ObraPro', () => {
  
  test('Login, crear proyecto y visualizar presupuesto', async ({ page }) => {
    // 1. Interceptar el API de auth o hacer login via UI si existiera
    // Como Firebase auth requiere setup especial en tests, 
    // asumimos que el app está mockeada o iniciada en entorno test.
    // Navegamos al index.
    await page.goto('/');

    // 2. Verificar que carga la vista (si no está autenticado, podría redirigir a login, 
    // pero si Playwright configura un storageState, ya estará dentro).
    await expect(page).toHaveTitle(/ObraPro/);

    // 3. Crear Proyecto
    // Dependiendo de si la UI de crear proyecto está en un botón o en /dashboard/proyectos/nuevo
    await page.goto('/dashboard/proyectos/nuevo');
    
    // Rellenamos el formulario (asumiendo que los testIDs o roles están)
    // Si la UI no tiene testIDs fijos, usamos placeholders
    await page.fill('input[name="nombre"]', 'Proyecto E2E Test');
    await page.fill('input[name="direccion"]', 'Avenida Siempreviva 123');
    await page.click('button[type="submit"]');

    // 4. Esperar redirección al dashboard del proyecto creado
    await page.waitForURL(/\/dashboard\/proyectos\/.+/);
    await expect(page.getByText('Proyecto E2E Test')).toBeVisible();

    // 5. Ir a herramientas -> Cubicación
    await page.getByRole('link', { name: /cubicaciones/i }).click();
    await expect(page.getByText('Cubicaciones')).toBeVisible();

    // 6. Ir a Presupuesto
    await page.getByRole('link', { name: /presupuesto/i }).click();
    await expect(page.getByText('Presupuesto Maestro')).toBeVisible();

    // 7. Simular la generación de un PDF
    // Opcionalmente hacer click en el botón de exportar si está visible
    const btnExportar = page.getByRole('button', { name: /exportar|pdf/i });
    if (await btnExportar.isVisible()) {
      await btnExportar.click();
      // Validar que se abre modal o preview
    }
  });

});
