import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { USA_EMULADOR, PROYECTO_ID, DUENO, iniciarSesionEnPanel, idTokenEmulador } from '../support/emulador';

/**
 * Capturas del rediseño (escena, vidrio y cuatro tamaños) en celular, tablet y PC,
 * tema claro y oscuro, con la cuenta y los datos inventados de los emuladores.
 * No es una prueba: solo deja las imágenes en test-results/capturas-rediseno.
 * Solo corre con E2E_EMULADOR=1 y CAPTURAS_REDISENO=1.
 */

const SALIDA = path.join(process.cwd(), 'test-results', 'capturas-rediseno');

const TAMANOS = [
  { nombre: 'celular', width: 390, height: 844 },
  { nombre: 'tablet', width: 820, height: 1180 },
  { nombre: 'pc', width: 1440, height: 900 },
] as const;

const TEMAS = [
  { nombre: 'claro', valor: 'obrapro-canvas' },
  { nombre: 'oscuro', valor: 'graphite' },
] as const;

async function esperarContenido(page: Page): Promise<void> {
  await page.waitForLoadState('load', { timeout: 90_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined);
  await page
    .waitForFunction(
      () => !document.querySelector('[aria-busy="true"], [data-esqueleto], .animate-pulse'),
      undefined,
      { timeout: 20_000 },
    )
    .catch(() => undefined);
  // El título de la página ya está dibujado (la ficha de obra lo trae al final).
  await page
    .waitForFunction(() => !!document.querySelector('#contenido-principal h1'), undefined, { timeout: 60_000 })
    .catch(() => undefined);
  // Pantallas que muestran un indicador giratorio mientras leen datos.
  await page
    .waitForFunction(() => !document.querySelector('#contenido-principal .animate-spin'), undefined, { timeout: 60_000 })
    .catch(() => undefined);
  await page.waitForTimeout(1_500);
}

/** Aplica el tema elegido y oculta el indicador de desarrollo de Next antes de la foto. */
async function prepararFoto(page: Page, oscuro: boolean): Promise<void> {
  await page.evaluate((o) => {
    const html = document.documentElement;
    html.setAttribute('data-theme', o ? 'graphite' : 'obrapro-canvas');
    html.setAttribute('data-mode', o ? 'dark' : 'light');
    html.classList.toggle('dark', o);
    if (!document.getElementById('sin-indicador-dev')) {
      const st = document.createElement('style');
      st.id = 'sin-indicador-dev';
      st.textContent = 'nextjs-portal{display:none!important}';
      document.head.appendChild(st);
    }
  }, oscuro);
  await page.waitForTimeout(400);
}

test.describe('Capturas del rediseño (emulador)', () => {
  test.skip(!USA_EMULADOR || process.env.CAPTURAS_REDISENO !== '1', 'Solo con emuladores y CAPTURAS_REDISENO=1.');
  test.setTimeout(3 * 60 * 60 * 1000);

  test('pantallas principales en 3 tamaños y 2 temas', async ({ page, baseURL }) => {
    fs.mkdirSync(SALIDA, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await iniciarSesionEnPanel(page);

    let obra = PROYECTO_ID;
    try {
      const token = await idTokenEmulador(DUENO.email, DUENO.clave);
      const cabeceras = { Origin: baseURL ?? 'http://localhost:3000', Authorization: `Bearer ${token}` };
      const resp = await page.request.post('/api/projects/ejemplo', { headers: cabeceras });
      const cuerpo = (await resp.json().catch(() => ({}))) as { id?: string; proyectoId?: string };
      obra = cuerpo.id ?? cuerpo.proyectoId ?? obra;
    } catch {
      /* sin obra de ejemplo: se usa la sembrada */
    }

    const pantallas: Array<[string, string]> = [
      ['inicio', '/dashboard'],
      ['rrhh', '/dashboard/rrhh'],
      ['finanzas', '/dashboard/finanzas'],
      ['crm', '/dashboard/crm'],
      ['licitaciones', '/dashboard/licitaciones-estudios'],
      ['activos', '/dashboard/activos'],
      ['abastecimiento', '/dashboard/abastecimiento'],
      ['proyectos', '/dashboard/proyectos'],
      ['obra', `/dashboard/proyectos/${obra}`],
      ['trabajadores', '/dashboard/rrhh/trabajadores'],
      ['configuracion', '/dashboard/configuracion'],
      ['facturas', '/dashboard/finanzas/facturacion'],
      ['nuevo-trabajador', '/dashboard/rrhh/trabajadores/nuevo'],
    ];

    // Vuelta previa: next dev compila cada pantalla la primera vez que se abre.
    for (const [, ruta] of pantallas) {
      await page.goto(ruta, { waitUntil: 'domcontentloaded', timeout: 180_000 }).catch(() => undefined);
      await esperarContenido(page);
    }

    // CAPTURAS_SOLO=trabajadores,obra… limita la vuelta a esas pantallas.
    const solo = (process.env.CAPTURAS_SOLO ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    if (solo.length) pantallas.splice(0, pantallas.length, ...pantallas.filter(([n]) => solo.includes(n)));

    const resumen: string[] = [];
    for (const tema of TEMAS) {
      await page.evaluate((t) => localStorage.setItem('obrapro:theme', t), tema.valor);
      for (const tam of TAMANOS) {
        await page.setViewportSize({ width: tam.width, height: tam.height });
        for (const [nombre, ruta] of pantallas) {
          const archivo = `${nombre}-${tam.nombre}-${tema.nombre}.jpg`;
          try {
            await page.goto(ruta, { waitUntil: 'domcontentloaded', timeout: 120_000 });
            await esperarContenido(page);
            await prepararFoto(page, tema.nombre === 'oscuro');
            await page.screenshot({ path: path.join(SALIDA, archivo), type: 'jpeg', quality: 78 });
            if (tam.nombre !== 'tablet') {
              // El panel se desplaza dentro de #contenido-principal: una segunda foto
              // más abajo muestra las tarjetas de vidrio sobre la parte oscura del velo.
              await page.evaluate(() => {
                const c = document.getElementById('contenido-principal');
                if (c) c.scrollTop = Math.round(window.innerHeight * 0.85);
              });
              await page.waitForTimeout(600);
              await page.screenshot({ path: path.join(SALIDA, archivo.replace('.jpg', '-abajo.jpg')), type: 'jpeg', quality: 74 });
            }
            const desborde = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth + 1,
            );
            resumen.push(`${archivo} ok${desborde ? ' DESBORDE-LATERAL' : ''}`);
          } catch (e) {
            resumen.push(`${archivo} ERROR ${(e as Error).message.slice(0, 160)}`);
          }
        }
      }
    }
    fs.writeFileSync(path.join(SALIDA, 'resumen.txt'), resumen.join('\n') + '\n');
    console.log(resumen.join('\n'));
  });
});
