import { test, expect } from '@playwright/test';

/**
 * Camino del dinero (parte 2): Parte Diario en terreno.
 *
 * El spec original apuntaba a una ruta inexistente
 * (/dashboard/proyectos/test-project/herramientas/parte-diario) y a una UI
 * ("Dotación" + botón "Guardar Parte Diario" + select "Maestro") que no
 * coincide con el componente actual. Verificado contra
 * src/app/dashboard/proyectos/[id]/ejecucion/parte-diario/page.tsx:
 *  - Ruta real: /dashboard/proyectos/{id}/ejecucion/parte-diario
 *  - Tabs reales: Asistencia, Avance, Clima
 *  - Botón real: "Guardar" (no "Guardar Parte Diario")
 *
 * La tab de Asistencia depende de trabajadores RRHH ya asignados al
 * proyecto (RRHHDocumentosRepository.listTrabajadoresPorProyecto) — un
 * proyecto recién creado por este test no tiene ninguno, así que probar
 * "agregar dotación" requeriría además sembrar un trabajador vía el módulo
 * RRHH (fuera de alcance de este spec). Se prueba en cambio el tab Clima,
 * que no depende de datos sembrados, ejercitando el guardado real del
 * parte diario end-to-end.
 *
 * Como no existe un proyecto fijo de prueba, este spec crea el suyo propio
 * usando el mismo flujo real de /dashboard/proyectos/nuevo.
 */

test.describe('Parte Diario — camino del dinero', () => {
  test('Crear proyecto, abrir Parte Diario, registrar clima y guardar', async ({ page }) => {
    const nombreProyecto = `Proyecto E2E Parte Diario ${Date.now()}`;

    // 1. Crear un proyecto propio (no depende de datos preexistentes).
    await page.goto('/dashboard/proyectos/nuevo');
    await page.fill('input[name="nombre"]', nombreProyecto);
    await page.fill('input[name="cliente"]', 'Cliente E2E SPA');
    await page.fill('input[name="region"]', 'Metropolitana');
    await page.fill('input[name="comuna"]', 'Santiago');
    await page.getByRole('button', { name: /DESPLEGAR ESTRATEGIA DE OFERTA/i }).click();
    await page.waitForURL(/\/dashboard\/proyectos\/?$/, { timeout: 15_000 });

    // 2. Ubicar el proyecto recién creado en el portafolio para obtener su ID real.
    await page.goto('/dashboard/proyectos/portafolio');
    const filaProyecto = page.getByText(nombreProyecto, { exact: true });
    await expect(filaProyecto).toBeVisible({ timeout: 15_000 });
    await filaProyecto.click();
    await page.waitForURL(/\/dashboard\/proyectos\/([^/]+)\/resumen/, { timeout: 15_000 });
    const match = page.url().match(/\/dashboard\/proyectos\/([^/]+)\/resumen/);
    const proyectoId = match?.[1];
    expect(proyectoId, 'No se pudo extraer el ID del proyecto creado').toBeTruthy();

    // 3. Ir a Parte Diario del proyecto real.
    await page.goto(`/dashboard/proyectos/${proyectoId}/ejecucion/parte-diario`);
    await expect(page.getByText(nombreProyecto)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('tab', { name: /Clima/i })).toBeVisible();

    // 4. Registrar condición climática (tab que no depende de datos RRHH sembrados).
    await page.getByRole('tab', { name: /Clima/i }).click();
    await page.getByRole('button', { name: /Despejado/i }).click();

    // 5. Guardar el parte diario.
    await page.getByRole('button', { name: /^Guardar$/ }).click();
    await expect(page.getByText(/Guardado/i)).toBeVisible({ timeout: 15_000 });
  });
});
