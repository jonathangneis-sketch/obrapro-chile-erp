import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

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

function contarFormatosPesosNoCanonicos(files) {
  const nombresFormato = new Set(["formatCLP", "formatMoney", "formatCurrency", "formatPeso", "formatearPesos", "fmtCLP"]);
  let total = 0;
  for (const file of files) {
    const normalizedPath = file.path.replaceAll("\\", "/");
    if (normalizedPath.includes("/lib/formato/") || normalizedPath.endsWith("/lib/utils/formatoMoneda.ts")) continue;
    const kind = file.path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const source = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, kind);
    function visit(node) {
      if (ts.isNewExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
          node.expression.expression.getText(source) === "Intl" && node.expression.name.text === "NumberFormat") {
        const options = node.arguments?.[1];
        if (options && ts.isObjectLiteralExpression(options) && options.properties.some((property) =>
          ts.isPropertyAssignment(property) && property.name.getText(source).replaceAll('"', "").replaceAll("'", "") === "currency" &&
          ts.isStringLiteral(property.initializer) && property.initializer.text === "CLP")) total += 1;
      }
      const named = (ts.isFunctionDeclaration(node) && node.name && nombresFormato.has(node.name.text)) ||
        (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && nombresFormato.has(node.name.text));
      if (named) {
        const implementation = node.getText(source);
        if (/\.toLocaleString\s*\(/.test(implementation) && !/\bformatCLP(?:Canonical)?\s*\(/.test(implementation)) {
          total += 1;
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return total;
}

export function medir(files) {
  files = files.filter((file) => !EXCLUDED.test(file.path));
  const tsx = files.filter((file) => TSX.test(file.path));
  const pages = tsx.filter((file) => PAGE.test(file.path) && file.path.replaceAll("\\", "/").includes("src/app/dashboard"));
  const pdfOutside = files.filter((file) =>
    !file.path.includes("/pdf/") && !file.path.includes("\\pdf\\") &&
    /from\s+["']jspdf(?:\/|["'])/.test(file.text),
  );
  const fechasFueraDelSistema = files.filter((file) =>
    !file.path.replaceAll("\\", "/").includes("/lib/formato/") &&
    !file.path.replaceAll("\\", "/").endsWith("/lib/utils/fechaChile.ts"),
  );
  const withText = (pattern) => files.reduce((sum, file) => sum + count(file.text, pattern), 0);
  const withTsx = (pattern) => tsx.reduce((sum, file) => sum + count(file.text, pattern), 0);
  // Los componentes canónicos (b2b/ y ui/) son los únicos que pueden dibujar
  // overlays y botones a mano: el resto los usa.
  const tsxFueraDelKit = tsx.filter((file) => !/components[\\/](?:b2b|ui)[\\/]/.test(file.path.replaceAll("\\", "/")));

  return {
    coloresHexEnTsx: withTsx(/#[\da-f]{3,8}\b/gi),
    coloresTailwindEstaticos: withTsx(/\b(?:bg|text|border|ring|fill|stroke|from|via|to)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:\d{2,3}|white|black)(?:\/[\d.]+)?\b/g),
    clasesRounded: withTsx(/\brounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full|\[.+?\]))?\b/g),
    sombrasArbitrarias: withTsx(/\bshadow-\[/g),
    transitionAll: withTsx(/\btransition-all\b/g),
    // Bloque 3: no cuenta redirecciones puras (<25 líneas con redirect) ni páginas con B2BHeader (que delega en EncabezadoPagina)
    paginasDashboardSinEncabezado: pages.filter((file) => {
      if (file.text.includes("EncabezadoPagina") || file.text.includes("B2BHeader")) return false;
      const isRedirect = /(?:redirect|permanentRedirect)\s*\(/.test(file.text) && file.text.split(/\r?\n/).length < 25;
      return !isRedirect;
    }).length,
    tsxSobre800Lineas: tsx.filter((file) => file.text.split(/\r?\n/).length > 800).length,
    tsxSobre400Lineas: tsx.filter((file) => file.text.split(/\r?\n/).length > 400).length,
    archivosImportanJsPdf: files.filter((file) => /from\s+["']jspdf(?:\/|["'])/.test(file.text)).length,
    archivosImportanReactPdf: files.filter((file) => /from\s+["']@react-pdf\/renderer["']/.test(file.text)).length,
    importacionesJsPdfFueraCapaPdf: pdfOutside.length,
    anyExplicitos: withText(/(?:\bas\s+any\b|:\s*any\b|<any>)/g),
    eslintDisable: withText(/eslint-disable(?:-next-line|-line)?/g),
    formatosPesosNoCanonicos: contarFormatosPesosNoCanonicos(files),
    fechasConToLocaleDateString: fechasFueraDelSistema.reduce((sum, file) => sum + count(file.text, /\.toLocaleDateString\s*\(/g), 0),
    pantallasConMarcadoresDemo: pages.filter((file) => /\b(?:DEMO|mock|Lorem ipsum|próximamente|en construcción|no disponible)\b/i.test(file.text)).length,
    textoProveedorIaEnUi: tsx
      .filter((file) => !/legal[\\/]privacidad[\\/]page\.tsx$/.test(file.path))
      .reduce((sum, file) => sum + count(file.text, /\b(?:OpenAI|Gemini|Claude|Anthropic)\b/g), 0),
    marcadoresDeProduccion: withText(/\b(?:DEMO|N\/A|Lorem(?: ipsum)?|mock|TODO:\s*prod)\b/gi),
    importacionesFirestoreEnUi: files.filter((file) => TSX.test(file.path) && /from\s+["']firebase\/firestore/.test(file.text)).length,
    // Consistencia visual (oct-2026): modales, botones y tarjetas salen de
    // B2BModal, B2BButton y B2BPanel con su relleno canónico.
    modalesHechosAMano: tsxFueraDelKit.filter((file) => /\bfixed inset-0\b/.test(file.text)).length,
    botonesCrudos: tsxFueraDelKit.reduce((sum, file) => sum + count(file.text, /<button\b/g), 0),
    panelesConRellenoSuelto: withTsx(/<B2BPanel\b[^>]*?className=(?:"|\{`|\{cn\(\s*")[^"`]*?\b(?:p|px|py)-\d/g),
    // Adaptación a pantallas (nov-2026): letra bajo el mínimo del proyecto (9.5 px)
    // y cuadrículas de 3+ columnas sin colapsar en el celular. Solo pueden bajar.
    textoBajo95px: withTsx(/\btext-\[(?:[0-8](?:\.\d+)?|9)px\]/g) +
      tsx
        .filter((file) => !/[\\/]pdf[\\/]/.test(file.path)) // los PDF usan puntos de impresión, no píxeles de pantalla
        .reduce((sum, file) => sum + count(file.text, /fontSize:\s*"?(?:[0-8](?:\.\d+)?|9(?![.\d]))(?:px)?"?\s*[,}]/g), 0),
    cuadriculasSinColapsoMovil: withTsx(/className="(?![^"]*\bgrid-cols-[12]\b)[^"]*(?<![:\w-])grid-cols-(?:[3-9]|1[0-2])\b[^"]*"/g),
    // Errores técnicos hacia la pantalla (nov-2026): `e.message` crudo en un
    // setError/toast de la interfaz. Debe pasar por mensajeErrorUsuario().
    errorTecnicoEnPantalla: files
      .filter((file) => /src[\\/](?:app[\\/](?:dashboard|portal)|components|hooks|contexts)[\\/]/.test(file.path) && /\.tsx?$/.test(file.path))
      .filter((file) => !/DebugErrorBoundary/.test(file.path)) // solo muestra el detalle en desarrollo
      .reduce((sum, file) => sum + count(file.text, /(?:set[A-Za-z]*Err[A-Za-z]*|toast\.error)\(\s*(?:\([a-z]+ as Error\)|[a-z]+)\.message\b|instanceof Error \? [a-z]+\.message :|\{this\.state\.error\?\.message\}|\(e(?:rr)?: ?Error\) => e(?:rr)?\.message/g), 0),
    // Diseño calmado (30-dic-2026): nada late ni salta para llamar la atención.
    // Cuenta `animate-ping` y `animate-bounce` en cualquier lugar, y
    // `animate-pulse` en un texto que además usa un color de estado (una
    // alarma roja que parpadea). El latido de los esqueletos de carga no cuenta.
    alarmasQueLaten: withTsx(/\banimate-(?:ping|bounce)\b|"[^"\n]*--status-[^"\n]*\banimate-pulse\b[^"\n]*"|"[^"\n]*\banimate-pulse\b[^"\n]*--status-[^"\n]*"/g),
    tarjetasAMano: tsxFueraDelKit.reduce(
      (sum, file) => sum + count(file.text, /className="(?=[^"]*\bborder\b)(?=[^"]*bg-\[var\(--bg-surface\)\])[^"]*"/g),
      0,
    ),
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
