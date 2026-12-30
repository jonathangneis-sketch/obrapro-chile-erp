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
 *   1. Los `<script src>` del HTML pre-generado de la ruta (lo que baja el
 *      navegador, exacto).
 *   2. `page_client-reference-manifest.js` de cada ruta: `entryJSFiles`, o
 *      si viene vacío, los chunks de sus módulos de cliente (aproximado).
 *   3. `app-build-manifest.json` (versiones anteriores).
 * A todas se suman los archivos comunes (`rootMainFiles`).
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
// `polyfillFiles` se sirven con `nomodule`: los navegadores modernos no los
// bajan, así que no se cuentan.
const polyfills = new Set((buildManifest?.polyfillFiles ?? []).map((f) => f.replace(/^\/?_next\//, "")));

/** ruta → Set de archivos JS, y de dónde salió la medición */
const porRuta = new Map();
const fuente = new Map();
const agregar = (ruta, archivos, origen) => {
  if (!porRuta.has(ruta)) porRuta.set(ruta, new Set());
  const s = porRuta.get(ruta);
  for (const a of archivos) {
    if (typeof a !== "string") continue;
    const limpio = a.replace(/^\/?_next\//, "").replace(/^\//, "");
    if (limpio.endsWith(".js") && !polyfills.has(limpio) && !/\/polyfills-[^/]*\.js$/.test(limpio)) s.add(limpio);
  }
  if (!fuente.has(ruta)) fuente.set(ruta, origen);
};

// 1. HTML pre-generado: es exactamente lo que el navegador baja al abrir la
//    pantalla. Existe para las pantallas estáticas (la mayoría del panel).
const RAIZ_APP = path.join(DIR, "server", "app");
const htmls = recorrer(RAIZ_APP, (n) => n.endsWith(".html"));
for (const h of htmls) {
  const rel = path.relative(RAIZ_APP, h).replace(/\\/g, "/");
  let ruta = "/" + rel.replace(/\.html$/, "");
  if (ruta === "/index") ruta = "/";
  ruta = ruta.replace(/\/index$/, "");
  const html = fs.readFileSync(h, "utf8");
  const srcs = [...html.matchAll(/\/_next\/(static\/[^"'\s]+?\.js)/g)].map((m) => m[1]);
  if (srcs.length) agregar(normalizarRuta(ruta), [...comunes, ...srcs], "html");
}

// 2. Manifiestos de referencia de cliente (pantallas dinámicas como
//    /dashboard/proyectos/[id]/...). Next 16 deja vacío `entryJSFiles` con
//    webpack; entonces se suman los chunks de los módulos de cliente.
const manifiestos = recorrer(RAIZ_APP, (n) => n === "page_client-reference-manifest.js");
for (const archivo of manifiestos) {
  const contexto = {};
  contexto.globalThis = contexto;
  try {
    vm.runInNewContext(fs.readFileSync(archivo, "utf8"), contexto, { timeout: 2000 });
  } catch {
    continue;
  }
  const rsc = contexto.__RSC_MANIFEST ?? {};
  for (const [clave, m] of Object.entries(rsc)) {
    if (!clave.endsWith("/page")) continue;
    const ruta = normalizarRuta(clave);
    if (fuente.get(ruta) === "html") continue;
    let archivos = Object.values(m?.entryJSFiles ?? {}).flat();
    let origen = "manifiesto";
    if (archivos.length === 0) {
      archivos = Object.values(m?.clientModules ?? {}).flatMap((mod) =>
        (mod?.chunks ?? []).filter((c) => typeof c === "string" && c.endsWith(".js")),
      );
      origen = "módulos";
    }
    agregar(ruta, [...comunes, ...archivos], origen);
  }
}

// 3. Formato anterior
if (porRuta.size === 0) {
  const abm = leerJson("app-build-manifest.json");
  for (const [clave, archivos] of Object.entries(abm?.pages ?? {})) {
    if (clave.endsWith("/page")) agregar(normalizarRuta(clave), archivos, "app-build-manifest");
  }
}

const filas = [...porRuta.entries()]
  .map(([ruta, archivos]) => {
    let total = 0;
    for (const a of archivos) total += tamanoGzip(a);
    return { ruta, archivos: archivos.size, kbGzip: Math.round(total / 102.4) / 10, fuente: fuente.get(ruta) };
  })
  .sort((a, b) => b.kbGzip - a.kbGzip);

let comunKb = 0;
for (const f of comunes) if (!/polyfills-/.test(f)) comunKb += tamanoGzip(f);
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
  const porFuente = {};
  for (const f of filas) porFuente[f.fuente] = (porFuente[f.fuente] ?? 0) + 1;
  lineas.push("");
  lineas.push(`Fuente: ${Object.entries(porFuente).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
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
// ── Qué hay dentro de los archivos más pesados de las pantallas de obra ──
// Webpack minifica los nombres, pero los SDK dejan marcas de texto propias.
const FIRMAS = [
  ["Firestore", /@firebase\/firestore/],
  ["Firebase Auth", /@firebase\/auth/],
  ["App Check", /@firebase\/app-check/],
  ["Firebase Storage", /@firebase\/storage/],
  ["Sentry", /__SENTRY__|sentry\.javascript/],
  ["Sentry Replay", /rrweb|replay_event/],
  ["framer-motion", /data-framer-appear-id|framerAppearId/],
  ["React DOM", /react-dom\.production|Minified React error/],
  ["Next", /__NEXT_DATA__|next-router|__next_f/],
  ["localforage", /localforage/i],
  ["lucide", /lucide lucide-/],
  ["sonner", /data-sonner-toaster/],
  ["zod", /ZodError/],
  ["Base UI", /base-ui/],
  ["recharts", /recharts-/],
  ["compresor de imágenes", /browser-image-compression|maxSizeMB/],
  ["date-fns", /date-fns|formatDistance/],
  ["PDF", /react-pdf|jspdf|pdfmake/i],
  ["Excel", /exceljs|SheetJS/i],
  ["Gantt", /dhtmlx/i],
  ["Handsontable", /handsontable/i],
  ["Leaflet", /leaflet/i],
];
const usos = new Map();
for (const r of CLAVE) for (const a of porRuta.get(r) ?? []) usos.set(a, (usos.get(a) ?? 0) + 1);
const pesados = [...usos.keys()]
  .map((a) => ({ a, kb: Math.round(tamanoGzip(a) / 102.4) / 10, n: usos.get(a) }))
  .sort((x, y) => y.kb - x.kb)
  .slice(0, 20);
if (pesados.length) {
  lineas.push("");
  lineas.push("### Archivos más pesados de esas pantallas");
  lineas.push("");
  lineas.push("| Archivo | gzip | Pantallas clave que lo cargan | Contiene (marcas) |");
  lineas.push("| --- | ---: | ---: | --- |");
  for (const { a, kb: k, n } of pesados) {
    let texto = "";
    try {
      texto = fs.readFileSync(path.join(DIR, a), "utf8");
    } catch {
      /* sin archivo */
    }
    const marcas = FIRMAS.filter(([, re]) => re.test(texto)).map(([nombre]) => nombre);
    lineas.push(`| \`${a.replace(/^static\/chunks\//, "")}\` | ${kb(k)} | ${n} de ${CLAVE.length} | ${marcas.join(", ") || "—"} |`);
  }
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
