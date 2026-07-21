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

// 5. Replace exactly the wrapper <AnimatePresence mode="wait"> and its exact closing tag
content = content.replace(/<AnimatePresence mode="wait">/, '<div className="flex flex-col gap-8">');
// The closing tag is right before the return statement's closing divs. Let's just find the last </AnimatePresence>
const lastAnimateIdx = content.lastIndexOf('</AnimatePresence>');
if (lastAnimateIdx !== -1) {
    content = content.substring(0, lastAnimateIdx) + '</div>' + content.substring(lastAnimateIdx + 18);
}

// 6. Close the wrapper we added
content = content.replace(/<\/motion\.div>\n\s*\)}/g, '</motion.div>\n            </div>\n          )}');
// And for diagram which doesn't use motion.div
// Wait, for diagram, we need to make sure we replace the closing div properly.
// The diagram block ends with `</div>\n        )}` or similar. Let's do it manually since it's just one block.
content = content.replace(/<\/div>\n\s*\)}\n\s*\{\/\* ══════════════ TAB 8: MEMORIA SEC/, '</div>\n            </div>\n          )}\n\n          {/* ══════════════ TAB 8: MEMORIA SEC');

fs.writeFileSync(path, content, 'utf8');
console.log('Transformation complete 4!');
