const fs = require('fs');
const glob = require('glob');

const base = 'src';
let count = 0;

const files = glob.sync(`${base}/**/*.{ts,tsx}`);

for (const path of files) {
  const data = fs.readFileSync(path);
  if (data.includes(0x00)) { // null byte
    const cleaned = data.filter(byte => byte !== 0x00);
    fs.writeFileSync(path, cleaned);
    console.log(`Fixed null bytes: ${path}`);
    count++;
  }
}

console.log(`\nFinished cleaning null bytes in ${count} files.`);
