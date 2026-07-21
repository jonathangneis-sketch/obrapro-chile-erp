const fs = require('fs');
const path = require('path');
function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
        results = results.concat(walk(file));
    } else { 
        if(file.endsWith('page.tsx')) results.push(file);
    }
  });
  return results;
}
const pages = walk('src/app/dashboard');
const counts = pages.map(p => ({
  file: p,
  lines: fs.readFileSync(p, 'utf-8').split('\n').length
}));
counts.sort((a,b) => a.lines - b.lines);
const placeholders = counts.filter(c => c.lines < 50);
console.log('--- PLACEHOLDERS (< 50 lines) ---');
console.log(placeholders);
const development = counts.filter(c => c.lines >= 50 && c.lines < 150);
console.log('\n--- EN DESARROLLO (50 - 150 lines) ---');
console.log(development.slice(0, 10)); // just first 10
