import { test, expect } from '@playwright/test';

test.describe('Landing Page v2 Smoke Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:3000');
  });

  test('Hero renders correctly', async ({ page }) => {
    // Check main headline
    await expect(page.locator('h1')).toContainText('ObraPro');
    // Check CTA buttons exist
    await expect(page.getByRole('button', { name: 'Solicitar demo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ver demo en 60s' })).toBeVisible();
  });

  test('Demo Modal opens and validates input', async ({ page }) => {
    // Click CTA
    await page.getByRole('button', { name: 'Solicitar demo' }).click();
    
    // Check modal opens
    const modalHeading = page.getByRole('heading', { name: 'Solicita una Demo' });
    await expect(modalHeading).toBeVisible();

    // Try to submit empty form
    await page.getByRole('button', { name: 'Solicitar Demo', exact: true }).click();

    // Check validation messages (Zod)
    await expect(page.getByText('Ingresa un email corporativo válido.')).toBeVisible();
    await expect(page.getByText('El nombre de la empresa es muy corto.')).toBeVisible();

    // Fill form
    await page.getByLabel('Email Corporativo').fill('test@empresa.com');
    await page.getByLabel('Empresa').fill('Constructora Test');

    // Submit
    await page.getByRole('button', { name: 'Solicitar Demo', exact: true }).click();

    // Check success state
    await expect(page.getByText('¡Solicitud recibida!')).toBeVisible({ timeout: 5000 });
  });

  test('Social Proof section renders', async ({ page }) => {
    await expect(page.getByText('CONFIANZA DE LAS MEJORES CONSTRUCTORAS Y CONTRATISTAS')).toBeVisible();
    await expect(page.getByText('Carlos Romero')).toBeVisible();
  });
});
