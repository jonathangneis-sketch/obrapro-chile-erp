const fs = require('fs');

const path = 'src/app/dashboard/proyectos/[id]/ingenieria/electrico/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Remove isGridMode
content = content.replace(/const \[isGridMode, setIsGridMode\] = useState\(true\);\n?/, '');

// 2. Remove the if (isGridMode) { return (...) } block
const gridModeStart = content.indexOf('if (isGridMode) {');
if (gridModeStart !== -1) {
    const nextSeparator = content.indexOf('// ═════════════════════════════════════════════════════════════════════════\n  // VISTA DE LA HERRAMIENTA ACTIVA', gridModeStart);
    if (nextSeparator !== -1) {
        content = content.substring(0, gridModeStart) + content.substring(nextSeparator);
    }
}

// 3. Remove "Volver a Grid" button & TABS logic
content = content.replace(/<button\n\s*onClick=\{\(\) => setIsGridMode\(true\)\}[\s\S]*?<\/button>/, 
  `<Link
            href={\`/dashboard/proyectos/\${projectIdParam}/ingenieria\`}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/[0.05] shadow-sm hover:shadow-md transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <ChevronLeft size={18} />
          </Link>`);

content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.label\}/g, '"Proyecto Eléctrico"');
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.sub\}/g, '"Planilla Completa y Vinculada"');
content = content.replace(/tabActivo === "tablero" && tableroResult && \(/g, 'tableroResult && (');

// 4. Flatten the tabs into a single view
// Instead of modifying the JSX structure, I'll just change `{tabActivo === "..." && (` to `{true && (`
// This guarantees that all closing braces `)}` are perfectly valid and match.
const tabs = ['tablero', 'conductor', 'caida', 'iluminacion', 'alimentador', 'ip_bpc', 'diagrama', 'memoria_sec'];
const titles = {
  tablero: '1. Tablero Eléctrico y Auditoría RIC N°4',
  conductor: '2. Conductor Simple',
  caida: '3. Caída de Tensión',
  iluminacion: '4. Iluminación',
  alimentador: '5. Alimentador',
  ip_bpc: '6. Grados IP & BPC',
  diagrama: '7. Diagrama Unifilar',
  memoria_sec: '8. Memoria SEC'
};

for (const t of tabs) {
    const startRegex = new RegExp(`\\{tabActivo === "${t}" && \\(`, "g");
    const replacement = `
          {true && (
            <div className="mt-12 pt-8 border-t border-slate-200 dark:border-white/10">
              <h3 className="text-2xl font-black mb-6 text-slate-900 dark:text-white">${titles[t]}</h3>
    `;
    content = content.replace(startRegex, replacement);
}

// 5. Turn <AnimatePresence> into a normal div
content = content.replace(/<AnimatePresence mode="wait">/g, '<div className="flex flex-col gap-8">');
content = content.replace(/<\/AnimatePresence>/g, '</div>');

// 6. We wrapped each tab content in `<div className="mt-12...">...</div>` (this div needs to be closed!)
// Wait, `{true && (` now opens a block. We added an extra `<div className="mt-12...">` 
// that we didn't close!
// Ah! If I replaced `{tabActivo === "..." && (` with `{true && ( <div>`, 
// then I must close that `</div>` right before `)}`.
// To do this reliably, I'll replace `</motion.div>\n          )}` with `</motion.div>\n            </div>\n          )}`.
content = content.replace(/<\/motion\.div>\n\s*\)}/g, '</motion.div>\n            </div>\n          )}');

// Also, the diagram uses `<div key="diagrama"` instead of `<motion.div`. Let's check:
content = content.replace(/<\/div>\n\s*\)}/g, '</div>\n            </div>\n          )}');

fs.writeFileSync(path, content, 'utf8');
console.log('Transformation complete 3!');
