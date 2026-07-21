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
    } else if (file.endsWith('.tsx')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk('c:/Estudios MVP/src/app/dashboard');
let count = 0;
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  if (content.includes('overflow-hidden') && content.includes('min-h-screen')) {
    // Replace overflow-hidden only in the main container string
    const before = content;
    content = content.replace(/className="relative min-h-screen([^">]*) overflow-hidden"/g, 'className="relative min-h-screen$1"');
    if (content !== before) {
      fs.writeFileSync(file, content, 'utf8');
      count++;
    }
  }
});
console.log('Fixed overflow-hidden in ' + count + ' files');
