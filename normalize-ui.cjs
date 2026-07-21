const fs = require('fs');
const path = require('path');

const dir = 'c:/Estudios MVP/src/app/dashboard';

const classReplacements = {
  "bg-zinc-950": "bg-transparent",
  "bg-zinc-900": "bg-[var(--bg-surface)]",
  "bg-zinc-800": "bg-[var(--bg-elevated)]",
  "dark:bg-zinc-900": "dark:bg-[var(--bg-surface)]",
  "dark:bg-zinc-800": "dark:bg-[var(--bg-elevated)]",
  "border-zinc-800": "border-[var(--border-default)]",
  "border-zinc-700": "border-[var(--border-strong)]",
  "dark:border-zinc-800": "dark:border-[var(--border-default)]",
  "text-zinc-50": "text-[var(--text-primary)]",
  "text-zinc-100": "text-[var(--text-primary)]",
  "text-zinc-200": "text-[var(--text-primary)]",
  "text-zinc-300": "text-[var(--text-secondary)]",
  "text-zinc-400": "text-[var(--text-secondary)]",
  "text-zinc-500": "text-[var(--text-muted)]",
  "text-zinc-600": "text-[var(--text-muted)]",
  "text-zinc-800": "text-[var(--text-primary)]",
  "text-zinc-900": "text-[var(--text-primary)]",
  "dark:text-zinc-100": "dark:text-[var(--text-primary)]",
  "dark:text-zinc-400": "dark:text-[var(--text-secondary)]",
  "hover:bg-zinc-800": "hover:bg-[var(--bg-elevated)]",
  "hover:text-zinc-200": "hover:text-[var(--text-primary)]",
  "bg-blue-600/10": "bg-[var(--primary-glow)]",
  "text-blue-500": "text-[var(--primary)]",
  "border-blue-500": "border-[var(--border-focus)]",
  "focus:border-blue-500": "focus:border-[var(--border-focus)]",
  "focus:ring-blue-500/20": "focus:ring-[var(--primary-glow)]",
  // Additional text colors from classic themes
  "text-zinc-800": "text-[var(--text-primary)]",
  "text-zinc-900": "text-[var(--text-primary)]"
};

function processDirectory(directory) {
  const files = fs.readdirSync(directory);
  
  for (const file of files) {
    const fullPath = path.join(directory, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (file === 'page.tsx') {
      let content = fs.readFileSync(fullPath, 'utf8');
      let originalContent = content;
      
      // 1. Replace tailwind classes
      for (const [oldClass, newClass] of Object.entries(classReplacements)) {
        // Safe regex escaping
        const safeOldClass = oldClass.replace(/\//g, '\\/');
        // Replace with boundaries, handling colon characters correctly
        // Since : is not a word boundary, we just match the literal string when appropriate
        const regex = new RegExp(`(?<=\\s|["'\`])${safeOldClass}(?=\\s|["'\`])`, 'g');
        content = content.replace(regex, newClass);
      }
      
      // 2. Replace root background inline style
      content = content.replace(/background:\s*["']var\(--bg-base\)["'],\s*minHeight:\s*["']100vh["']/g, 'background: "transparent", minHeight: "100vh"');
      content = content.replace(/minHeight:\s*["']100vh["'],\s*background:\s*["']var\(--bg-base\)["']/g, 'minHeight: "100vh", background: "transparent"');
      
      // Replace padding-specific ones
      content = content.replace(/padding:\s*(?:"24px"|24),\s*background:\s*["']var\(--bg-base\)["']/g, 'padding: 24, background: "transparent"');
      content = content.replace(/padding:\s*(?:"32px"|32),\s*background:\s*["']var\(--bg-base\)["']/g, 'padding: 32, background: "transparent"');
      content = content.replace(/padding:\s*["']24px 32px["'],\s*background:\s*["']var\(--bg-base\)["']/g, 'padding: "24px 32px", background: "transparent"');
      
      // Catch remaining minHeight + background cases
      content = content.replace(/minHeight:\s*["']100vh["']\s*}\}\s*style=\{\{\s*background:\s*["']var\(--bg-base\)["']/g, 'minHeight: "100vh" }}\nstyle={{ background: "transparent"');
      
      // Just a catch all for min-h-screen with var(--bg-base) class
      content = content.replace(/className=(["'].*?min-h-screen.*?["'])[\s\S]*?style=\{\{.*?background:\s*["']var\(--bg-base\)["'].*?\}\}/g, (match) => {
        return match.replace(/background:\s*["']var\(--bg-base\)["']/, 'background: "transparent"');
      });

      // Special case for Nuevo page where it has `min-h-screen bg-zinc-950`
      // already caught by the class replacements, but we also want to catch `min-h-screen` combined with `bg-[var(--bg-base)]`
      content = content.replace(/bg-\[var\(--bg-base\)\]/g, 'bg-transparent');

      if (content !== originalContent) {
        fs.writeFileSync(fullPath, content, 'utf8');
        console.log(`Updated ${fullPath}`);
      }
    }
  }
}

processDirectory(dir);
console.log("Done normalizing UI.");
