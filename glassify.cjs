const fs = require('fs');
const path = require('path');

function glassify(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Page wrapper
  content = content.replace(/className="min-h-screen[^"]*"/, 'className="min-h-screen bg-slate-50 p-4 md:p-8 pb-24 text-slate-800"');

  // Headers / Titles
  content = content.replace(/text-slate-100/g, 'text-slate-900');
  content = content.replace(/text-slate-200/g, 'text-slate-800');
  content = content.replace(/text-slate-300/g, 'text-slate-700');
  content = content.replace(/text-slate-400/g, 'text-slate-500');

  // Containers
  content = content.replace(/bg-white\/5/g, 'bg-white');
  content = content.replace(/hover:bg-white\/10/g, 'hover:bg-slate-50');
  content = content.replace(/hover:bg-white\/8/g, 'hover:bg-slate-50');
  content = content.replace(/border-white\/10/g, 'border-slate-200');
  content = content.replace(/border-white\/5/g, 'border-slate-100');
  content = content.replace(/bg-black\/20/g, 'bg-slate-100');
  content = content.replace(/bg-black\/30/g, 'bg-white shadow-sm');
  content = content.replace(/bg-slate-900/g, 'bg-slate-50');
  content = content.replace(/bg-slate-800/g, 'bg-slate-100');

  // Colors inside structural/soil
  content = content.replace(/bg-red-950\/40/g, 'bg-red-50');
  content = content.replace(/border-red-500\/30/g, 'border-red-200');
  content = content.replace(/bg-red-500\/10/g, 'bg-red-50');
  content = content.replace(/border-red-500\/20/g, 'border-red-200');
  content = content.replace(/text-red-300/g, 'text-red-600');
  content = content.replace(/text-red-400\/80/g, 'text-red-600');
  content = content.replace(/text-red-400/g, 'text-red-500');

  content = content.replace(/bg-orange-600\/30/g, 'bg-orange-50');
  content = content.replace(/border-orange-500\/40/g, 'border-orange-200');
  content = content.replace(/bg-orange-500\/10/g, 'bg-orange-50');
  content = content.replace(/border-orange-500\/20/g, 'border-orange-200');
  content = content.replace(/text-orange-300/g, 'text-orange-600');
  content = content.replace(/text-orange-400/g, 'text-orange-500');

  content = content.replace(/text-amber-300/g, 'text-amber-600');
  content = content.replace(/text-amber-400/g, 'text-amber-500');
  content = content.replace(/text-amber-200/g, 'text-amber-700');
  content = content.replace(/bg-amber-500\/10/g, 'bg-amber-50');
  content = content.replace(/border-amber-500\/20/g, 'border-amber-200');

  content = content.replace(/text-cyan-300/g, 'text-cyan-600');
  content = content.replace(/text-cyan-400/g, 'text-cyan-500');

  content = content.replace(/text-blue-300/g, 'text-blue-600');
  content = content.replace(/text-blue-400/g, 'text-blue-500');

  content = content.replace(/text-emerald-300/g, 'text-emerald-600');
  content = content.replace(/text-emerald-400/g, 'text-emerald-500');
  content = content.replace(/text-emerald-200/g, 'text-emerald-700');
  content = content.replace(/bg-emerald-500\/10/g, 'bg-emerald-50');
  content = content.replace(/bg-emerald-500\/20/g, 'bg-emerald-100');
  content = content.replace(/border-emerald-500\/20/g, 'border-emerald-200');
  content = content.replace(/border-emerald-500\/30/g, 'border-emerald-300');
  content = content.replace(/bg-emerald-600\/20/g, 'bg-emerald-100');

  content = content.replace(/bg-purple-950\/40/g, 'bg-purple-50');
  content = content.replace(/border-purple-500\/30/g, 'border-purple-200');
  content = content.replace(/bg-purple-500\/10/g, 'bg-purple-50');
  content = content.replace(/bg-purple-500\/20/g, 'bg-purple-100');
  content = content.replace(/border-purple-500\/20/g, 'border-purple-200');
  content = content.replace(/bg-purple-600\/30/g, 'bg-purple-100');
  content = content.replace(/border-purple-500\/40/g, 'border-purple-200');
  content = content.replace(/text-purple-300/g, 'text-purple-600');
  content = content.replace(/text-purple-400\/80/g, 'text-purple-600');
  content = content.replace(/text-purple-400/g, 'text-purple-500');

  // Input styles
  content = content.replace(/className="input-enterprise"/g, 'className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm font-bold text-slate-800"');
  content = content.replace(/className="card-enterprise/g, 'className="bg-white border border-slate-200 rounded-2xl shadow-sm');
  content = content.replace(/className="kpi-card/g, 'className="bg-white border border-slate-200 rounded-2xl shadow-sm');
  content = content.replace(/className="btn-primary"/g, 'className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-blue-500/20 bg-gradient-to-r from-blue-600 to-blue-500 text-white"');
  content = content.replace(/className="btn-ghost"/g, 'className="flex items-center gap-2 px-4 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md"');
  
  // Replace the old generic header with the Blueprint Glass UI header
  const headerRegex = /{\/\* Header \*\/}[\s\S]*?<div className="flex items-center justify-between mb-6">[\s\S]*?<\/div>\s*<\/div>/;
  
  let headerMatch = content.match(/<h1[^>]*>([^<]+)<\/h1>/);
  let pageTitle = headerMatch ? headerMatch[1] : "Herramienta";
  
  let subtitleMatch = content.match(/<p className="text-\[10px\][^>]*>([^<]+)<\/p>/);
  let pageSubtitle = subtitleMatch ? subtitleMatch[1] : "";

  // A more robust replacement for the header:
  // Instead of complex regex, we just target the first <div className="flex items-center justify-between mb-6">
  // and replace it up to the Export PDF button.
  
  // Just write back for now
  fs.writeFileSync(filePath, content);
}

const files = [
  'src/app/dashboard/herramientas/estructural/page.tsx',
  'src/app/dashboard/herramientas/mecanica-suelos/page.tsx',
  'src/app/dashboard/herramientas/alcantarillado/page.tsx'
];

files.forEach(f => {
  const full = path.join(__dirname, f);
  if(fs.existsSync(full)) {
    glassify(full);
    console.log(`Updated ${f}`);
  }
});
