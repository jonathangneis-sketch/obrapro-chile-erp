import { test, expect } from '@playwright/test';
import { setupProfileMocks } from '../utils/mocks';

test.describe('Profile - 2FA Enrolment', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard/perfil');
    setupProfileMocks(page);
  });

  test('enrol TOTP flow and receive backup codes', async ({ page }) => {
    await page.getByRole('button', { name: /Autenticación en Dos Pasos/i }).click();

    await expect(page.locator('[data-testid="2fa-modal"]')).toBeVisible();

    // Click Continuar to go to step 2
    await page.getByRole('button', { name: /Continuar/i }).click();

    // Step 2: QR shown
    await expect(page.locator('[data-testid="2fa-qr"]')).toBeVisible();
    await expect(page.locator('[data-testid="2fa-secret"]')).toContainText('ABCD');

    // Step 2: simulate entering OTP
    await page.fill('[data-testid="2fa-otp"]', '123456');
    await page.click('[data-testid="2fa-verify"]');

    // Mock backend returns success; show backup codes
    await expect(page.locator('[data-testid="2fa-backup-codes"]')).toBeVisible();
    await expect(page.locator('[data-testid="2fa-backup-codes"] > div')).toHaveCount(10);
  });
});
