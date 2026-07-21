import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

// ── Contexto de la ruta ───────────────────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'src', 'app');
const SIDEBAR_FILE = path.join(ROOT_DIR, 'src', 'components', 'kernel', 'Sidebar.tsx');

// ─────────────────────────────────────────────────────────────────────────────
//  MÉTRICA DE MADUREZ (v2 — 03-07-2026)
//
//  La versión anterior medía LÍNEAS por página (verde ≥150L). Resultado real:
//  10 páginas fueron infladas con comentarios falsos para "cumplir la métrica".
//  Una métrica que se puede engañar escribiendo comentarios no mide nada.
//
//  v2 mide VIOLACIONES OBJETIVAS por página (checklist de CLAUDE.md/DATA_MODEL.md):
//    1. Firestore directo en UI (debe pasar por repositorios)
//    2. Colores estáticos de Tailwind (debe usar tokens CSS del DS)
//    3. Datos mock visibles (MOCK_)
//    4. Relleno anti-métrica (comentarios para inflar líneas)
//    5. Casts `as any` (TypeScript estricto)
//
//  🟢 = 0 violaciones · 🟡 = 1 tipo · 🔴 = ≥2 tipos
//  Esto no se puede engañar agregando texto — solo arreglando el código.
// ─────────────────────────────────────────────────────────────────────────────

interface Violaciones {
  firestoreDirecto: boolean;
  coloresEstaticos: boolean;
  mockVisible: boolean;
  rellenoAntiMetrica: boolean;
  anyCast: boolean;
}

