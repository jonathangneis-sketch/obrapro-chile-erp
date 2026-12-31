import fs from 'node:fs';
import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { vigilarPagina } from '../support/consola';
import { PATRON_PANTALLA_ERROR, PATRON_INCONCLUSO } from '../support/panel';
import { USA_EMULADOR, PROYECTO_ID, DUENO, iniciarSesionEnPanel, idTokenEmulador } from '../support/emulador';

/**
 * Recorrido de TODAS las pantallas del panel y del portal contra los emuladores.
 *
 * La lista de rutas sale del propio árbol `src/app` (cada `page.tsx`), así que una
 * pantalla nueva entra sola al recorrido. Para cada una se guarda: adónde terminó
 * (redirecciones), el título visible, errores de consola, excepciones, respuestas
 * 5xx, pantallas de error, textos de relleno y una captura de pantalla completa.
 *
 * Es un informe, no una barrera: escribe `test-results/recorrido-pantallas/informe.json`
 * y las capturas, y solo falla si no pudo entrar al panel. Los hallazgos se leen en el
 * informe (el flujo de GitHub lo sube como artefacto).
 *
 * Solo corre con `E2E_EMULADOR=1` (datos inventados, nunca un proyecto real).
 */

const RAIZ = process.cwd();
const SALIDA = path.join(RAIZ, 'test-results', 'recorrido-pantallas');

/** Rutas públicas con token o de un solo uso: se prueban en otros archivos. */
const OMITIR = [/\[token\]/, /\/verificar\//, /\/verificar-registro\//, /^\/portal(\/|$)/, /^\/\(auth\)/];

/** Textos que no deberían llegar nunca a una persona. */
const PATRON_RELLENO =
  /lorem ipsum|\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date|\bFIXME\b|placeholder|datos de muestra|mock/;

function rutasDelArbol(): string[] {
  const app = path.join(RAIZ, 'src', 'app');
  const encontradas: string[] = [];
  const recorrer = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'api' || e.name.startsWith('_') || e.name === '__tests__') continue;
        recorrer(p);
      } else if (e.name === 'page.tsx') {
        const rel = path
          .relative(app, dir)
          .split(path.sep)
          .filter((s) => s && !/^\(.*\)$/.test(s))
          .join('/');
        encontradas.push(`/${rel}`);
      }
    }
  };
  recorrer(app);
  return encontradas.sort();
}

interface Ids {
  proyecto: string;
  trabajador: string;
}

function concretar(ruta: string, ids: Ids): string | null {
  if (OMITIR.some((r) => r.test(ruta))) return null;
  let r = ruta;
  if (r.startsWith('/dashboard/proyectos/[id]')) r = r.replace('[id]', ids.proyecto);
  if (r.startsWith('/dashboard/rrhh/trabajadores/[id]')) r = r.replace('[id]', ids.trabajador);
  // Detalles que necesitan un registro propio (OC, APU, reunión): se omiten si no hay uno sembrado.
  if (/\[[^\]]+\]/.test(r)) return null;
  return r;
}

interface Resultado {
  ruta: string;
  url: string;
  final: string;
  estadoHttp: number | null;
  titulo: string;
  h1: string;
  largoTexto: number;
  pantallaError: string | null;
  inconcluso: string | null;
  relleno: string[];
  excepciones: string[];
  erroresConsola: string[];
  http5xx: string[];
  ms: number;
  captura: string | null;
  /** Comienzo del texto visible del contenido (sin el menú), para leer el informe sin capturas. */
  extracto: string;
  error?: string;
}

