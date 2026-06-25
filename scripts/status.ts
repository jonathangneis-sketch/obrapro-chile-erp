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

// ── 1. Contar líneas de page.tsx ──────────────────────────────────────────────
function getPageStats() {
  let green = 0; // >= 150L
  let yellow = 0; // 50-149L
  let red = 0; // < 50L

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name === 'page.tsx') {
        const content = fs.readFileSync(fullPath, 'utf8');
        const lines = content.split('\n').length;
        if (lines >= 150) green++;
        else if (lines >= 50) yellow++;
        else red++;
      }
    }
  }

  if (fs.existsSync(APP_DIR)) {
    walk(APP_DIR);
  }

  return { green, yellow, red };
}

// ── 2. Contar Errores TS ──────────────────────────────────────────────────────
function getTsErrors() {
  try {
    // stdio: 'pipe' para atrapar el output y parsearlo
    execSync('npx tsc --noEmit --project tsconfig.json', { cwd: ROOT_DIR, stdio: 'pipe' });
    return 0; // Sin errores
  } catch (error: any) {
    const output = error.stdout?.toString() || '';
    const errorCount = (output.match(/error TS/g) || []).length;
    return errorCount;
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

  // Buscar href estáticos: href: "/ruta"
  const staticRegex = /href:\s*["']([^"']+)["']/g;
  let match;
  while ((match = staticRegex.exec(content)) !== null) {
    const route = match[1];
    if (route.startsWith('http')) continue;
    // ruta -> src/app/ruta/page.tsx
    const pagePath = path.join(APP_DIR, ...route.split('/').filter(Boolean), 'page.tsx');
    if (!fs.existsSync(pagePath)) {
      missing.push(route);
    }
  }

  // Buscar href dinámicos: href: (id) => `/ruta/${id}/algo` o similar
  // Asumiremos que ${id} se mapea a [id]
  const dynamicRegex = /href:\s*\([^)]*\)\s*=>\s*`([^`]+)`/g;
  while ((match = dynamicRegex.exec(content)) !== null) {
    let route = match[1];
    // Reemplazar interpolaciones por [id] (asumiendo que es id)
    route = route.replace(/\$\{[^}]+\}/g, '[id]');
    const pagePath = path.join(APP_DIR, ...route.split('/').filter(Boolean), 'page.tsx');
    if (!fs.existsSync(pagePath)) {
      missing.push(route);
    }
  }

  return [...new Set(missing)].sort(); // Remover duplicados
}

// ── Ejecución Principal ───────────────────────────────────────────────────────
function run() {
  console.log('Obteniendo estado del proyecto...\n');

  const stats = getPageStats();
  const tsErrors = getTsErrors();
  const commit = getLastCommit();
  const missingPages = getMissingPages();

  console.log('╔════════════════════════════════════════════════════════════════════╗');
  console.log('║                      STATUS OBRA-PRO CHILE                         ║');
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  console.log(`║ 📦 Git Commit : ${commit.padEnd(54)} ║`);
  console.log(`║ 🛡️ Errores TS : ${String(tsErrors).padEnd(54)} ║`);
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  console.log('║ 📄 Páginas por madurez (líneas de código)                          ║');
  console.log(`║    🟢 Producción (≥150L) : ${String(stats.green).padEnd(43)} ║`);
  console.log(`║    🟡 Desarrollo (50-149L): ${String(stats.yellow).padEnd(43)} ║`);
  console.log(`║    🔴 Placeholder (<50L) : ${String(stats.red).padEnd(43)} ║`);
  console.log('╠════════════════════════════════════════════════════════════════════╣');
  
  if (missingPages.length > 0) {
    console.log('║ ⚠️  Rutas en Sidebar sin page.tsx                                  ║');
    missingPages.forEach(p => {
      console.log(`║    - ${p.padEnd(59)} ║`);
    });
  } else {
    console.log('║ ✅ Todas las rutas del Sidebar tienen su page.tsx                  ║');
  }
  console.log('╚════════════════════════════════════════════════════════════════════╝');
}

run();
