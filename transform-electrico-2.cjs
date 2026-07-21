const fs = require('fs');

const path = 'src/app/dashboard/proyectos/[id]/ingenieria/electrico/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Remove isGridMode
content = content.replace(/const \[isGridMode, setIsGridMode\] = useState\(true\);\n?/, '');

// 2. Remove the if (isGridMode) { return (...) } block
const gridModeStart = content.indexOf('if (isGridMode) {');
if (gridModeStart !== -1) {
    // find the end of this block by looking for the next major separator or by counting braces
    const nextSeparator = content.indexOf('// ═════════════════════════════════════════════════════════════════════════\n  // VISTA DE LA HERRAMIENTA ACTIVA', gridModeStart);
    if (nextSeparator !== -1) {
        content = content.substring(0, gridModeStart) + content.substring(nextSeparator);
    }
}

// 3. Remove tab selector rendering
// There is a block starting with `{/* TAB SELECTOR */}` or mapping over `TABS`
// Looking at the original file, we don't have `{/* TAB SELECTOR */}` in the unmodified file.
// We DO have a block of `TABS.map`. Let's see if there is any horizontal tab selector.
// Actually, earlier the user just selected from the Grid.
// The file has:
//        {tabActivo === "tablero" && tableroResult && (
//          <div className="hidden lg:flex items-center gap-5 bg-white px-5 py-2.5 ...
// We can change `tabActivo === "tablero" && tableroResult &&` to `tableroResult &&`
content = content.replace(/tabActivo === "tablero" && tableroResult && \(/g, 'tableroResult && (');

// 4. Fix Volver button
content = content.replace(/onClick=\{\(\) => setIsGridMode\(true\)\}/g, '');
content = content.replace(/<button\n\s*className="flex items-center justify-center w-10 h-10 rounded-full bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all text-slate-500 hover:text-slate-900"\n\s*>\n\s*<ChevronLeft size=\{18\} \/>\n\s*<\/button>/g, 
  `<Link
            href={\`/dashboard/proyectos/\${projectIdParam}/ingenieria\`}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/[0.05] shadow-sm hover:shadow-md transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <ChevronLeft size={18} />
          </Link>`);

// Fix title
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.label\}/g, '"Proyecto Eléctrico"');
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.sub\}/g, '"Planilla Completa y Vinculada"');

// 5. Flatten AnimatePresence
content = content.replace(/<AnimatePresence mode="wait">/g, '<div className="space-y-20">');
content = content.replace(/<\/AnimatePresence>/g, '</div>');

// 6. Remove conditionals {tabActivo === "..." && (
const tabs = ['tablero', 'conductor', 'caida', 'diagrama', 'iluminacion', 'alimentador', 'ip_bpc', 'memoria_sec'];

const sectionsInfo = {
  tablero: { title: '1. Tablero Eléctrico y Auditoría RIC N°4', icon: 'LayoutGrid', color: '#3b82f6' },
  conductor: { title: '2. Conductor Simple', icon: 'Calculator', color: '#10b981' },
  caida: { title: '3. Caída de Tensión', icon: 'Zap', color: '#eab308' },
  iluminacion: { title: '4. Iluminación (Método Lúmenes)', icon: 'Lightbulb', color: '#f59e0b' },
  alimentador: { title: '5. Alimentador General', icon: 'Activity', color: '#6366f1' },
  ip_bpc: { title: '6. Grados IP & BPC', icon: 'ShieldCheck', color: '#06b6d4' },
  diagrama: { title: '7. Diagrama Unifilar', icon: 'PenTool', color: '#a855f7' },
  memoria_sec: { title: '8. Memoria SEC', icon: 'FileText', color: '#f43f5e' }
};

for (const t of tabs) {
    const startStr = `{tabActivo === "${t}" && (`;
    const sec = sectionsInfo[t] || { title: t, icon: 'Zap', color: '#222' };
    
    // Add a section header before the block
    const header = `
          {/* SECTION HEADER */}
          <div id="${t}" className="pt-4">
            <div className="flex items-center gap-3 mb-6 pb-2 border-b border-slate-200 dark:border-white/10">
              <div className="p-2 rounded-lg" style={{ backgroundColor: "${sec.color}20", color: "${sec.color}" }}>
                <${sec.icon} size={24} />
              </div>
              <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">${sec.title}</h3>
            </div>
    `;

    content = content.replace(startStr, header);
}

// 7. Remove motion.div wrapping
// Since motion.div has props like `initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }}`
// We can just replace `<motion.div` with `<div` and `</motion.div>` with `</div>`
content = content.replace(/<motion\.div/g, '<div');
content = content.replace(/<\/motion\.div>/g, '</div>');

// 8. Remove the stray `)}` that closed the `{tabActivo === "..." && (`
// These look like:
//        </div>
//      )}
// We'll replace `</div>\n          )}` with `</div>\n          </div>`
content = content.replace(/<\/div>\n\s*\)}/g, '</div>\n          </div>');

fs.writeFileSync(path, content, 'utf8');
console.log('Transformation complete 2!');
