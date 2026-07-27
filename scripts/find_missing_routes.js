const fs = require('fs');
const path = require('path');

const sidebarContent = fs.readFileSync('src/components/kernel/Sidebar.tsx', 'utf8');
const dashboardContent = fs.readFileSync('src/app/dashboard/proyectos/page.tsx', 'utf8');

const regex = /href:\s*["']([^"']+)["']/g;
const regex2 = /href=["']([^"']+)["']/g;

const allLinks = new Set();

let m;
while ((m = regex.exec(sidebarContent)) !== null) {
  if (m[1].startsWith('/dashboard')) allLinks.add(m[1]);
}
while ((m = regex2.exec(sidebarContent)) !== null) {
  if (m[1].startsWith('/dashboard')) allLinks.add(m[1]);
}
while ((m = regex.exec(dashboardContent)) !== null) {
  if (m[1].startsWith('/dashboard')) allLinks.add(m[1]);
}
while ((m = regex2.exec(dashboardContent)) !== null) {
  if (m[1].startsWith('/dashboard')) allLinks.add(m[1]);
}

const missing = [];
for (const link of allLinks) {
  const dirPath = path.join('src', 'app', link);
  const filePath = path.join(dirPath, 'page.tsx');
  
  if (!fs.existsSync(filePath)) {
    missing.push({ link, dirPath, filePath });
  }
}

// Generate files for missing routes
for (const item of missing) {
  const title = item.link.split('/').pop().toUpperCase().replace(/-/g, ' ');
  const content = `"use client";\n\nimport PlaceholderPage from "@/components/ui/PlaceholderPage";\n\nexport default function Page() {\n  return <PlaceholderPage title="MÓDULO ${title}" />;\n}\n`;
  
  if (!fs.existsSync(item.dirPath)) {
    fs.mkdirSync(item.dirPath, { recursive: true });
  }
  
  fs.writeFileSync(item.filePath, content, 'utf8');
  console.log(`Created placeholder for ${item.link}`);
}
