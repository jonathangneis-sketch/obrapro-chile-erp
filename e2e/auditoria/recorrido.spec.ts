import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const resultados: any[] = [];

test.describe('Auditoria funcional', () => {
  test('recorrido completo por navegacion y paginas', async ({ page }) => {
    const fecha = new Date().toISOString().split('T')[0];
    const outDir = path.join(process.cwd(), 'e2e', 'auditoria');
    fs.mkdirSync(outDir, { recursive: true });

    const rutas = [
      '/dashboard',
      '/dashboard/crm',
      '/dashboard/licitaciones-estudios',
      '/dashboard/proyectos',
      '/dashboard/apu',
      '/dashboard/activos',
      '/dashboard/abastecimiento',
      '/dashboard/rrhh',
      '/dashboard/finanzas',
      '/dashboard/reportes/dashboard',
    ];

    for (const ruta of rutas) {
      const inicio = Date.now();
      const erroresConsola: string[] = [];
      page.on('console', msg => {
        if (msg.type() === 'error') erroresConsola.push(msg.text());
      });
      const erroresRed: string[] = [];
      page.on('response', resp => {
        if (resp.status() >= 400) erroresRed.push(resp.status() + ' ' + resp.url());
      });

      try {
        await page.goto(ruta, { waitUntil: 'domcontentloaded', timeout: 30000 });
        // Espera de condición: contenido visible y carga completa (sin tope fijo de 2 s).
        await page.locator('h1, h2, main').first().waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
        await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => undefined);
        const contenido = await page.content();
        const html = contenido.toLowerCase();
        const tieneDemo = /demo|mock|proximamente|lorem|no disponible/.test(html);
        const tieneMarcadorDemo = /demo|mock/.test(html);
        const cargandoLargo = Date.now() - inicio > 10000;
        resultados.push({
          ruta,
          rol: 'autenticado',
          erroresConsola: erroresConsola.slice(0, 5),
          erroresRed: erroresRed.slice(0, 5),
          tieneDemo,
          tieneMarcadorDemo,
          cargandoLargo,
          tiempoMs: Date.now() - inicio,
          timestamp: new Date().toISOString()
        });
      } catch (e: any) {
        resultados.push({
          ruta,
          rol: 'autenticado',
          error: e.message,
          timestamp: new Date().toISOString()
        });
      }
    }

    fs.writeFileSync(path.join(outDir, 'resultado.json'), JSON.stringify(resultados, null, 2));

    let md = '# Auditoria Funcional - ' + fecha + '\n\n';
    md += 'Generado: ' + new Date().toISOString() + '\n\n';
    md += '| Pantalla | Rol | Hallazgo | Gravedad |\n';
    md += '|---|---|---|---|\n';

    for (const r of resultados) {
      if (r.error) {
        md += '| ' + r.ruta + ' | ' + r.rol + ' | Error al cargar: ' + r.error.substring(0, 100) + ' | bloquea |\n';
      } else if (r.cargandoLargo) {
        md += '| ' + r.ruta + ' | ' + r.rol + ' | Carga > 10s | molesta |\n';
      } else if (r.tieneMarcadorDemo) {
        md += '| ' + r.ruta + ' | ' + r.rol + ' | Marcadores demo/mock | cosmético |\n';
      } else if (r.erroresConsola && r.erroresConsola.length > 0) {
        md += '| ' + r.ruta + ' | ' + r.rol + ' | Errores consola | molesta |\n';
      } else if (r.erroresRed && r.erroresRed.length > 0) {
        md += '| ' + r.ruta + ' | ' + r.rol + ' | Errores red 4xx/5xx | bloquea |\n';
      } else {
        md += '| ' + r.ruta + ' | ' + r.rol + ' | OK | - |\n';
      }
    }

    fs.writeFileSync(path.join(outDir, 'auditoria-funcional-' + fecha + '.md'), md);
  });
});