const CHECKS: { key: keyof Violaciones; label: string; regex: RegExp }[] = [
  { key: 'firestoreDirecto', label: 'Firestore directo en UI', regex: /collection\(db|getDocs\(|addDoc\(|updateDoc\(|deleteDoc\(/ },
  // dark:bg-[var(--theme-bg)] / dark:text-[var(--theme-text)] NO se castigan: es theming por tokens.
  { key: 'coloresEstaticos', label: 'Colores estáticos Tailwind', regex: /\b(bg-white|text-black|bg-gray-\d|text-gray-\d|bg-slate-\d|text-slate-\d|placeholder-gray-\d|decoration-gray-\d|dark:bg-(?!\[var\()|dark:text-(?!\[var\())/ },
  { key: 'mockVisible', label: 'Datos mock visibles', regex: /\bMOCK_[A-Z]/ },
  { key: 'rellenoAntiMetrica', label: 'Relleno anti-métrica', regex: /SECCIÓN DE EXTENSIÓN|cumplir con la métrica/ },
  { key: 'anyCast', label: 'Casts `any`', regex: /as any|: any\b/ },
];

interface ResultadoPagina {
  ruta: string;
  violaciones: (keyof Violaciones)[];
}

function getPageStats() {
  const resultados: ResultadoPagina[] = [];

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        // Las API routes son server-side: la regla de capas UI no les aplica igual
        if (entry.name === 'api') continue;
        walk(fullPath);
      } else if (entry.name === 'page.tsx') {
        const content = fs.readFileSync(fullPath, 'utf8');
        const violaciones = CHECKS.filter(c => c.regex.test(content)).map(c => c.key);
        resultados.push({
          ruta: path.relative(APP_DIR, fullPath).replace(/\\/g, '/').replace(/\/page\.tsx$/, '') || '(raíz)',
          violaciones,
        });
      }
    }
  }

  if (fs.existsSync(APP_DIR)) walk(APP_DIR);

  const green = resultados.filter(r => r.violaciones.length === 0).length;
  const yellow = resultados.filter(r => r.violaciones.length === 1).length;
  const red = resultados.filter(r => r.violaciones.length >= 2).length;

  // Totales por tipo de violación (para saber qué frente atacar)
  const porTipo = CHECKS.map(c => ({
    label: c.label,
    count: resultados.filter(r => r.violaciones.includes(c.key)).length,
  })).filter(t => t.count > 0).sort((a, b) => b.count - a.count);

  const peores = resultados
    .filter(r => r.violaciones.length >= 2)
    .sort((a, b) => b.violaciones.length - a.violaciones.length)
    .slice(0, 8);

  return { green, yellow, red, total: resultados.length, porTipo, peores };
}

// ── 2. Contar Errores TS ──────────────────────────────────────────────────────
function getTsErrors() {
  try {
    execSync('npx tsc --noEmit --project tsconfig.json', { cwd: ROOT_DIR, stdio: 'pipe' });
    return 0;
  } catch (error: unknown) {
    const output = (error as { stdout?: Buffer }).stdout?.toString() || '';
    return (output.match(/error TS/g) || []).length;
  }
}

// ── 3. Último Commit ──────────────────────────────────────────────────────────
function getLastCommit() {
  try {
    return execSync('git log -1 --oneline', { cwd: ROOT_DIR }).toString().trim();
  } catch {
    return 'No se pudo obtener el commit (¿no es un repo git?)';
  }
}

// ── 4. Rutas en Sidebar sin page.tsx ──────────────────────────────────────────
function getMissingPages() {
  if (!fs.existsSync(SIDEBAR_FILE)) return ['No se encontró Sidebar.tsx'];

  const content = fs.readFileSync(SIDEBAR_FILE, 'utf8');
  const missing: string[] = [];

  const staticRegex = /href:\s*["']([^"']+)["']/g;
  let match;
  while ((match = staticRegex.exec(content)) !== null) {
    const route = match[1];
    if (route.startsWith('http')) continue;
    const pagePath = path.join(APP_DIR, ...route.split('/').filter(Boolean), 'page.tsx');
    if (!fs.existsSync(pagePath)) missing.push(route);
  }

  const dynamicRegex = /href:\s*\([^)]*\)\s*=>\s*`([^`]+)`/g;
  while ((match = dynamicRegex.exec(content)) !== null) {
    let route = match[1];
    route = route.replace(/\$\{[^}]+\}/g, '[id]');
    const pagePath = path.join(APP_DIR, ...route.split('/').filter(Boolean), 'page.tsx');
    if (!fs.existsSync(pagePath)) missing.push(route);
  }

  return [...new Set(missing)].sort();
}

// ── Ejecución Principal ───────────────────────────────────────────────────────
function run() {
  console.log('Obteniendo estado del proyecto...\n');

  const stats = getPageStats();
  const tsErrors = getTsErrors();
  const commit = getLastCommit();
  const missingPages = getMissingPages();

  const pct = stats.total > 0 ? Math.round((stats.green / stats.total) * 100) : 0;

  console.log('╔════════════════════════════════════════════════════════════════════╗');
  console.log('║                      STATUS OBRA-PRO CHILE (v2)                    ║');
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  console.log(`║ 📦 Git Commit : ${commit.slice(0, 52).padEnd(52)} ║`);
  console.log(`║ 🛡️ Errores TS : ${String(tsErrors).padEnd(52)} ║`);
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  console.log('║ 📄 Madurez por página (violaciones objetivas, no líneas)           ║');
  console.log(`║    🟢 Limpia (0 violaciones)  : ${String(stats.green).padEnd(37)} ║`);
  console.log(`║    🟡 1 tipo de violación     : ${String(stats.yellow).padEnd(37)} ║`);
  console.log(`║    🔴 ≥2 tipos de violación   : ${String(stats.red).padEnd(37)} ║`);
  console.log(`║    ✅ Salud global            : ${String(pct + '%').padEnd(37)} ║`);
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  console.log('║ 🎯 Violaciones por tipo (frente de ataque)                         ║');
  stats.porTipo.forEach(t => {
    console.log(`║    ${t.label.padEnd(38)} ${String(t.count).padStart(4)} páginas         ║`);
  });
  if (stats.peores.length > 0) {
    console.log('╠════════════════════════════════════════════════════════════════════╣');
    console.log('║ 🔴 Peores páginas                                                  ║');
    stats.peores.forEach(p => {
      console.log(`║    ${p.ruta.slice(0, 50).padEnd(50)} (${p.violaciones.length}) ${''.padEnd(8)} ║`);
    });
  }
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  if (missingPages.length > 0) {
    console.log('║ ⚠️  Rutas en Sidebar sin page.tsx                                  ║');
    missingPages.forEach(p => console.log(`║    - ${p.padEnd(59)} ║`));
  } else {
    console.log('║ ✅ Todas las rutas del Sidebar tienen su page.tsx                  ║');
  }
  console.log('╚════════════════════════════════════════════════════════════════════╝');
}

run();
