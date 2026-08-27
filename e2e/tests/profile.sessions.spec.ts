import { test, expect } from '@playwright/test';
import { setupProfileMocks } from '../utils/mocks';

test.describe('Profile - Sessions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard/perfil');
    setupProfileMocks(page);
  });

  test('list sessions and revoke single session', async ({ page }) => {
    await expect(page.locator('[data-testid="sessions-table"]')).toBeVisible();

    // Ensure 3 mock sessions are listed initially
    await expect(page.locator('[data-testid="session-row"]')).toHaveCount(3);

    // Revoke second session (index 1 is mock dev-2)
    const revokeBtn = page.locator('[data-testid="session-row"]').nth(1).locator('button', { hasText: 'Cerrar Sesión' });
    await revokeBtn.click();

    // Expect toast success
    await expect(page.locator('text=Sesión cerrada correctamente')).toBeVisible();
    
    // Now should be 2 sessions
    await expect(page.locator('[data-testid="session-row"]')).toHaveCount(2);
  });

  test('revoke all sessions', async ({ page }) => {
    page.on('dialog', dialog => dialog.accept()); // Automatically accept the confirm dialog
    await page.click('[data-testid="revoke-all-sessions"]');
    
    await expect(page.locator('text=Todas las demás sesiones han sido revocadas')).toBeVisible();
    
    // Only current session remains
    await expect(page.locator('[data-testid="session-row"]')).toHaveCount(1);
  });
});
