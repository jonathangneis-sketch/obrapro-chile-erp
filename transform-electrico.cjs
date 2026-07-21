const fs = require('fs');

const path = 'src/app/dashboard/proyectos/[id]/ingenieria/electrico/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Remove isGridMode
content = content.replace(/const \[isGridMode, setIsGridMode\] = useState\(true\);\n?/, '');

// 2. Remove the if (isGridMode) { return (...) } block
const gridModeStart = content.indexOf('if (isGridMode) {');
if (gridModeStart !== -1) {
    const nextCodeStart = content.indexOf('// ═════════════════════════════════════════════════════════════════════════', gridModeStart + 10);
    content = content.substring(0, gridModeStart) + content.substring(nextCodeStart);
}

// 3. Remove the TABS constant and its usage, but we might want to keep the headers!
// Let's replace the tabActivo conditions with headers.

// This replaces `<AnimatePresence mode="wait">`
content = content.replace(/<AnimatePresence mode="wait">/, '<div className="space-y-16">');
// And the closing `</AnimatePresence>` which is right before `</div>\n    </div>\n  );\n}`
content = content.replace(/<\/AnimatePresence>\n\s*<\/div>\n\s*<\/div>\n\s*\);\n}/, '</div>\n      </div>\n    </div>\n  );\n}');

// 4. Transform `{tabActivo === "tablero" && (` into a Section component or just a div with a title.
const sections = [
  { id: 'tablero', title: 'Tablero Eléctrico y Auditoría RIC N°4', icon: 'LayoutGrid', color: '#3b82f6' },
  { id: 'conductor', title: 'Conductor Simple', icon: 'Calculator', color: '#10b981' },
  { id: 'caida', title: 'Caída de Tensión', icon: 'Zap', color: '#eab308' },
  { id: 'iluminacion', title: 'Iluminación (Método Lúmenes)', icon: 'Lightbulb', color: '#f59e0b' },
  { id: 'alimentador', title: 'Alimentador General', icon: 'Activity', color: '#6366f1' },
  { id: 'ip_bpc', title: 'Grados IP & BPC', icon: 'ShieldCheck', color: '#06b6d4' },
  { id: 'diagrama', title: 'Diagrama Unifilar', icon: 'PenTool', color: '#a855f7' },
  { id: 'memoria_sec', title: 'Memoria SEC', icon: 'FileText', color: '#f43f5e' }
];

for (const sec of sections) {
    const regex = new RegExp(`{tabActivo === "${sec.id}" && \\(\\s*<motion\\.div key="${sec.id}"[^>]*>`, "g");
    const replacement = `
          {/* ══════════════ SECTION: ${sec.id.toUpperCase()} ═════════════════════════════════ */}
          <div id="${sec.id}" className="pt-4">
            <div className="flex items-center gap-3 mb-6 pb-2 border-b border-slate-200 dark:border-white/10">
              <div className="p-2 rounded-lg" style={{ backgroundColor: "${sec.color}20", color: "${sec.color}" }}>
                <${sec.icon} size={24} />
              </div>
              <h3 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">${sec.title}</h3>
            </div>
            <div className="space-y-4">
`;
    content = content.replace(regex, replacement);
}

// Remove the matching `</motion.div>\n          )}`
// Since each section ends with `</motion.div>\n          )}`, we replace it with `</div>\n          </div>`
content = content.replace(/<\/motion\.div>\n\s*\)}/g, '</div>\n          </div>');

// 5. In the top nav, replace the "Volver a Grid" with "Volver a Ingeniería"
content = content.replace(/onClick=\{\(\) => setIsGridMode\(true\)\}/g, '');
content = content.replace(/<button\n\s*className="flex items-center justify-center w-10 h-10[^>]*>\n\s*<ChevronLeft size=\{18\} \/>\n\s*<\/button>/g, 
  `<Link\n            href={\`/dashboard/proyectos/\${projectIdParam}/ingenieria\`}\n            className="flex items-center justify-center w-10 h-10 rounded-full bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-white/[0.05] shadow-sm hover:shadow-md transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white"\n          >\n            <ChevronLeft size={18} />\n          </Link>`);

// Fix the title since tabActivo is removed
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.label\}/g, '"Proyecto Eléctrico"');
content = content.replace(/\{TABS\.find\(t => t\.id === tabActivo\)\?\.sub\}/g, '"Dimensionamiento y Auditoría Completa"');

fs.writeFileSync(path, content, 'utf8');
console.log('Transformation complete!');
