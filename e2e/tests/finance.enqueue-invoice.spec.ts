import { test, expect } from '@playwright/test';

// MOCK PROFILE DE EJEMPLO (Se asume implementación base en e2e/utils)
// import { setupProfileMocks } from '../utils/mocks'; 

test.describe('Finance - Enqueue Invoice', () => {
  test.beforeEach(async ({ page }) => {
    // Si la ruta no existe visualmente aún, esto fallará, 
    // pero dejamos el test preparado para cuando exista la UI.
    // await page.goto('/finance/invoices/new');
    // setupProfileMocks(page);
    
    // Mock POST /api/v1/finance/invoices to return 202
    await page.route('**/api/v1/finance/invoices', route => {
      route.fulfill({ status: 202, contentType: 'application/json', body: JSON.stringify({ ok: true, taskId: 'task-123' }) });
    });
  });

  // SKIP until UI is ready
  test.skip('user submits invoice and sees background processing toast', async ({ page }) => {
    await page.fill('[data-testid="receptor-rut"]', '76.543.210-K');
    await page.fill('[data-testid="monto-total"]', '150000');
    await page.selectOption('[data-testid="tipo-dte"]', '33');
    await page.click('[data-testid="submit-invoice"]');

    await expect(page.locator('text=La factura se está procesando en segundo plano')).toBeVisible();
  });
});
