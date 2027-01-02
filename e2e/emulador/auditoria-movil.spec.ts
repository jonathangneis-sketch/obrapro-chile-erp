import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { USA_EMULADOR, PROYECTO_ID, DUENO, iniciarSesionEnPanel, idTokenEmulador } from '../support/emulador';
import { descubrirRutas } from '../responsive/rutas';
import { revisarPagina } from '../responsive/revisar';

/**
 * Auditoría temporal del panel en celular Android (360 y 390 px): abre cada
 * pantalla del panel con la cuenta inventada del emulador, mide lo que se sale,
 * las tablas, los tamaños de letra y el largo, y saca una foto a 360 px.
 * No es una prueba: deja todo en test-results/auditoria-movil.
 */

const SALIDA = path.join(process.cwd(), 'test-results', 'auditoria-movil');
const ANCHOS = [360, 390] as const;

async function esperarContenido(page: Page): Promise<void> {
  await page.waitForLoadState('load', { timeout: 60_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined);
  await page
    .waitForFunction(() => !!document.querySelector('#contenido-principal h1, #contenido-principal h2'), undefined, { timeout: 30_000 })
    .catch(() => undefined);
  await page
    .waitForFunction(
      () => !document.querySelector('#contenido-principal .animate-spin, #contenido-principal .animate-pulse, [aria-busy="true"]'),
      undefined,
      { timeout: 20_000 },
    )
    .catch(() => undefined);
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}' }).catch(() => undefined);
  await page.waitForTimeout(700);
}

