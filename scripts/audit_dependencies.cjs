const fs = require('fs');
const path = require('path');
const glob = require('glob'); // Note: we'll just write a simple recursive function to avoid external deps if glob is not installed, but let's assume standard fs.

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

const uiToRepo = [];
const uiToService = [];
const serverActionToRepo = [];

// 1. Audit UI (src/app)
walkDir(path.join(process.cwd(), 'src/app'), (filePath) => {
  if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;
  const content = fs.readFileSync(filePath, 'utf8');
  
  // Exclude API routes and Server Actions for the UI audit
  if (filePath.includes(path.sep + 'api' + path.sep) || filePath.includes(path.sep + 'actions' + path.sep)) return;

  const imports = content.match(/import\s+.*?\s+from\s+['"]@\/lib\/(repositories|services)\/[^'"]+['"]/g);
  if (imports) {
    imports.forEach(imp => {
      if (imp.includes('/repositories/')) {
        uiToRepo.push({ file: filePath.replace(process.cwd(), ''), import: imp });
      } else if (imp.includes('/services/')) {
        uiToService.push({ file: filePath.replace(process.cwd(), ''), import: imp });
      }
    });
  }
});

// 2. Audit Server Actions
if (fs.existsSync(path.join(process.cwd(), 'src/app/actions'))) {
  walkDir(path.join(process.cwd(), 'src/app/actions'), (filePath) => {
    if (!filePath.endsWith('.ts')) return;
    const content = fs.readFileSync(filePath, 'utf8');
    const imports = content.match(/import\s+.*?\s+from\s+['"]@\/lib\/(repositories|services)\/[^'"]+['"]/g);
    if (imports) {
      imports.forEach(imp => {
        if (imp.includes('/repositories/')) {
          serverActionToRepo.push({ file: filePath.replace(process.cwd(), ''), import: imp });
        }
      });
    }
  });
}

console.log("=== UI -> Repository ===");
uiToRepo.forEach(item => console.log(`${item.file}: ${item.import}`));

console.log("\n=== UI -> Service ===");
uiToService.forEach(item => console.log(`${item.file}: ${item.import}`));

console.log("\n=== Server Action -> Repository ===");
serverActionToRepo.forEach(item => console.log(`${item.file}: ${item.import}`));

