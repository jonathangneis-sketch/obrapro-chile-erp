/**
 * Mide cuánto JavaScript descarga cada pantalla en su primera carga.
 *
 * Corre después de `npm run build` (en CI, paso «Medir carga»). Lee los
 * manifiestos que deja Next en `.next/` y suma, por ruta, el tamaño
 * comprimido (gzip, como lo sirve Vercel o mejor) de los archivos JS que el
 * navegador baja al abrir esa ruta.
 *
 * No bloquea nada: es una medición para comparar antes y después de un
 * cambio. Escribe una tabla en el resumen del job de GitHub
 * (`GITHUB_STEP_SUMMARY`) y, con `--json <archivo>`, el detalle completo.
 *
 * Fuentes, en orden (Next cambió el formato entre versiones):
 *   1. `page_client-reference-manifest.js` de cada ruta (`entryJSFiles`) más
 *      los archivos comunes (`rootMainFiles` de `build-manifest.json`).
 *   2. `app-build-manifest.json` (versiones anteriores).
 *   3. Los `<script src>` del HTML pre-generado de la ruta.
 *
 * Uso: node scripts/medir-carga.mjs [--dir .next] [--json salida.json]
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";

const args = process.argv.slice(2);
const valor = (bandera, porDefecto) => {
  const i = args.indexOf(bandera);
  return i >= 0 && args[i + 1] ? args[i + 1] : porDefecto;
};
const DIR = path.resolve(valor("--dir", ".next"));
const SALIDA_JSON = valor("--json", "");

/** Pantallas que más se usan en obra: siempre aparecen en la tabla. */
const CLAVE = [
  "/portal/asistencia",
  "/dashboard",
  "/dashboard/proyectos",
  "/dashboard/proyectos/[id]",
  "/dashboard/proyectos/[id]/resumen",
  "/dashboard/proyectos/[id]/ejecucion/parte-diario",
  "/dashboard/proyectos/[id]/calidad",
  "/dashboard/finanzas",
  "/dashboard/rrhh",
  "/login",
  "/",
];

const cacheTamanos = new Map();
function tamanoGzip(relativo) {
  if (cacheTamanos.has(relativo)) return cacheTamanos.get(relativo);
  const limpio = relativo.replace(/^\/?_next\//, "").replace(/^\//, "");
  const ruta = path.join(DIR, limpio);
  let t = 0;
  try {
    t = zlib.gzipSync(fs.readFileSync(ruta), { level: 9 }).length;
  } catch {
    t = 0; // archivo que no existe en disco (p. ej. polyfill externo)
  }
  cacheTamanos.set(relativo, t);
  return t;
}

function leerJson(nombre) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DIR, nombre), "utf8"));
  } catch {
    return null;
  }
}

function recorrer(dir, filtro, acc = []) {
  let entradas = [];
  try {
    entradas = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entradas) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) recorrer(p, filtro, acc);
    else if (filtro(e.name)) acc.push(p);
  }
  return acc;
}

/** "/dashboard/(grupo)/x/page" → "/dashboard/x" */
function normalizarRuta(clave) {
  let r = clave.replace(/\/page$/, "").replace(/\/\([^)]+\)/g, "");
  if (r === "") r = "/";
  return r;
}

const comunes = new Set();
const buildManifest = leerJson("build-manifest.json");
for (const f of buildManifest?.rootMainFiles ?? []) comunes.add(f);
for (const f of buildManifest?.polyfillFiles ?? []) comunes.add(f);

/** ruta → Set de archivos JS */
const porRuta = new Map();
const agregar = (ruta, archivos) => {
  if (!porRuta.has(ruta)) porRuta.set(ruta, new Set());
  const s = porRuta.get(ruta);
  for (const a of archivos) if (typeof a === "string" && a.endsWith(".js")) s.add(a);
};

