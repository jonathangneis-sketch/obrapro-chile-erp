import { test, expect } from '@playwright/test';
import { setupProfileMocks } from '../utils/mocks';

test.describe('Integrations - Test Connection', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard/perfil');
    setupProfileMocks(page);
  });

  test('test connection UI flow', async ({ page }) => {
    const integrationCard = page.locator('[data-testid="integration-card-sii"]');
    await integrationCard.locator('[data-testid="integration-test"]').click();
    await expect(page.locator('text=Conexión con Servicio de Impuestos Internos (SII) establecida correctamente')).toBeVisible();
  });
});
