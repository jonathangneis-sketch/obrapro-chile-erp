const fs = require('fs');

if (!fs.existsSync('tsc_errors.log')) {
  console.log('tsc_errors.log not found.');
  process.exit(1);
}

const lines = fs.readFileSync('tsc_errors.log', 'utf8').split('\n');
const fileErrors = {};

const errorRegex = /^([a-zA-Z0-9_\-\.\/\\[\]]+)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

for (const line of lines) {
  const match = line.match(errorRegex);
  if (match) {
    const file = match[1];
    const lineNum = parseInt(match[2]);
    const tsCode = match[4];
    const msg = match[5];
    
    if (!fileErrors[file]) {
      fileErrors[file] = {
        hasNullBytes: false,
        hasTruncatedJSX: false,
        lines: [],
        codes: new Set()
      };
    }
    
    fileErrors[file].codes.add(tsCode);
    fileErrors[file].lines.push(lineNum);
    
    if (tsCode === 'TS1127') {
      fileErrors[file].hasNullBytes = true;
    }
    if (tsCode === 'TS1002' || tsCode === 'TS1005' || tsCode === 'TS17008' || tsCode === 'TS1128' || tsCode === 'TS1160') {
      fileErrors[file].hasTruncatedJSX = true;
    }
  }
}

const nullByteOnly = [];
const truncatedJSX = [];
const otherErrors = [];

for (const file in fileErrors) {
  const info = fileErrors[file];
  info.codes = Array.from(info.codes);
  if (info.hasTruncatedJSX) {
    truncatedJSX.push({ file, lines: Math.max(...info.lines) });
  } else if (info.hasNullBytes && !info.hasTruncatedJSX) {
    nullByteOnly.push({ file, lines: Math.max(...info.lines) });
  } else {
    otherErrors.push(file);
  }
}

console.log(`TOTAL FILES WITH ERRORS: ${Object.keys(fileErrors).length}`);
console.log(`\nFILES WITH TRUNCATED JSX (${truncatedJSX.length}):`);
truncatedJSX.forEach(x => console.log(`  ${x.file} (error around line ${x.lines})`));

console.log(`\nFILES WITH NULL BYTES ONLY (${nullByteOnly.length}):`);
nullByteOnly.forEach(x => console.log(`  ${x.file}`));

console.log(`\nOTHER ERRORS (${otherErrors.length}):`);
otherErrors.forEach(x => console.log(`  ${x}`));
