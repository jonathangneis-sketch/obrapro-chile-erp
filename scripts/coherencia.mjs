import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const SOURCE_ROOTS = ["src", "functions/src"];
const EXCLUDED = /(?:^|[/\\])(?:__tests__|tests?|generated|\.next)(?:[/\\]|$)|(?:^|[/\\])tokens(?:[/\\]|$)/i;
const TSX = /\.tsx$/i;
const PAGE = /(?:^|[/\\])page\.tsx$/i;

function walk(directory) {
  try {
    return readdirSync(join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
      const path = join(directory, entry.name);
      if (EXCLUDED.test(path)) return [];
      if (entry.isDirectory()) return walk(path);
      return /\.(?:tsx?|jsx?)$/i.test(entry.name) ? [path] : [];
    });
  } catch {
    return [];
  }
}

function count(text, pattern) {
  return [...text.matchAll(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`))].length;
}

function codeFiles() {
  return [...new Set(SOURCE_ROOTS.flatMap(walk))].filter((path) => !EXCLUDED.test(path));
}

export function medir(files) {
  files = files.filter((file) => !EXCLUDED.test(file.path));
  const tsx = files.filter((file) => TSX.test(file.path));
  const pages = tsx.filter((file) => PAGE.test(file.path) && file.path.includes("src/app/dashboard"));
  const pdfOutside = files.filter((file) =>
    !file.path.includes("/pdf/") && !file.path.includes("\\pdf\\") &&
    /from\s+["']jspdf(?:\/|["'])/.test(file.text),
  );
  const withText = (pattern) => files.reduce((sum, file) => sum + count(file.text, pattern), 0);
  const withTsx = (pattern) => tsx.reduce((sum, file) => sum + count(file.text, pattern), 0);

  return {
    coloresHexEnTsx: withTsx(/#[\da-f]{3,8}\b/gi),
    coloresTailwindEstaticos: withTsx(/\b(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:\d{2,3}|white|black)(?:\/[\d.]+)?\b/g),
    clasesRounded: withTsx(/\brounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full|\[.+?\]))?\b/g),
    sombrasArbitrarias: withTsx(/\bshadow-\[/g),
    transitionAll: withTsx(/\btransition-all\b/g),
    paginasDashboardSinEncabezado: pages.filter((file) => !file.text.includes("EncabezadoPagina")).length,
    tsxSobre800Lineas: tsx.filter((file) => file.text.split(/\r?\n/).length > 800).length,
    tsxSobre400Lineas: tsx.filter((file) => file.text.split(/\r?\n/).length > 400).length,
    archivosImportanJsPdf: files.filter((file) => /from\s+["']jspdf(?:\/|["'])/.test(file.text)).length,
    archivosImportanReactPdf: files.filter((file) => /from\s+["']@react-pdf\/renderer["']/.test(file.text)).length,
    importacionesJsPdfFueraCapaPdf: pdfOutside.length,
    anyExplicitos: withText(/(?:\bas\s+any\b|:\s*any\b|<any>)/g),
    eslintDisable: withText(/eslint-disable(?:-next-line|-line)?/g),
    formatosPesosNoCanonicos: withText(/(?:Intl\.NumberFormat\([^)]*(?:CLP|currency)|toLocaleString\([^)]*(?:CLP|currency)|\bformat(?:CLP|Peso|Money|Currency)\b|\bformatear(?:CLP|Pesos)\b)/gi),
    fechasConToLocaleDateString: withText(/\.toLocaleDateString\s*\(/g),
    pantallasConMarcadoresDemo: pages.filter((file) => /\b(?:DEMO|mock|Lorem ipsum|próximamente|en construcción|no disponible)\b/i.test(file.text)).length,
    textoProveedorIaEnUi: withTsx(/\b(?:OpenAI|Gemini|Claude|Anthropic)\b/g),
    marcadoresDeProduccion: withText(/\b(?:DEMO|N\/A|Lorem(?: ipsum)?|mock|TODO:\s*prod)\b/gi),
    importacionesFirestoreEnUi: files.filter((file) => TSX.test(file.path) && /from\s+["']firebase\/firestore/.test(file.text)).length,
  };
}

export function comparar(base, actual) {
  const keys = new Set([...Object.keys(base), ...Object.keys(actual)]);
  return {
    aumentos: [...keys].filter((key) => (actual[key] ?? 0) > (base[key] ?? 0)),
    indicadoresOmitidos: Object.keys(base).filter((key) => !Object.hasOwn(actual, key)),
  };
}

function cargarArchivos() {
  return codeFiles().map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

function ejecutar() {
  const actual = medir(cargarArchivos());
  const baselinePath = join(ROOT, "coherencia.base.json");
  const args = process.argv.slice(2);
  if (args.includes("--inicializar")) {
    if (existsSync(baselinePath)) {
      console.error("coherencia.base.json ya existe. No se puede reinicializar; usa --actualizar, que solo admite reducciones.");
      process.exitCode = 1;
      return;
    }
    writeFileSync(baselinePath, `${JSON.stringify(actual, null, 2)}\n`, "utf8");
    console.log(`Baseline de coherencia inicializado: ${relative(ROOT, baselinePath)}`);
    console.log(JSON.stringify(actual, null, 2));
    return;
  }

  let base;
  try {
    base = JSON.parse(readFileSync(baselinePath, "utf8"));
  } catch {
    console.error("Falta coherencia.base.json. Inicialízalo después de revisar la medición con: npm run coherencia -- --inicializar");
    process.exitCode = 2;
    return;
  }

  if (args.includes("--actualizar")) {
    const { aumentos, indicadoresOmitidos } = comparar(base, actual);
    if (aumentos.length || indicadoresOmitidos.length) {
      const detalles = aumentos.map((key) => `${key} ${base[key] ?? 0} → ${actual[key]}`).concat(indicadoresOmitidos.map((key) => `${key} fue omitido del medidor`));
      console.error(`No se puede subir ni debilitar el baseline: ${detalles.join(", ")}`);
      process.exitCode = 1;
      return;
    }
    writeFileSync(baselinePath, `${JSON.stringify(actual, null, 2)}\n`, "utf8");
    console.log("Baseline actualizado; todos los indicadores bajaron o se mantuvieron.");
    return;
  }

  const { aumentos: subidas, indicadoresOmitidos } = comparar(base, actual);
  console.log(JSON.stringify(actual, null, 2));
  if (subidas.length || indicadoresOmitidos.length) {
    const detalles = subidas.map((key) => `${key} ${base[key] ?? 0} → ${actual[key]}`).concat(indicadoresOmitidos.map((key) => `${key} fue omitido del medidor`));
    console.error(`Regresiones de coherencia: ${detalles.join(", ")}`);
    process.exitCode = 1;
  } else {
    console.log("Coherencia sin regresiones respecto del baseline.");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) ejecutar();
