/**
 * fix-static-colors-fase5.cjs — ObraPro Fase 5
 * Migra colores estáticos Tailwind → tokens CSS var(--...)
 * Solo toca className strings en src/components y src/app.
 * NO toca src/lib, no cambia lógica, no toca colores semánticos intencionales.
 *
 * Estrategia: reemplaza clases estáticas + sus pares dark: que son redundantes
 * cuando usamos CSS variables que ya manejan el tema.
 */

const fs = require('fs');
const path = require('path');

// ── Mapping (more specific first) ────────────────────────────────────────────
// Each entry: [regex, replacement]
// Pairs like "bg-white dark:bg-slate-900" → "bg-[var(--bg-surface)]"
// are handled by ordering (first replace the pair, then the single)

const REPLACEMENTS = [
  // ── Paired bg-white + dark counterpart ───────────────────────────────────
  [/\bbg-white dark:bg-zinc-950\b/g,  'bg-[var(--bg-surface)]'],
  [/\bbg-white dark:bg-zinc-900\b/g,  'bg-[var(--bg-surface)]'],
  [/\bbg-white dark:bg-slate-900\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-white dark:bg-slate-800\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-white dark:bg-gray-900\b/g,  'bg-[var(--bg-surface)]'],

  // ── Paired text-* dark: counterparts ─────────────────────────────────────
  [/\btext-zinc-950 dark:text-zinc-50\b/g,     'text-[var(--text-primary)]'],
  [/\btext-slate-200 dark:text-slate-200\b/g,  'text-[var(--text-secondary)]'],

  // ── dark:border-zinc-* ───────────────────────────────────────────────────
  [/\bborder-zinc-200 dark:border-zinc-800\b/g, 'border-[var(--border-default)]'],

  // ── dark:bg-* solo (trailing) ─────────────────────────────────────────────
  [/\sdark:bg-zinc-950\b/g, ''],
  [/\sdark:bg-zinc-900\b/g, ''],
  [/\sdark:bg-slate-900\b/g, ''],
  [/\sdark:bg-slate-800\b/g, ''],
  [/\sdark:text-zinc-50\b/g, ''],
  [/\sdark:text-slate-200\b/g, ''],
  [/\sdark:text-slate-400\b/g, ''],
  [/\sdark:text-slate-600\b/g, ''],
  [/\sdark:border-zinc-800\b/g, ''],
  [/\sdark:border-slate-800\b/g, ''],

  // ── bg-white ─────────────────────────────────────────────────────────────
  [/\bbg-white\b/g, 'bg-[var(--bg-surface)]'],

  // ── text-black ───────────────────────────────────────────────────────────
  [/\btext-black\b/g, 'text-[var(--text-primary)]'],

  // ── bg-zinc-* ────────────────────────────────────────────────────────────
  [/\bbg-zinc-50\b/g,  'bg-[var(--bg-base)]'],
  [/\bbg-zinc-100\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-zinc-200\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-zinc-900\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-zinc-950\b/g, 'bg-[var(--bg-surface)]'],
  [/\btext-zinc-50\b/g,  'text-[var(--text-primary)]'],
  [/\btext-zinc-200\b/g, 'text-[var(--text-primary)]'],
  [/\btext-zinc-400\b/g, 'text-[var(--text-muted)]'],
  [/\btext-zinc-500\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-zinc-600\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-zinc-700\b/g, 'text-[var(--text-primary)]'],
  [/\btext-zinc-800\b/g, 'text-[var(--text-primary)]'],
  [/\btext-zinc-900\b/g, 'text-[var(--text-primary)]'],
  [/\btext-zinc-950\b/g, 'text-[var(--text-primary)]'],
  [/\bborder-zinc-200\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-zinc-800\b/g, 'border-[var(--border-default)]'],

  // ── bg-gray-* ────────────────────────────────────────────────────────────
  [/\bbg-gray-50\b/g,  'bg-[var(--bg-base)]'],
  [/\bbg-gray-100\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-gray-200\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-gray-300\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-gray-400\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-gray-500\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-gray-800\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-gray-900\b/g, 'bg-[var(--bg-surface)]'],

  // ── text-gray-* ──────────────────────────────────────────────────────────
  [/\btext-gray-100\b/g, 'text-[var(--text-primary)]'],
  [/\btext-gray-200\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-gray-300\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-gray-400\b/g, 'text-[var(--text-muted)]'],
  [/\btext-gray-500\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-gray-600\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-gray-700\b/g, 'text-[var(--text-primary)]'],
  [/\btext-gray-800\b/g, 'text-[var(--text-primary)]'],
  [/\btext-gray-900\b/g, 'text-[var(--text-primary)]'],

  // ── border-gray-* ────────────────────────────────────────────────────────
  [/\bborder-gray-100\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-gray-150\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-gray-200\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-gray-300\b/g, 'border-[var(--border-default)]'],
  [/\bborder-gray-400\b/g, 'border-[var(--border-default)]'],
  [/\bborder-gray-500\b/g, 'border-[var(--border-default)]'],

  // ── bg-slate-* ───────────────────────────────────────────────────────────
  [/\bbg-slate-50\b/g,  'bg-[var(--bg-base)]'],
  [/\bbg-slate-100\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-slate-200\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-slate-300\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-slate-400\b/g, 'bg-[var(--bg-elevated)]'],
  [/\bbg-slate-500\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-slate-700\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-slate-800\b/g, 'bg-[var(--bg-surface)]'],
  [/\bbg-slate-900\b/g, 'bg-[var(--bg-surface)]'],

  // ── text-slate-* ─────────────────────────────────────────────────────────
  [/\btext-slate-100\b/g, 'text-[var(--text-primary)]'],
  [/\btext-slate-200\b/g, 'text-[var(--text-primary)]'],
  [/\btext-slate-300\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-slate-400\b/g, 'text-[var(--text-muted)]'],
  [/\btext-slate-500\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-slate-600\b/g, 'text-[var(--text-secondary)]'],
  [/\btext-slate-700\b/g, 'text-[var(--text-primary)]'],
  [/\btext-slate-800\b/g, 'text-[var(--text-primary)]'],
  [/\btext-slate-900\b/g, 'text-[var(--text-primary)]'],

  // ── border-slate-* ───────────────────────────────────────────────────────
  [/\bborder-slate-100\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-slate-150\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-slate-200\b/g, 'border-[var(--border-subtle)]'],
  [/\bborder-slate-300\b/g, 'border-[var(--border-default)]'],
  [/\bborder-slate-400\b/g, 'border-[var(--border-default)]'],
  [/\bborder-slate-500\b/g, 'border-[var(--border-default)]'],
  [/\bborder-slate-600\b/g, 'border-[var(--border-default)]'],
  [/\bborder-slate-700\b/g, 'border-[var(--border-default)]'],
  [/\bborder-slate-800\b/g, 'border-[var(--border-default)]'],
  [/\bborder-slate-900\b/g, 'border-[var(--border-default)]'],

  // ── divide-slate-* / divide-gray-* ───────────────────────────────────────
  [/\bdivide-slate-100\b/g, 'divide-[var(--border-subtle)]'],
  [/\bdivide-slate-200\b/g, 'divide-[var(--border-subtle)]'],
  [/\bdivide-slate-300\b/g, 'divide-[var(--border-default)]'],
  [/\bdivide-slate-400\b/g, 'divide-[var(--border-default)]'],
  [/\bdivide-gray-100\b/g,  'divide-[var(--border-subtle)]'],
  [/\bdivide-gray-200\b/g,  'divide-[var(--border-subtle)]'],
  [/\bdivide-gray-300\b/g,  'divide-[var(--border-default)]'],

  // ── ring-gray-* / ring-slate-* ───────────────────────────────────────────
  [/\bring-gray-200\b/g,  'ring-[var(--border-subtle)]'],
  [/\bring-slate-200\b/g, 'ring-[var(--border-subtle)]'],

  // ── placeholder-* ────────────────────────────────────────────────────────
  [/\bplaceholder-gray-400\b/g,  'placeholder-[var(--text-muted)]'],
  [/\bplaceholder-gray-500\b/g,  'placeholder-[var(--text-muted)]'],
  [/\bplaceholder-slate-400\b/g, 'placeholder-[var(--text-muted)]'],
];

