const fs = require('fs');
const path = require('path');

const replacements = [
  // Strip old dark mode hardcoded values first
  { from: /dark:bg-(gray|zinc|slate|neutral|stone|white|black)(-[0-9]{2,3})?/g, to: '' },
  { from: /dark:text-(gray|zinc|slate|neutral|stone|white|black)(-[0-9]{2,3})?/g, to: '' },
  { from: /dark:border-(gray|zinc|slate|neutral|stone|white|black)(-[0-9]{2,3})?/g, to: '' },

  // Backgrounds - Light/Grays
  { from: /\bbg-white\b/g, to: 'bg-[var(--bg-surface)]' },
  { from: /\bbg-(gray|zinc|slate|neutral|stone)-(50|100)\b/g, to: 'bg-[var(--bg-base)]' },
  { from: /\bbg-(gray|zinc|slate|neutral|stone)-(200|300)\b/g, to: 'bg-[var(--bg-surface)]' },
  // Backgrounds - Darks
  { from: /\bbg-(gray|zinc|slate|neutral|stone)-(800|900|950)\b/g, to: 'bg-[var(--bg-base)]' },
  { from: /\bbg-black\b/g, to: 'bg-[var(--bg-base)]' },
  
  // Text - Muted/Secondary
  { from: /\btext-(gray|zinc|slate|neutral|stone)-(300|400)\b/g, to: 'text-[var(--text-muted)]' },
  { from: /\btext-(gray|zinc|slate|neutral|stone)-(500|600)\b/g, to: 'text-[var(--text-secondary)]' },
  // Text - Primary
  { from: /\btext-(gray|zinc|slate|neutral|stone)-(700|800|900)\b/g, to: 'text-[var(--text-primary)]' },
  { from: /\btext-white\b/g, to: 'text-[var(--text-primary)]' },
  { from: /\btext-black\b/g, to: 'text-[var(--text-primary)]' },
  
  // Borders
  { from: /\bborder-(gray|zinc|slate|neutral|stone)-(200|300|700|800)\b/g, to: 'border-[var(--border-default)]' },

  // Fix multiple spaces that might result from removal
  { from: /className="([^"]*)"/g, to: (match, p1) => `className="${p1.replace(/\s{2,}/g, ' ').trim()}"` }
];

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');
  let originalContent = content;

  replacements.forEach(rep => {
    if (typeof rep.to === 'function') {
      content = content.replace(rep.from, rep.to);
    } else {
      content = content.replace(rep.from, rep.to);
    }
  });

  if (content !== originalContent) {
    fs.writeFileSync(filePath, content, 'utf-8');
    console.log(`Updated: ${filePath}`);
    return true;
  }
  return false;
}

function traverseDir(dir) {
  let modifiedCount = 0;
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      modifiedCount += traverseDir(fullPath);
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      if (processFile(fullPath)) {
        modifiedCount++;
      }
    }
  }
  return modifiedCount;
}

const targetDir = path.join(__dirname, 'src', 'app');
console.log(`Starting deep sweep of static colors in ${targetDir}...`);
const modified = traverseDir(targetDir);
console.log(`Done! Modified ${modified} files to enforce Alta Gama Design System.`);
