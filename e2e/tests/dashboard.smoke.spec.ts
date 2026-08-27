import { test, expect } from '@playwright/test';

test.describe('Dashboard Módulos Smoke Tests', () => {
  // Configuración antes de cada prueba si se requiriera inicio de sesión simulado.
  // Por ahora, asumimos que estamos en un entorno de desarrollo con Mocks o acceso abierto.

  test('Debería cargar correctamente el Hub de Finanzas (CFO)', async ({ page }) => {
    // Navigate to Finanzas
    await page.goto('/dashboard/finanzas');
    
    // Expect a title "to contain" a substring.
    await expect(page).toHaveTitle(/ObraPro/i);
    
    // Verificar que el contenedor principal del módulo renderiza
    const mainTitle = page.locator('text=Dirección de Finanzas');
    await expect(mainTitle).toBeVisible();

    // Verificar componente de Bento Grid (ej: CashflowChart mockup)
    // El 'data-testid' se asume que existirá o el texto característico.
    const kpiElement = page.locator('text=Ingresos y Cobranza').first();
    await expect(kpiElement).toBeVisible();
  });

  test('Debería cargar correctamente el Hub de Capital Humano', async ({ page }) => {
    // Navigate to RRHH
    await page.goto('/dashboard/rrhh');
    
    const rrhhTitle = page.locator('text=Recursos Humanos');
    await expect(rrhhTitle).toBeVisible();
  });

  test('Debería renderizar de forma responsiva en móvil', async ({ page, isMobile }) => {
    // Saltarse la prueba si no está en un viewport móvil (esto lo maneja la config de Playwright)
    if (!isMobile) test.skip();

    await page.goto('/dashboard');
    
    // El botón del menú de navegación flotante (sidebar responsivo) debe ser visible en móvil
    const mobileMenuButton = page.locator('button[title="Mostrar panel lateral"]');
    await expect(mobileMenuButton).toBeVisible();
  });
});
