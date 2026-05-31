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

// ── 6. INTEGRACIÓN PLANILLAS ──────────────────────────────────────
console.log("\n📋 INTEGRACIÓN PLANILLAS TÉCNICAS POR ESPECIALIDAD");
console.log(sep);
const memorias = [
  ["src/components/engineering/sanitario/MemoriaSanitaria.tsx", "Sanitario"],
  ["src/components/engineering/gas/MemoriaGas.tsx",             "Gas"],
  ["src/components/engineering/termico/MemoriaTermica.tsx",     "Térmico"],
  ["src/components/engineering/electrico/CuadroCargasSEC.tsx",  "Eléctrico"],
];
memorias.forEach(([file, label]) => {
  if (!exists(file)) {
    console.log(`   ❌ ${label.padEnd(12)} — ARCHIVO FALTA`);
    return;
  }
  const content = fs.readFileSync(path.join(ROOT, file), "utf8");
  const hasPlanilla  = content.includes("PlanillaTecnica");
  const hasTabla     = content.includes("TablaResultados");
  const hasPDF       = content.includes("exportarMemoriaPDF");
  const hasDOCX      = content.includes("exportarMemoriaDOCX");
  const status = hasPlanilla && hasTabla && hasPDF && hasDOCX ? "✅ COMPLETO" : "⚠️  PARCIAL";
  console.log(`   ${status}  ${label.padEnd(12)} Planilla:${hasPlanilla?"✓":"✗"} Tabla:${hasTabla?"✓":"✗"} PDF:${hasPDF?"✓":"✗"} Word:${hasDOCX?"✓":"✗"}`);
});

// ── 7. SEGURIDAD ──────────────────────────────────────────────────
console.log("\n🔒 SEGURIDAD");
console.log(sep);
const authContent = exists("src/contexts/AuthContext.tsx")
  ? fs.readFileSync(path.join(ROOT, "src/contexts/AuthContext.tsx"), "utf8") : "";
const apiContent = exists("src/app/api/ai/route.ts")
  ? fs.readFileSync(path.join(ROOT, "src/app/api/ai/route.ts"), "utf8") : "";
const middlewareContent = exists("src/middleware.ts")
  ? fs.readFileSync(path.join(ROOT, "src/middleware.ts"), "utf8") : "";

console.log(`   ${checkMark(!apiContent.includes("NEXT_PUBLIC_GEMINI_API_KEY"))} API Key sin fallback NEXT_PUBLIC_*`);
console.log(`   ${checkMark(authContent.includes("throw new Error") && authContent.includes("Registro local deshabilitado"))} registerLocalUser lanza error (no guarda contraseñas)`);
console.log(`   ${checkMark(authContent.includes("document.cookie"))} signInAsGuest escribe cookie (compatible con middleware)`);
console.log(`   ${checkMark(middlewareContent.includes("/dashboard"))} middleware.ts protege /dashboard`);
console.log(`   ${warn(middlewareContent.includes("proxy") || middlewareContent.includes("middleware"))} ${middlewareContent.includes("middleware") ? "middleware.ts existe (revisar deprecación → proxy)" : "FALTA middleware.ts"}`);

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
  ["⚠️ ", "Verificar valores DS N°66 gas contra Anexo Técnico oficial (pérdida de carga y velocidad)"],
  ["⚠️ ", "middleware.ts usa convención deprecada — migrar a 'proxy' cuando Next.js lo requiera"],
  ["⚠️ ", "Firebase Auth real no configurada — signInAsGuest usa sesión simulada en cookie/localStorage"],
  ["📋", "Agregar datos reales de proyecto en campos 'ubicacion' y 'propietario' de memorias DOCX"],
  ["📋", "Publicación en Vercel/producción — configurar .env en panel de Vercel"],
  ["📋", "Agregar botones de exportación en páginas de memoria individuales (/memoria route)"],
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