// ── Files to skip ─────────────────────────────────────────────────────────────
const SKIP_PATTERNS = [
  'CubicacionRepository',
  'parteDiarioService',
  'itemizadoService',
  'cubicacionService',
  'presupuestoMaestroService',
  'apuItemizadoBridge',
  'presupuestoMaestroBridge',
  'edpToCxc',
  '/cubicacion',
  '/partidas/',
  path.sep + 'lib' + path.sep,
];

function shouldSkip(filePath) {
  const normalized = filePath.replace(/\\/g, '/');
  return SKIP_PATTERNS.some(p => normalized.includes(p.replace(/\\/g, '/')));
}

function walkDir(dir, callback) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(fullPath, callback);
    } else if (entry.isFile() && /\.(tsx|ts)$/.test(entry.name)) {
      callback(fullPath);
    }
  }
}

const ROOT = path.join(__dirname, 'src');
const DIRS = [path.join(ROOT, 'components'), path.join(ROOT, 'app')];

let totalFiles = 0;
let changedFiles = 0;
let totalReplacements = 0;
const changedList = [];

for (const dir of DIRS) {
  walkDir(dir, (filePath) => {
    if (shouldSkip(filePath)) return;

    const original = fs.readFileSync(filePath, 'utf8');
    let content = original;
    let fileReplacements = 0;

    for (const [pattern, replacement] of REPLACEMENTS) {
      const before = content;
      content = content.replace(pattern, () => {
        fileReplacements++;
        return replacement;
      });
    }

    totalFiles++;
    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf8');
      changedFiles++;
      totalReplacements += fileReplacements;
      changedList.push({ file: filePath.replace(ROOT, 'src'), count: fileReplacements });
      process.stdout.write(`✅ ${filePath.replace(ROOT + path.sep, 'src/')} (${fileReplacements})\n`);
    }
  });
}

process.stdout.write(`\n━━━ Summary ━━━\n`);
process.stdout.write(`Files scanned:      ${totalFiles}\n`);
process.stdout.write(`Files changed:      ${changedFiles}\n`);
process.stdout.write(`Total replacements: ${totalReplacements}\n`);
process.stdout.write(`\nTop changed files:\n`);
changedList.sort((a, b) => b.count - a.count).slice(0, 20).forEach(f => {
  process.stdout.write(`  ${String(f.count).padStart(4)}  ${f.file}\n`);
});
