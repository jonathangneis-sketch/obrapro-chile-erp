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

// 3. Remove "Volver a Grid" button & TABS logic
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

// Fix horizontal tab selector (it should be hidden or removed, we just remove the TABS.map block)
content = content.replace(/<div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide mb-6">[\s\S]*?<\/div>\n\s*<\/div>/, '</div>');

// Ensure that tableroResult checks are preserved but we don't depend on tabActivo
content = content.replace(/tabActivo === "tablero" && tableroResult && \(/g, 'tableroResult && (');

// 4. Transform tabs conditionals into true conditionals and inject title right inside the motion.div or div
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
    // We match: {tabActivo === "key" && ( \n <motion.div ...> or <div ...>
    // Note: diagrama uses <div key="diagrama" className="space-y-4">
    const regex = new RegExp(`\\{tabActivo === "${key}" && \\(\\s*<(?:motion\\.)?div[^>]*>`, "g");
    
    content = content.replace(regex, (match) => {
        // match contains the condition + the opening tag of the wrapper div
        // We replace the condition with {true && (
        let newMatch = match.replace(`{tabActivo === "${key}" && (`, '{true && (');
        
        // Then we inject our header right after the opening tag
        return `${newMatch}
              {/* SECTION HEADER INJECTED */}
              <div id="${key}" className="mt-8 mb-6 pb-2 border-b border-slate-200 dark:border-white/10">
                <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">${title}</h3>
              </div>`;
    });
}

// 5. Replace <AnimatePresence mode="wait"> with a simple div so we don't break the NextJS layout with nested motion elements that don't unmount
content = content.replace(/<AnimatePresence mode="wait">/g, '<div className="flex flex-col gap-12">');
// Close it correctly at the end
content = content.replace(/<\/AnimatePresence>/g, '</div>');

fs.writeFileSync(path, content, 'utf8');
console.log('Transformation complete 5!');
