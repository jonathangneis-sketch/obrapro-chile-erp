const fs = require('fs');

const path = 'src/app/dashboard/proyectos/[id]/ingenieria/electrico/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Remove isGridMode state
content = content.replace(/const \[isGridMode, setIsGridMode\] = useState\(true\);\n?/, '');

// 2. Remove the if (isGridMode) { return (...) } block
const gridModeStart = content.indexOf('if (isGridMode) {');
if (gridModeStart !== -1) {
    const nextSeparator = content.indexOf('// ═════════════════════════════════════════════════════════════════════════\n  // VISTA DE LA HERRAMIENTA ACTIVA', gridModeStart);
    if (nextSeparator !== -1) {
        content = content.substring(0, gridModeStart) + content.substring(nextSeparator);
    }
}

// 3. Remove "Volver a Grid" button
content = content.replace(/<button\n\s*onClick=\{\(\) => setIsGridMode\(true\)\}[\s\S]*?<\/button>/, 
  `<Link
            href={\`/dashboard/proyectos/\${projectIdParam}/ingenieria\`}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/[0.05] shadow-sm hover:shadow-md transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <ChevronLeft size={18} />
          </Link>`);

// Fix header titles
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.label\}/g, '"Proyecto Eléctrico"');
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.sub\}/g, '"Planilla Completa y Vinculada"');

// Fix horizontal tab selector
content = content.replace(/<div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide mb-6">[\s\S]*?<\/div>\n\s*<\/div>/, '</div>');

content = content.replace(/tabActivo === "tablero" && tableroResult && \(/g, 'tableroResult && (');

// 4. Inject Titles
const titles = {
  tablero: '1. Tablero Eléctrico y Auditoría RIC N°4',
  conductor: '2. Conductor Simple',
  caida: '3. Caída de Tensión',
  iluminacion: '4. Iluminación (Método Lúmenes)',
  alimentador: '5. Alimentador General',
  ip_bpc: '6. Grados IP & BPC',
  diagrama: '7. Diagrama Unifilar',
  memoria_sec: '8. Memoria SEC'
};

for (const [key, title] of Object.entries(titles)) {
    const regex = new RegExp(`\\{tabActivo === "${key}" && \\(\\s*<(?:motion\\.)?div[^>]*>`, "g");
    content = content.replace(regex, (match) => {
        let newMatch = match.replace(`{tabActivo === "${key}" && (`, '{true && (');
        return `${newMatch}
              {/* SECTION HEADER INJECTED */}
              <div id="${key}" className="mt-8 mb-6 pb-2 border-b border-slate-200 dark:border-white/10">
                <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">${title}</h3>
              </div>`;
    });
}

// 5. Replace ONLY the MAIN <AnimatePresence mode="wait">
content = content.replace(/<AnimatePresence mode="wait">/, '<div className="flex flex-col gap-12">');
// Since it's the outermost one wrapping all tabs, we find the LAST </AnimatePresence> in the file.
const lastAnimateIdx = content.lastIndexOf('</AnimatePresence>');
if (lastAnimateIdx !== -1) {
    content = content.substring(0, lastAnimateIdx) + '</div>' + content.substring(lastAnimateIdx + 18);
}

fs.writeFileSync(path, content, 'utf8');
console.log('Transformation complete 6!');
