import { test, expect } from '@playwright/test';

test.describe('Expediente DOM Ley 21.718', () => {
  test('Flujo de Inicialización y Registro', async ({ page }) => {
    const runId = Date.now();
    // 1. Navegamos al proyecto test dinámico
    await page.goto(`/dashboard/proyectos/test-project-${runId}/herramientas/expediente-dom`);

    // Esperamos a que termine de cargar
    await page.waitForFunction(() => !document.body.innerText.includes('Cargando expediente'));

    // Asumimos que no está inicializado
    const btnInicializar = page.getByRole('button', { name: /Inicializar Expediente/i });
    if (await btnInicializar.isVisible()) {
      await btnInicializar.click();
    }

    // 2. Verificamos que cargue la interfaz principal
    await expect(page.getByText('Estado: EN_PREPARACION')).toBeVisible();

    // 3. Llenamos el formulario de ingreso a DOM
    await page.fill('input[placeholder="Ej: Las Condes"]', 'Las Condes');
    // Set a date for "Fecha de Ingreso DOM"
    await page.fill('input[type="date"]', '2026-06-01');

    await page.getByRole('button', { name: /Registrar Ingreso/i }).click();

    // 4. Verificamos el nuevo estado y el cálculo
    await expect(page.getByText('Estado: INGRESADO')).toBeVisible();
    await expect(page.getByText('Vencimiento Legal Pronunciamiento')).toBeVisible();
    // 30 working days from 2026-06-01 would skip weekends and holidays (like June 29). 
    // The date should be visible in red box
    await expect(page.locator('.text-red-900.font-bold')).toBeVisible();
  });
});
