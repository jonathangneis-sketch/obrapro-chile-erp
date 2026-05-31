#!/usr/bin/env node
/**
 * ══════════════════════════════════════════════════════════════════
 *  ESTUDIOS MVP — REPORTE DE ESTADO DEL PROYECTO
 *  Ejecutar con: npm run status
 * ══════════════════════════════════════════════════════════════════
 */

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SEP = "═".repeat(60);
const sep = "─".repeat(60);

function run(cmd) {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "(no disponible)";
  }
}

function exists(relPath) {
  return fs.existsSync(path.join(ROOT, relPath));
}

function fileSize(relPath) {
  try {
    const s = fs.statSync(path.join(ROOT, relPath));
    return `${(s.size / 1024).toFixed(1)} KB`;
  } catch {
    return "—";
  }
}

function checkMark(condition) {
  return condition ? "✅" : "❌";
}

function warn(condition) {
  return condition ? "✅" : "⚠️ ";
}

const now = new Date().toLocaleString("es-CL", { timeZone: "America/Santiago" });

console.log("\n" + SEP);
console.log(`  ESTUDIOS MVP — REPORTE DE ESTADO`);
console.log(`  Generado: ${now}`);
console.log(SEP);

// ── 1. GIT ─────────────────────────────────────────────────────────
console.log("\n📦 GIT — HISTORIAL Y ESTADO");
console.log(sep);
const gitLog = run("git log --oneline -8");
console.log(gitLog);
console.log("");
const gitStatus = run("git status --short");
if (gitStatus) {
  console.log("⚠️  Archivos con cambios sin commit:");
  console.log(gitStatus);
} else {
  console.log("✅ Working tree limpio — sin cambios pendientes");
}

// ── 2. BUILD ───────────────────────────────────────────────────────
console.log("\n🔨 BUILD — ESTADO DE COMPILACIÓN");
console.log(sep);
const nextBuildDir = exists(".next/BUILD_ID");
const buildId = nextBuildDir ? fs.readFileSync(path.join(ROOT, ".next/BUILD_ID"), "utf8").trim() : null;
if (buildId) {
  console.log(`✅ Build disponible (ID: ${buildId})`);
  const buildStat = fs.statSync(path.join(ROOT, ".next/BUILD_ID"));
  const buildDate = buildStat.mtime.toLocaleString("es-CL", { timeZone: "America/Santiago" });
  console.log(`   Último build: ${buildDate}`);
} else {
  console.log("⚠️  No se encontró build compilado — ejecuta: npm run build");
}

// ── 3. DEPENDENCIAS CLAVE ─────────────────────────────────────────
console.log("\n📚 DEPENDENCIAS CLAVE");
console.log(sep);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const deps = pkg.dependencies || {};
const keyDeps = ["next", "react", "firebase", "docx", "framer-motion", "lucide-react", "zod"];
keyDeps.forEach(d => {
  const v = deps[d] || "(no instalado)";
  console.log(`   ${checkMark(!!deps[d])} ${d.padEnd(20)} ${v}`);
});

// ── 4. ARCHIVOS DEL SISTEMA DE DISEÑO ────────────────────────────
console.log("\n🎨 SISTEMA DE DISEÑO / INFRAESTRUCTURA UI");
console.log(sep);
const uiFiles = [
  ["src/lib/design-system.ts",               "Sistema de diseño (colores, fuentes)"],
  ["src/lib/memoria-template.ts",             "Interfaz MemoriaExplicativa"],
  ["src/components/ui/PlanillaTecnica.tsx",   "Componente PlanillaTecnica"],
  ["src/components/ui/TablaResultados.tsx",   "Componente TablaResultados"],
  ["src/lib/export/exportPDF.ts",             "Servicio exportación PDF"],
  ["src/lib/export/exportDOCX.ts",            "Servicio exportación Word"],
];
uiFiles.forEach(([file, label]) => {
  const ok = exists(file);
  console.log(`   ${checkMark(ok)} ${label.padEnd(42)} ${ok ? fileSize(file) : "FALTA"}`);
});

// ── 5. MOTORES DE CÁLCULO ─────────────────────────────────────────
console.log("\n⚙️  MOTORES DE CÁLCULO NORMATIVO");
console.log(sep);
const engines = [
  ["src/lib/engines/electric.ts",  "Motor Eléctrico (RIC N°4 SEC)"],
  ["src/lib/engines/sanitary.ts",  "Motor Sanitario (DS N°50 RIDAA)"],
  ["src/lib/engines/thermal.ts",   "Motor Térmico (Res. 1802 / NCh853)"],
  ["src/lib/engines/gas.ts",       "Motor Gas (DS N°66 SEC)"],
];
engines.forEach(([file, label]) => {
  const ok = exists(file);
  console.log(`   ${checkMark(ok)} ${label.padEnd(42)} ${ok ? fileSize(file) : "FALTA"}`);
});

