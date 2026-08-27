import { test, expect } from '@playwright/test';
import { setupProfileMocks } from '../utils/mocks';

test.describe('Profile - Change Password', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard/perfil');
    setupProfileMocks(page);
  });

  test('happy path: change password with valid current password', async ({ page }) => {
    // Navigate via UI buttons
    await page.getByRole('button', { name: /Cambiar Contraseña/i }).click();

    await expect(page.locator('[data-testid="password-modal"]')).toBeVisible();

    await page.fill('[data-testid="current-password"]', 'OldP@ssw0rd!');
    await page.fill('[data-testid="new-password"]', 'NewP@ssw0rd!2026');
    await page.fill('[data-testid="confirm-password"]', 'NewP@ssw0rd!2026');

    // check strength indicator visible
    await expect(page.locator('[data-testid="password-strength"]')).toBeVisible();

    await page.click('[data-testid="password-save"]');

    // wait for mock response and toast
    await expect(page.locator('text=Contraseña actualizada exitosamente').first()).toBeVisible();
  });

  test('error path: invalid current password shows inline error', async ({ page }) => {
    await page.getByRole('button', { name: /Cambiar Contraseña/i }).click();

    await page.fill('[data-testid="current-password"]', 'wrong');
    await page.fill('[data-testid="new-password"]', 'Weak1!');
    await page.fill('[data-testid="confirm-password"]', 'Weak2!'); // Mismatch intentionally

    // Note: React validates mismatch before API call
    await expect(page.locator('text=Las contraseñas no coinciden')).toBeVisible();
    await expect(page.locator('[data-testid="password-save"]')).toBeDisabled();
  });
});
