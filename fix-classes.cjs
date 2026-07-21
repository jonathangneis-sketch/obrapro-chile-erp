const fs = require('fs');
let content = fs.readFileSync('c:/Estudios MVP/src/app/dashboard/academia/page.tsx', 'utf8');
content = content.replace(/className="([^"]+)" className="([^"]+)"/g, 'className="$1 $2"');
fs.writeFileSync('c:/Estudios MVP/src/app/dashboard/academia/page.tsx', content, 'utf8');
console.log('Fixed duplicate classNames!');
