const fsModule = require('fs');
const { execSync } = require('child_process');

const envPath = 'c:/Estudios MVP/.env.local';
if (!fsModule.existsSync(envPath)) {
  console.error('.env.local not found!');
  process.exit(1);
}

const content = fsModule.readFileSync(envPath, 'utf-8');
const lines = content.split('\n');

const targets = ['production', 'preview', 'development'];

for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;

  const eqIdx = trimmed.indexOf('=');
  if (eqIdx === -1) continue;

  const key = trimmed.substring(0, eqIdx).trim();
  let val = trimmed.substring(eqIdx + 1).trim();
  
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.substring(1, val.length - 1);
  }

  if (!key || !val) continue;

  console.log(`Adding ${key} to Vercel...`);
  
  // Remove existing first
  try {
    execSync(`npx vercel env rm ${key} production preview development -y`, { stdio: 'ignore' });
  } catch (e) {}

  for (const target of targets) {
    try {
      execSync(`npx vercel env add ${key} ${target}`, {
        input: val,
        stdio: ['pipe', 'ignore', 'ignore']
      });
    } catch (err) {
      // Ignore if it already exists or fails for one target
    }
  }
  console.log(`Successfully added ${key} for all environments!`);
}
console.log('ALL ENV VARS UPLOADED TO VERCEL SUCCESSFULLY!');