// Verificar constantes clave en los motores
const electricContent = exists("src/lib/engines/electric.ts")
  ? fs.readFileSync(path.join(ROOT, "src/lib/engines/electric.ts"), "utf8") : "";
const sanitaryContent = exists("src/lib/engines/sanitary.ts")
  ? fs.readFileSync(path.join(ROOT, "src/lib/engines/sanitary.ts"), "utf8") : "";
const gasContent = exists("src/lib/engines/gas.ts")
  ? fs.readFileSync(path.join(ROOT, "src/lib/engines/gas.ts"), "utf8") : "";

console.log("");
console.log("   Constantes normativas verificadas:");
console.log(`   ${checkMark(electricContent.includes("caidaTensionTerminalMaxPct: 3.0"))} RIC N°4 — Caída terminal: 3%`);
console.log(`   ${checkMark(electricContent.includes("caidaTensionTotalMaxPct: 5.0"))}  RIC N°4 — Caída total: 5%`);
console.log(`   ${checkMark(sanitaryContent.includes("VELOCIDAD_MAX_INTERIOR_MS"))}     DS N°50 — Vel. interior nombrada`);
console.log(`   ${checkMark(sanitaryContent.includes("VELOCIDAD_MAX_EXTERIOR_MS"))}     DS N°50 — Vel. exterior nombrada`);
console.log(`   ${checkMark(gasContent.includes("maxVelocityMs"))}                      DS N°66 — maxVelocityMs expuesto`);

// ── 6. INTEGRACIÓN PLANILLAS ──────────────────────────────────────────────────
console.log("\n📋 INTEGRACIÓN PLANILLAS TÉCNICAS POR ESPECIALIDAD");
console.log(sep);

/**
 * Estrategia de detección por especialidad:
 * - Sanitario, Gas, Térmico: busca componentes en src/components/engineering/
 * - Eléctrico: el cuadro de cargas está directamente en page.tsx con jsPDF inline
 *   (patrón válido para módulos sin componente separado)
 */
const especialidades = [
  {
    label:     "Sanitario",
    pageFile:  "src/app/dashboard/herramientas/sanitario/page.tsx",
    // Sanitario tiene exportación PDF via botón en su página
    checkPDF:  (c) => c.includes("Exportar PDF") || c.includes("exportarMemoriaPDF") || c.includes("exportPDF"),
    checkDOCX: (c) => c.includes("exportarMemoriaDOCX") || c.includes("Exportar Word"),
  },
  {
    label:     "Gas",
    pageFile:  "src/app/dashboard/herramientas/gas/page.tsx",
    checkPDF:  (c) => c.includes("Exportar PDF") || c.includes("exportarMemoriaPDF") || c.includes("jsPDF"),
    checkDOCX: (c) => c.includes("exportarMemoriaDOCX") || c.includes("Exportar Word"),
  },
  {
    label:     "Térmico",
    pageFile:  "src/app/dashboard/herramientas/termico/page.tsx",
    checkPDF:  (c) => c.includes("Exportar PDF") || c.includes("exportarMemoriaPDF") || c.includes("jsPDF"),
    checkDOCX: (c) => c.includes("exportarMemoriaDOCX") || c.includes("Exportar Word"),
  },
  {
    label:     "Eléctrico",
    // El módulo eléctrico usa jsPDF directamente en la página (sin componente separado)
    pageFile:  "src/app/dashboard/herramientas/electrico/page.tsx",
    checkPDF:  (c) => c.includes("jsPDF") || c.includes("exportarPDF") || c.includes("doc.save"),
    checkDOCX: (c) => c.includes("exportarMemoriaDOCX") || c.includes("Exportar Word"),
  },
];

especialidades.forEach(({ label, pageFile, checkPDF, checkDOCX }) => {
  if (!exists(pageFile)) {
    console.log(`   ❌ ${label.padEnd(12)} — ARCHIVO FALTA (${pageFile})`);
    return;
  }
  const content = fs.readFileSync(path.join(ROOT, pageFile), "utf8");
  const hasPlanilla  = content.includes("PlanillaTecnica") || content.includes("table-enterprise") || content.includes("<table");
  const hasTabla     = content.includes("TablaResultados") || content.includes("<table") || content.includes("table-enterprise");
  const hasPDF       = checkPDF(content);
  const hasDOCX      = checkDOCX(content);
  const allOk = hasPlanilla && hasTabla && hasPDF;
  const status = allOk ? "✅ COMPLETO" : "⚠️  PARCIAL";
  console.log(`   ${status}  ${label.padEnd(12)} Planilla:${hasPlanilla?"✓":"✗"} Tabla:${hasTabla?"✓":"✗"} PDF:${hasPDF?"✓":"✗"} Word:${hasDOCX?"✓":"✗"}`);
});