// 1. Manifiestos de referencia de cliente
const manifiestos = recorrer(path.join(DIR, "server", "app"), (n) => n === "page_client-reference-manifest.js");
for (const archivo of manifiestos) {
  const contexto = { globalThis: {} };
  contexto.globalThis = contexto;
  try {
    vm.runInNewContext(fs.readFileSync(archivo, "utf8"), contexto, { timeout: 2000 });
  } catch {
    continue;
  }
  const rsc = contexto.__RSC_MANIFEST ?? {};
  for (const [clave, m] of Object.entries(rsc)) {
    if (!clave.endsWith("/page")) continue;
    const archivos = Object.values(m?.entryJSFiles ?? {}).flat();
    agregar(normalizarRuta(clave), [...comunes, ...archivos]);
  }
}

// 2. Formato anterior
if (porRuta.size === 0) {
  const abm = leerJson("app-build-manifest.json");
  for (const [clave, archivos] of Object.entries(abm?.pages ?? {})) {
    if (clave.endsWith("/page")) agregar(normalizarRuta(clave), archivos);
  }
}

// 3. HTML pre-generado
if (porRuta.size === 0) {
  const htmls = recorrer(path.join(DIR, "server", "app"), (n) => n.endsWith(".html"));
  for (const h of htmls) {
    const rel = path.relative(path.join(DIR, "server", "app"), h).replace(/\\/g, "/");
    const ruta = "/" + rel.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
    const html = fs.readFileSync(h, "utf8");
    const srcs = [...html.matchAll(/\/_next\/(static\/[^"']+\.js)/g)].map((m) => m[1]);
    agregar(ruta === "/" ? "/" : ruta.replace(/\/$/, ""), srcs);
  }
}

const filas = [...porRuta.entries()]
  .map(([ruta, archivos]) => {
    let total = 0;
    for (const a of archivos) total += tamanoGzip(a);
    return { ruta, archivos: archivos.size, kbGzip: Math.round(total / 102.4) / 10 };
  })
  .sort((a, b) => b.kbGzip - a.kbGzip);

let comunKb = 0;
for (const f of comunes) comunKb += tamanoGzip(f);
comunKb = Math.round(comunKb / 102.4) / 10;

const kb = (n) => `${n.toLocaleString("es-CL")} kB`;
const lineas = [];
lineas.push("## Carga inicial de JavaScript por pantalla (gzip)");
lineas.push("");
if (filas.length === 0) {
  lineas.push(`No se encontraron manifiestos en \`${DIR}\`. ¿Corrió \`npm run build\`?`);
} else {
  const total = filas.reduce((s, f) => s + f.kbGzip, 0);
  const promedio = Math.round((total / filas.length) * 10) / 10;
  const mediana = [...filas].sort((a, b) => a.kbGzip - b.kbGzip)[Math.floor(filas.length / 2)].kbGzip;
  lineas.push(`Pantallas medidas: **${filas.length}** · común a todas: **${kb(comunKb)}** · mediana: **${kb(mediana)}** · promedio: **${kb(promedio)}**`);
  lineas.push("");
  lineas.push("### Pantallas más usadas en obra");
  lineas.push("");
  lineas.push("| Pantalla | JS inicial | Archivos |");
  lineas.push("| --- | ---: | ---: |");
  for (const r of CLAVE) {
    const f = filas.find((x) => x.ruta === r);
    if (f) lineas.push(`| \`${f.ruta}\` | ${kb(f.kbGzip)} | ${f.archivos} |`);
  }
  lineas.push("");
  lineas.push("### Las 25 más pesadas");
  lineas.push("");
  lineas.push("| Pantalla | JS inicial | Archivos |");
  lineas.push("| --- | ---: | ---: |");
  for (const f of filas.slice(0, 25)) lineas.push(`| \`${f.ruta}\` | ${kb(f.kbGzip)} | ${f.archivos} |`);
}
const texto = lineas.join("\n") + "\n";

console.log(texto);
if (process.env.GITHUB_STEP_SUMMARY) {
  try {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto);
  } catch {
    /* sin resumen: queda en el log */
  }
}
if (SALIDA_JSON) {
  fs.writeFileSync(SALIDA_JSON, JSON.stringify({ comunKb, filas }, null, 2));
}
// Medición, nunca bloqueo.
process.exit(0);
