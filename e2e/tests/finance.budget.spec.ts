import { test, expect } from '@playwright/test';

test.describe('Finance Dashboard', () => {
  test('renders KPIs, cashflow chart and projects table', async ({ page }) => {
    await page.goto('/finance/dashboard');
    
    // Validar Título Principal
    await expect(page.locator('text=Centro de Control Financiero')).toBeVisible();
    
    // Validar KPIs
    await expect(page.locator('[data-testid="kpi-Presupuesto Total"]')).toBeVisible();
    await expect(page.locator('[data-testid="kpi-Saldo Disponible"]')).toBeVisible();
    
    // Validar Gráfico de Flujo de Caja
    await expect(page.locator('[data-testid="cashflow-chart"]')).toBeVisible();
    
    // Validar Tabla de Proyectos (Mocks)
    await expect(page.locator('text=Costanera Norte')).toBeVisible();
    await expect(page.locator('text=Edificio A')).toBeVisible();

    // Validar interactividad de Recharts (Tooltip al hacer hover)
    // Selecciona el primer <path> o <rect> que suele ser renderizado por Recharts
    const bar = page.locator('.recharts-bar-rectangle').first();
    // Recharts puede tomar un segundo en montar el SVG
    await bar.waitFor({ state: 'visible' }); 
    await bar.hover();
    
    // El tooltip debe aparecer al hacer hover
    await expect(page.locator('.recharts-tooltip-wrapper')).toBeVisible();
  });
});