function formatear(r: Resultado): string {
  return [
    `### ${r.url}${r.final && r.final !== r.url ? ` → ${r.final}` : ''} (${r.ms} ms, HTTP ${r.estadoHttp ?? '-'})`,
    `h1: ${r.h1 || '(sin h1)'} | título: ${r.titulo}`,
    r.error ? `ERROR: ${r.error}` : '',
    r.pantallaError ? `PANTALLA DE ERROR: ${r.pantallaError}` : '',
    r.inconcluso ? `INCONCLUSO: ${r.inconcluso}` : '',
    r.relleno.length ? `RELLENO: ${r.relleno.join(', ')}` : '',
    r.excepciones.length ? `EXCEPCIONES: ${r.excepciones.slice(0, 3).join(' || ')}` : '',
    r.http5xx.length ? `5XX: ${r.http5xx.slice(0, 3).join(' || ')}` : '',
    r.erroresConsola.length ? `CONSOLA: ${r.erroresConsola.slice(0, 3).map((m) => m.slice(0, 220)).join(' || ')}` : '',
    `texto: ${r.extracto}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** `next dev` puede caerse por memoria y volver a levantarse: se espera hasta que responda. */
async function esperarServidor(page: Page): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const ok = await page.request
      .get('/privacidad', { timeout: 10_000 })
      .then((r) => r.ok())
      .catch(() => false);
    if (ok) return;
    await page.waitForTimeout(5_000);
  }
}

const FALLA_DE_SERVIDOR = /ERR_CONNECTION_(REFUSED|RESET)|ERR_EMPTY_RESPONSE|interrupted by another navigation|chrome-error/;

async function esperarContenido(page: Page): Promise<void> {
  await page.waitForLoadState('load', { timeout: 60_000 }).catch(() => undefined);
  // Las redirecciones de cliente y la compilación del destino en `next dev` terminan aquí.
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => undefined);
  // Las pantallas leen Firestore en el cliente: se espera a que desaparezcan los esqueletos de carga.
  await page
    .waitForFunction(
      () => !document.querySelector('[aria-busy="true"], [data-esqueleto], .animate-pulse'),
      undefined,
      { timeout: 15_000 },
    )
    .catch(() => undefined);
  await page.waitForTimeout(1_200);
}

test.describe('Recorrido de todas las pantallas (emulador)', () => {
  test.skip(!USA_EMULADOR, 'Solo con E2E_EMULADOR=1 y los emuladores de Firebase arriba.');
  test.setTimeout(4 * 60 * 60 * 1000);

  test('cada pantalla carga, sin errores y con contenido coherente', async ({ page, baseURL }) => {
    fs.mkdirSync(path.join(SALIDA, 'capturas'), { recursive: true });
    await page.setViewportSize({ width: 1366, height: 900 });
    await iniciarSesionEnPanel(page);

    // Obra de ejemplo de la empresa: da datos realistas (partidas, avance, EDP) a la ficha de obra.
    let obraEjemplo: string | null = null;
    try {
      const token = await idTokenEmulador(DUENO.email, DUENO.clave);
      const cabeceras = { Origin: baseURL ?? 'http://localhost:3000', Authorization: `Bearer ${token}` };
      const resp = await page.request.post('/api/projects/ejemplo', { headers: cabeceras });
      console.log(`Obra de ejemplo: HTTP ${resp.status()}`);
      const cuerpo = (await resp.json().catch(() => ({}))) as { id?: string; proyectoId?: string };
      obraEjemplo = cuerpo.id ?? cuerpo.proyectoId ?? null;
      if (!obraEjemplo) {
        const g = await page.request.get('/api/projects/ejemplo', { headers: cabeceras });
        const estado = (await g.json().catch(() => ({}))) as { id?: string; existe?: boolean };
        obraEjemplo = estado.existe ? (estado.id ?? null) : null;
      }
    } catch {
      obraEjemplo = null;
    }

    const vigilante = vigilarPagina(page);
    const resultados: Resultado[] = [];
    const rutas = rutasDelArbol();
    const ids: Ids[] = [{ proyecto: obraEjemplo ?? PROYECTO_ID, trabajador: 'trab-e2e-1' }];
    if (obraEjemplo && obraEjemplo !== PROYECTO_ID) ids.push({ proyecto: PROYECTO_ID, trabajador: 'trab-e2e-1' });

    // RECORRIDO_RUTAS="parte-diario,=/dashboard/proyectos" limita el recorrido (parcial, o exacta con «=»).
    const filtro = (process.env.RECORRIDO_RUTAS ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    // RECORRIDO_DOBLE=1 abre cada pantalla dos veces y anota la segunda: así no cuenta la
    // primera compilación de `next dev` ni la de su destino cuando redirige.
    const doble = process.env.RECORRIDO_DOBLE === '1';
    const largoExtracto = Number(process.env.RECORRIDO_LARGO ?? 900);
    const visitas: Array<{ ruta: string; url: string }> = [];
    for (const ruta of rutas) {
      const lista = ruta.includes('/proyectos/[id]') ? ids : ids.slice(0, 1);
      for (const i of lista) {
        const url = concretar(ruta, i);
        if (!url) continue;
        const pasa = !filtro.length || filtro.some((f) => (f.startsWith('=') ? url === f.slice(1) : url.includes(f)));
        if (pasa) visitas.push({ ruta, url });
      }
    }

    for (const { ruta, url } of visitas) {
      vigilante.limpiar();
      const inicio = Date.now();
      const nombre = url.replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '_') || 'inicio';
      const r: Resultado = {
        ruta,
        url,
        final: '',
        estadoHttp: null,
        titulo: '',
        h1: '',
        largoTexto: 0,
        pantallaError: null,
        inconcluso: null,
        relleno: [],
        excepciones: [],
        erroresConsola: [],
        http5xx: [],
        ms: 0,
        captura: null,
        extracto: '',
      };
      try {
        if (doble) {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180_000 }).catch(() => esperarServidor(page));
          await esperarContenido(page);
          vigilante.limpiar();
        }
        let resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180_000 }).catch(async (e: unknown) => {
          if (!FALLA_DE_SERVIDOR.test(String(e))) throw e;
          await esperarServidor(page);
          return page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180_000 });
        });
        if (new URL(page.url()).pathname === '/login' && !url.startsWith('/login')) {
          // La sesión se perdió (p. ej. el servidor se reinició): se vuelve a entrar y se repite.
          await iniciarSesionEnPanel(page);
          resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 180_000 });
        }
        r.estadoHttp = resp?.status() ?? null;
        await esperarContenido(page);
        r.final = new URL(page.url()).pathname;
        r.titulo = await page.title();
        r.h1 = ((await page.locator('h1').first().textContent({ timeout: 2_000 }).catch(() => '')) ?? '').trim();
        const texto = await page.locator('body').innerText({ timeout: 10_000 }).catch(() => '');
        r.largoTexto = texto.length;
        r.pantallaError = texto.match(PATRON_PANTALLA_ERROR)?.[0] ?? null;
        r.inconcluso = texto.match(PATRON_INCONCLUSO)?.[0] ?? null;
        // Texto del contenido sin el menú lateral ni la barra superior.
        const contenido = await page
          .evaluate(() => {
            const copia = document.body.cloneNode(true) as HTMLElement;
            copia.querySelectorAll('nav, aside, header, script, style, [role="navigation"]').forEach((n) => n.remove());
            return copia.textContent ?? '';
          })
          .catch(() => texto);
        r.extracto = contenido.replace(/\s+/g, ' ').trim().slice(0, largoExtracto);
        r.relleno = [...new Set([...texto.matchAll(new RegExp(PATRON_RELLENO, 'g'))].map((m) => m[0]))];
        const archivo = path.join(SALIDA, 'capturas', `${nombre}.jpg`);
        await page.screenshot({ path: archivo, fullPage: true, type: 'jpeg', quality: 60 }).catch(() => undefined);
        r.captura = fs.existsSync(archivo) ? path.relative(SALIDA, archivo) : null;
      } catch (e) {
        r.error = e instanceof Error ? e.message.split('\n')[0] : String(e);
      }
      r.excepciones = [...vigilante.excepciones];
      r.erroresConsola = vigilante.errores.slice(0, 8);
      r.http5xx = [...vigilante.http5xx];
      r.ms = Date.now() - inicio;
      resultados.push(r);
      console.log(`\n${formatear(r)}`);
      fs.writeFileSync(path.join(SALIDA, 'informe.json'), JSON.stringify(resultados, null, 2));
    }

    const conProblema = resultados.filter(
      (r) => r.error || r.pantallaError || r.inconcluso || r.excepciones.length || r.http5xx.length || (r.estadoHttp ?? 200) >= 400,
    );
    const resumen = [
      `Pantallas visitadas: ${resultados.length}`,
      `Con algún problema: ${conProblema.length}`,
      ...conProblema.map(
        (r) =>
          `- ${r.url} → ${r.error ?? r.pantallaError ?? r.inconcluso ?? r.excepciones[0] ?? r.http5xx[0] ?? `HTTP ${r.estadoHttp}`}`,
      ),
    ].join('\n');
    fs.writeFileSync(path.join(SALIDA, 'resumen.txt'), resumen);
    const detalle = resultados.map(formatear).join('\n\n');
    fs.writeFileSync(path.join(SALIDA, 'detalle.txt'), detalle);
    test.info().annotations.push({ type: 'resumen', description: resumen });
    console.log(resumen);
  });
});