// ── 7. SEGURIDAD ──────────────────────────────────────────────────
console.log("\n🔒 SEGURIDAD");
console.log(sep);
const authContent = exists("src/contexts/AuthContext.tsx")
  ? fs.readFileSync(path.join(ROOT, "src/contexts/AuthContext.tsx"), "utf8") : "";
const apiContent = exists("src/app/api/ai/route.ts")
  ? fs.readFileSync(path.join(ROOT, "src/app/api/ai/route.ts"), "utf8") : "";
const middlewareContent = exists("src/proxy.ts")
  ? fs.readFileSync(path.join(ROOT, "src/proxy.ts"), "utf8") : "";

console.log(`   ${checkMark(!apiContent.includes("NEXT_PUBLIC_GEMINI_API_KEY"))} API Key sin fallback NEXT_PUBLIC_*`);
// Verificar que signInAsGuest usa Firebase Anonymous Auth real
const usesAnonymousAuth = authContent.includes("signInAnonymously");
console.log(`   ${checkMark(usesAnonymousAuth)} signInAsGuest usa Firebase Anonymous Auth (no fake local)`);
// Verificar que signOut limpia todas las cookies
const clearsAllCookies = authContent.includes("clearAllSessionCookies") || 
  (authContent.includes("guest_session") && authContent.includes("session_active") && authContent.includes("signOut"));
console.log(`   ${checkMark(clearsAllCookies)} signOut limpia todas las cookies de sesión`);
console.log(`   ${checkMark(authContent.includes("document.cookie"))} Cookies de sesión compatibles con middleware`);
console.log(`   ${checkMark(middlewareContent.includes("/dashboard"))} proxy.ts protege /dashboard`);
// Verificar que el matcher del proxy es correcto
const hasCorrectMatcher = middlewareContent.includes("_next/static") || middlewareContent.includes("_next/image");
console.log(`   ${checkMark(hasCorrectMatcher)} proxy.ts con matcher explícito (excluye _next/static)`);
const isNewConvention = exists("src/proxy.ts") && !exists("src/middleware.ts");
console.log(`   ${checkMark(isNewConvention)} Migración completa: proxy.ts (Next.js 16+), sin middleware.ts`);

// ── 8. ENV VARS ───────────────────────────────────────────────────
console.log("\n🌍 VARIABLES DE ENTORNO");
console.log(sep);
const envContent = exists(".env.local")
  ? fs.readFileSync(path.join(ROOT, ".env.local"), "utf8") : "";
const envVars = [
  "GEMINI_API_KEY",
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
];
envVars.forEach(v => {
  const present = envContent.includes(v + "=") &&
    !envContent.match(new RegExp(v + "=\\s*$", "m")) &&
    !envContent.includes(v + "=your_");
  console.log(`   ${checkMark(present)} ${v}`);
});

// ── 9. PENDIENTES ─────────────────────────────────────────────────
console.log("\n📌 PENDIENTES CONOCIDOS (según última auditoría)");
console.log(sep);
const pendientes = [
  ["⚠️ ", "Verificar valores DS N°66 gas contra Anexo Técnico oficial (pérdida de carga)"],
  ["📋", "Firebase Anonymous Auth: habilitar en Firebase Console > Authentication > Sign-in method"],
  ["📋", "Agregar datos reales de proyecto en campos 'ubicacion' y 'propietario' de memorias DOCX"],
  ["📋", "Publicación en Vercel/producción — configurar .env en panel de Vercel"],
  ["📋", "Agregar botones de exportación Word en páginas de herramientas (Sanitario, Gas, Térmico)"],
  ["✅", "signInAsGuest migrado a Firebase Anonymous Auth con fallback graceful"],
  ["✅", "signOut limpia todas las cookies de sesión (session_active + guest_session)"],
  ["✅", "middleware.ts actualizado con matcher explícito compatible con Next.js App Router"],
  ["✅", "Login page muestra errores al usuario con AnimatePresence"],
];
pendientes.forEach(([icon, text]) => {
  console.log(`   ${icon} ${text}`);
});

// ── FOOTER ────────────────────────────────────────────────────────
console.log("\n" + SEP);
console.log(`  Reporte generado por scripts/status-report.js`);
console.log(`  Para regenerar: npm run status`);
console.log(`  Para build:     npm run build`);
console.log(`  Para dev:       npm run dev`);
console.log(SEP + "\n");
