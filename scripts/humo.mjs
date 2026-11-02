#!/usr/bin/env node
/**
 * OBRAPRO CHILE — Script de Pruebas de Humo (Playwright)
 *
 * Valida estado HTTP 200 y ausencia de errores de consola / excepciones no capturadas
 * en las rutas públicas principales de la plataforma.
 *
 * Uso:
 *   node scripts/humo.mjs [baseUrl]
 *   Ejemplo: node scripts/humo.mjs http://localhost:3000
 */

import { chromium } from "playwright";

const baseUrl = (process.argv[2] || process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

const RUTAS_PUBLICAS = [
  "/",
  "/login",
  "/portal",
  "/privacidad",
  "/terminos",
];

async function ejecutarHumo() {
  console.log(`\n🔍 Iniciando prueba de humo contra: ${baseUrl}`);
  console.log(`Rutas a validar: ${RUTAS_PUBLICAS.join(", ")}\n`);

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  } catch (err) {
    console.error(`❌ Error al inicializar navegador Playwright:`, err);
    process.exit(1);
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });

  const resultados = [];
  let hayErrores = false;

  for (const ruta of RUTAS_PUBLICAS) {
    const url = `${baseUrl}${ruta}`;
    const page = await context.newPage();
    const erroresConsola = [];
    const excepcionesPagina = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        erroresConsola.push(msg.text());
      }
    });

    page.on("pageerror", (err) => {
      excepcionesPagina.push(err.message);
    });

    try {
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 15000,
      });

      const status = response ? response.status() : 0;
      const ok = status >= 200 && status < 400 && erroresConsola.length === 0 && excepcionesPagina.length === 0;

      if (!ok) {
        hayErrores = true;
      }

      resultados.push({
        ruta,
        status,
        erroresConsola,
        excepcionesPagina,
        ok,
      });

      const icon = ok ? "✅" : "❌";
      console.log(`${icon} [${status}] ${ruta} — Consola: ${erroresConsola.length} err, JS: ${excepcionesPagina.length} err`);
      if (erroresConsola.length > 0) {
        console.log(`   ⚠️ Errores de consola:`, erroresConsola.slice(0, 3));
      }
      if (excepcionesPagina.length > 0) {
        console.log(`   ⚠️ Excepciones:`, excepcionesPagina.slice(0, 3));
      }
    } catch (err) {
      hayErrores = true;
      resultados.push({
        ruta,
        status: 0,
        error: err.message,
        ok: false,
      });
      console.log(`❌ [TIMEOUT/FAIL] ${ruta}: ${err.message}`);
    } finally {
      await page.close();
    }
  }

  await browser.close();

  console.log("\n==========================================");
  if (hayErrores) {
    console.error("❌ Falló la prueba de humo. Se detectaron anomalías.");
    process.exit(1);
  } else {
    console.log("✅ Prueba de humo superada: todas las páginas respondieron correctamente sin errores.");
    process.exit(0);
  }
}

ejecutarHumo().catch((err) => {
  console.error("Error fatal en script de humo:", err);
  process.exit(1);
});