/** Medidas propias (autocontenida: corre dentro de la página). */
function medirExtra() {
  const vw = document.documentElement.clientWidth;
  const cont = document.getElementById('contenido-principal') ?? document.body;
  const visible = (el: Element) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const sel = (el: Element) => {
    const c = (typeof el.className === 'string' ? el.className : '').split(/\s+/).filter((x) => x && !x.includes('[')).slice(0, 3).join('.');
    const t = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${c ? '.' + c : ''} «${t}»`;
  };
  const todos = Array.from(cont.querySelectorAll('*'));
  const tablas = todos.filter((el) => el.tagName === 'TABLE' && visible(el)).length;
  const scrollLateral: string[] = [];
  for (const el of todos) {
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 8 && visible(el)) {
      if (scrollLateral.length < 8) scrollLateral.push(`${sel(el)} (${el.scrollWidth}px en ${el.clientWidth}px)`);
    }
  }
  const tamanos = new Map<string, number>();
  for (const el of todos) {
    if (!visible(el)) continue;
    const tieneTexto = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 1);
    if (!tieneTexto) continue;
    const fs = getComputedStyle(el).fontSize;
    tamanos.set(fs, (tamanos.get(fs) ?? 0) + 1);
  }
  // Lo que queda cortado en el borde: #contenido-principal esconde el desborde
  // lateral, así que la página no se arrastra pero el elemento se ve mocho.
  const cortados: string[] = [];
  let totalCortados = 0;
  for (const el of todos) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right <= vw + 1 && r.left >= -1) continue;
    let protegido = false;
    for (let p = el.parentElement; p && p !== cont; p = p.parentElement) {
      if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) { protegido = true; break; }
    }
    if (protegido) continue;
    const hijoCortado = Array.from(el.children).some((h) => {
      const rh = h.getBoundingClientRect();
      return visible(h) && (rh.right > vw + 1 || rh.left < -1);
    });
    if (hijoCortado) continue;
    totalCortados++;
    if (cortados.length < 10) cortados.push(`${sel(el)} [${Math.round(r.left)}→${Math.round(r.right)}]`);
  }
  const interactivos = todos.filter((el) => /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && visible(el)).length;
  const h1 = cont.querySelector('h1');
  const h1r = h1?.getBoundingClientRect();
  return {
    vw,
    desbordeContenido: Math.max(0, cont.scrollWidth - cont.clientWidth),
    totalCortados,
    cortadosBorde: cortados,
    tablas,
    scrollLateral,
    tamanosLetra: Array.from(tamanos.entries()).sort((a, b) => parseFloat(b[0]) - parseFloat(a[0])).map(([k, v]) => `${k}×${v}`),
    interactivos,
    pantallasDeAlto: Math.round((cont.scrollHeight / window.innerHeight) * 10) / 10,
    encabezado: cont.querySelector('header[data-sobre-escena]') ? 'plantilla' : h1 ? 'propio' : 'sin-titulo',
    titulo: (h1?.textContent ?? '').trim().slice(0, 60),
    tituloTamano: h1 ? getComputedStyle(h1).fontSize : '',
    margenIzq: h1r ? Math.round(h1r.left) : -1,
  };
}

test.describe('Auditoría móvil (emulador)', () => {
  test.skip(!USA_EMULADOR || process.env.AUDITORIA_MOVIL !== '1', 'Solo con emuladores y AUDITORIA_MOVIL=1.');
  test.setTimeout(4 * 60 * 60 * 1000);

  test('todas las pantallas del panel a 360 y 390 px', async ({ browser, baseURL }) => {
    fs.mkdirSync(SALIDA, { recursive: true });
    const contexto = await browser.newContext({
      viewport: { width: 360, height: 800 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
      baseURL,
    });
    const page = await contexto.newPage();
    await iniciarSesionEnPanel(page);

    let obra = PROYECTO_ID;
    try {
      const token = await idTokenEmulador(DUENO.email, DUENO.clave);
      const resp = await page.request.post('/api/projects/ejemplo', {
        headers: { Origin: baseURL ?? 'http://localhost:3000', Authorization: `Bearer ${token}` },
      });
      const cuerpo = (await resp.json().catch(() => ({}))) as { id?: string; proyectoId?: string };
      obra = cuerpo.id ?? cuerpo.proyectoId ?? obra;
    } catch {
      /* se usa la obra sembrada */
    }
    process.env.RESP_PARAMS = JSON.stringify({ id: obra });
    let rutas = descubrirRutas().filter((r) => r.sesion === 'staff' && !r.omitida);
    rutas = rutas.map((r) =>
      r.plantilla === '/dashboard/rrhh/trabajadores/[id]' ? { ...r, url: '/dashboard/rrhh/trabajadores/trab-e2e-1' } : r,
    );
    rutas = rutas.filter((r) => !/\/apus\/\[id\]|ordenes-compra\/\[id\]|\[reunionId\]/.test(r.plantilla));
    const solo = (process.env.AUDITORIA_SOLO ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    if (solo.length) rutas = rutas.filter((r) => solo.includes(r.plantilla));

    const resultados: unknown[] = [];
    for (const ruta of rutas) {
      const nombre = ruta.plantilla.replace(/^\/dashboard\/?/, '').replace(/\[id\]/g, 'ID').replace(/\//g, '__') || 'inicio';
      for (const ancho of ANCHOS) {
        await page.setViewportSize({ width: ancho, height: 800 });
        try {
          try {
            await page.goto(ruta.url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
          } catch {
            // El servidor de desarrollo a veces se reinicia: se espera y se reintenta una vez.
            await page.waitForTimeout(30_000);
            await page.goto(ruta.url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
          }
          await esperarContenido(page);
          const base = await page.evaluate(revisarPagina, { movil: true, minimoTexto: 9.5 });
          const extra = await page.evaluate(medirExtra);
          resultados.push({ ruta: ruta.plantilla, url: page.url().replace(/^https?:\/\/[^/]+/, ''), ancho, ...base, ...extra });
          if (ancho === 360) {
            await page.screenshot({ path: path.join(SALIDA, `${nombre}.jpg`), type: 'jpeg', quality: 70 });
            await page.evaluate(() => {
              const c = document.getElementById('contenido-principal');
              if (c) c.scrollTop = Math.round(window.innerHeight * 0.85);
            });
            await page.waitForTimeout(300);
            await page.screenshot({ path: path.join(SALIDA, `${nombre}--abajo.jpg`), type: 'jpeg', quality: 66 });
            if (process.env.AUDITORIA_OSCURO === '1') {
              // Misma pantalla en modo oscuro (tema graphite), arriba y más abajo.
              await page.evaluate(() => localStorage.setItem('obrapro:theme', 'graphite'));
              await page.goto(ruta.url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
              await esperarContenido(page);
              await page.evaluate(() => {
                const html = document.documentElement;
                html.setAttribute('data-theme', 'graphite');
                html.setAttribute('data-mode', 'dark');
                html.classList.add('dark');
              });
              await page.waitForTimeout(400);
              await page.screenshot({ path: path.join(SALIDA, `${nombre}--oscuro.jpg`), type: 'jpeg', quality: 70 });
              await page.evaluate(() => {
                const c = document.getElementById('contenido-principal');
                if (c) c.scrollTop = Math.round(window.innerHeight * 0.85);
              });
              await page.waitForTimeout(300);
              await page.screenshot({ path: path.join(SALIDA, `${nombre}--oscuro-abajo.jpg`), type: 'jpeg', quality: 66 });
              await page.evaluate(() => localStorage.setItem('obrapro:theme', 'obrapro-canvas'));
              await page.evaluate(() => {
                const html = document.documentElement;
                html.setAttribute('data-theme', 'obrapro-canvas');
                html.setAttribute('data-mode', 'light');
                html.classList.remove('dark');
              });
            }
          }
        } catch (e) {
          resultados.push({ ruta: ruta.plantilla, ancho, error: (e as Error).message.slice(0, 200) });
        }
      }
    }
    fs.writeFileSync(path.join(SALIDA, 'resultados.json'), JSON.stringify(resultados, null, 1));
    await contexto.close();
  });
});
