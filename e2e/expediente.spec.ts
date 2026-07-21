import { test, expect } from '@playwright/test';

/**
 * Camino del dinero (parte 3): Expediente DOM — plazos legales Ley 21.718.
 *
 * El spec original apuntaba a una ruta inexistente
 * (/dashboard/proyectos/test-project-{id}/herramientas/expediente-dom) sobre
 * un proyecto que nunca se crea, y esperaba textos ("Estado: EN_PREPARACION",
 * "Estado: INGRESADO") que no existen en el DOM real (el StatusBadge muestra
 * solo "EN PREPARACION" / "INGRESADO", sin el prefijo "Estado: "), además de
 * un locator `.text-red-900.font-bold` que no coincide con las clases reales
 * (`text-red-400 ... font-bold`).
 *
 * Ruta real verificada en
 * src/app/dashboard/proyectos/[id]/ejecucion/expediente-dom/page.tsx:
 *   /dashboard/proyectos/{id}/ejecucion/expediente-dom
 *
 * De paso, este spec expuso un bug real en esa página (ya corregido en este
 * mismo cambio): "Inicializar Expediente" escribía organizationId/creadoPor
 * hardcodeados ("org-temp"/"usuario-test") en vez de usar la sesión real
 * (sesion.organizationId / user.uid) — afectaba la integridad del registro
 * de auditoría legal Ley 21.718.
 */

test.describe('Expediente DOM Ley 21.718 — camino del dinero', () => {
  test('Crear proyecto, inicializar expediente y registrar ingreso a DOM', async ({ page }) => {
    const nombreProyecto = `Proyecto E2E Expediente ${Date.now()}`;

    // 1. Crear un proyecto propio.
    await page.goto('/dashboard/proyectos/nuevo');
    await page.fill('input[name="nombre"]', nombreProyecto);
    await page.fill('input[name="cliente"]', 'Cliente E2E SPA');
    await page.fill('input[name="region"]', 'Metropolitana');
    await page.fill('input[name="comuna"]', 'Santiago');
    await page.getByRole('button', { name: /DESPLEGAR ESTRATEGIA DE OFERTA/i }).click();
    await page.waitForURL(/\/dashboard\/proyectos\/?$/, { timeout: 15_000 });

    await page.goto('/dashboard/proyectos/portafolio');
    const filaProyecto = page.getByText(nombreProyecto, { exact: true });
    await expect(filaProyecto).toBeVisible({ timeout: 15_000 });
    await filaProyecto.click();
    await page.waitForURL(/\/dashboard\/proyectos\/([^/]+)\/resumen/, { timeout: 15_000 });
    const proyectoId = page.url().match(/\/dashboard\/proyectos\/([^/]+)\/resumen/)?.[1];
    expect(proyectoId, 'No se pudo extraer el ID del proyecto creado').toBeTruthy();

    // 2. Ir al Expediente DOM del proyecto real.
    await page.goto(`/dashboard/proyectos/${proyectoId}/ejecucion/expediente-dom`);
    await expect(page.getByText('No hay expediente aún')).toBeVisible({ timeout: 15_000 });

    // 3. Inicializar expediente.
    await page.getByRole('button', { name: /Inicializar Expediente/i }).click();
    await expect(page.getByText(/EN PREPARACION/i)).toBeVisible({ timeout: 15_000 });

    // 4. Ingresar a DOM.
    await page.fill('input[placeholder="Ej: Las Condes"]', 'Las Condes');
    await page.fill('input[type="date"]', '2026-06-01');
    await page.getByRole('button', { name: /Registrar Ingreso y Calcular Plazo/i }).click();

    // 5. Verificar estado y cálculo del plazo legal.
    await expect(page.getByText(/^INGRESADO$/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Vencimiento Legal Pronunciamiento')).toBeVisible();
  });
});
