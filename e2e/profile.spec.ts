import { test, expect } from '@playwright/test';

test.describe('Enterprise Profile Page', () => {

  test.beforeEach(async ({ page }) => {
    // Navigate to the profile page
    // Since Firebase auth is mocked or requires manual login, this might redirect to login if unauthenticated.
    // For this smoke test, we assume the page is accessible or we test elements that render.
    // Since it's a real Next.js app, we can intercept the auth logic or just test UI states if accessible.
    await page.goto('/dashboard/perfil');
  });

  test('should render the identity section and user card', async ({ page }) => {
    // Check if main header is visible
    await expect(page.locator('h1').filter({ hasText: 'Mi Perfil' })).toBeVisible();
    
    // Check if the Avatar Card renders
    await expect(page.getByText('Usuario', { exact: true }).first()).toBeVisible();
  });

  test('should display active sessions panel', async ({ page }) => {
    // Ensure the ActiveSessionsPanel is visible
    await expect(page.getByText('Dispositivos y Sesiones')).toBeVisible();
    
    // Ensure mock sessions are listed (MacBook Pro, iPhone)
    await expect(page.getByText('MacBook Pro 16"')).toBeVisible();
    await expect(page.getByText('iPhone 13 Pro')).toBeVisible();
  });

  test('should allow opening the Email Change Modal', async ({ page }) => {
    // Click the "Cambiar" button for email
    await page.getByRole('button', { name: 'Cambiar', exact: true }).click();
    
    // Verify the modal appears
    await expect(page.getByText('Cambiar Correo')).toBeVisible();
    
    // Verify the password input exists
    await expect(page.getByPlaceholder('••••••••')).toBeVisible();
    
    // Close the modal
    await page.locator('button').filter({ hasText: 'Cancelar' }).click();
  });

  test('should render API Keys panel and allow creation', async ({ page }) => {
    // Check API Keys panel
    await expect(page.getByText('API Keys & Tokens')).toBeVisible();
    
    // Click New Token
    await page.getByRole('button', { name: 'Nuevo Token' }).click();
    
    // Check form
    await expect(page.getByText('Crear nuevo API Token')).toBeVisible();
    await expect(page.getByPlaceholder('Ej. Integración Zapier')).toBeVisible();
  });

});
