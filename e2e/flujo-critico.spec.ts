import { test, expect } from '@playwright/test';

/**
 * Camino del dinero (parte 1): crear un proyecto real y confirmar que
 * persiste y es visible en el portafolio y en su propia página de resumen.
 *
 * La autenticación corre antes vía el proyecto "setup" (e2e/auth.setup.ts),
 * que deja storageState ya logueado — este spec arranca directo en
 * /dashboard/proyectos/nuevo, sin lidiar con login.
 *
 * Selectores verificados contra src/app/dashboard/proyectos/nuevo/page.tsx:
 * el formulario NO tiene input "direccion" en el DOM (solo existe en el
 * estado inicial, nunca se renderiza) — no se usa aquí. Los campos
 * requeridos reales son nombre, cliente, region y comuna. El submit
 * redirige a /dashboard/proyectos (hub), no a /dashboard/proyectos/{id}.
 */

test.describe('Flujo Crítico de Negocio ObraPro — camino del dinero', () => {
  test('Crear proyecto y verificar que aparece en el portafolio', async ({ page }) => {
    const nombreProyecto = `Proyecto E2E ${Date.now()}`;

    await page.goto('/dashboard/proyectos/nuevo');
    await expect(page.locator('input[name="nombre"]')).toBeVisible();

    await page.fill('input[name="nombre"]', nombreProyecto);
    await page.fill('input[name="cliente"]', 'Cliente E2E SPA');
    await page.fill('input[name="region"]', 'Metropolitana');
    await page.fill('input[name="comuna"]', 'Santiago');

    await page.getByRole('button', { name: /DESPLEGAR ESTRATEGIA DE OFERTA/i }).click();

    // El alta redirige al hub de proyectos, no al detalle del proyecto.
    await page.waitForURL(/\/dashboard\/proyectos\/?$/, { timeout: 15_000 });

    // El proyecto recién creado debe aparecer listado en el portafolio.
    await page.goto('/dashboard/proyectos/portafolio');
    const filaProyecto = page.getByText(nombreProyecto, { exact: true });
    await expect(filaProyecto).toBeVisible({ timeout: 15_000 });

    // Entrar al proyecto y confirmar que carga su página de resumen.
    await filaProyecto.click();
    await page.waitForURL(/\/dashboard\/proyectos\/.+\/resumen/, { timeout: 15_000 });
    await expect(page.getByText(nombreProyecto).first()).toBeVisible();
  });
});
