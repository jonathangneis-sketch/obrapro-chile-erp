/**
 * ─────────────────────────────────────────────────────────────────
 *  ObraPro Chile — Limpieza de Usuarios Anónimos
 *  Script: scripts/limpiar-anonimos.cjs
 * ─────────────────────────────────────────────────────────────────
 */

const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const path = require("path");
const fs = require("fs");

// ── Configuración ──────────────────────────────────────────────
const SERVICE_ACCOUNT_PATH = path.join(__dirname, "serviceAccountKey.json");
// Por defecto SIMULA (EST-16). Borrar de verdad exige --apply y, además,
// CONFIRMAR_PROYECTO=<id del proyecto> (el borrado de usuarios de Auth no se puede deshacer).
const APLICAR = process.argv.includes("--apply");
const DRY_RUN = !APLICAR;
const MAX_BATCH_DELETE = 1000;

// ── Banner ─────────────────────────────────────────────────────
console.log("\n╔════════════════════════════════════════════════════╗");
console.log("║   ObraPro Chile — Limpieza de Usuarios Anónimos   ║");
console.log(`║   Modo: ${DRY_RUN ? "SIMULACIÓN (usa --apply) ⚠️  " : "PRODUCCIÓN — BORRADO REAL ⚠️  "}  ║`);
console.log("╚════════════════════════════════════════════════════╝\n");

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error("❌ ERROR: No se encontró el archivo de credenciales.");
  process.exit(1);
}

const serviceAccount = require(SERVICE_ACCOUNT_PATH);

if (APLICAR && process.env.CONFIRMAR_PROYECTO !== serviceAccount.project_id) {
  console.error(
    `\n✋ Falta confirmar. Esto BORRARÁ usuarios de Auth en el proyecto "${serviceAccount.project_id}".\n` +
      `   Primero corre sin --apply para ver la lista; luego repite con CONFIRMAR_PROYECTO=${serviceAccount.project_id}\n`,
  );
  process.exit(1);
}

const app = initializeApp({
  credential: cert(serviceAccount),
  projectId: serviceAccount.project_id,
});

const auth = getAuth(app);

async function limpiarAnonimos() {
  let pageToken = undefined;
  let totalAnónimos = 0;
  let totalEliminados = 0;
  let totalErrores = 0;
  let batchNumber = 0;

  console.log("🔍 Escaneando usuarios...\n");

  try {
    do {
      const result = await auth.listUsers(1000, pageToken);
      batchNumber++;
      
      const uidsAnonimos = result.users
        .filter((user) => user.providerData.length === 0)
        .map((user) => user.uid);

      if (uidsAnonimos.length > 0) {
        totalAnónimos += uidsAnonimos.length;
        console.log(`📦 Lote #${batchNumber}: ${result.users.length} usuarios encontrados → ${uidsAnonimos.length} anónimos`);

        if (!DRY_RUN) {
          for (let i = 0; i < uidsAnonimos.length; i += MAX_BATCH_DELETE) {
            const batch = uidsAnonimos.slice(i, i + MAX_BATCH_DELETE);
            const deleteResult = await auth.deleteUsers(batch);
            
            totalEliminados += deleteResult.successCount;
            totalErrores += deleteResult.failureCount;

            if (deleteResult.failureCount > 0) {
              console.warn(`   ⚠️  ${deleteResult.failureCount} fallos en este sub-lote:`);
              deleteResult.errors.forEach((err) => {
                console.warn(`      - UID: ${err.index} → ${err.error.message}`);
              });
            }
            
            console.log(`   ✅ Eliminados: ${deleteResult.successCount} / ${batch.length}`);
          }
        } else {
          console.log(`   [DRY-RUN] Se eliminarían ${uidsAnonimos.length} usuarios`);
        }
      } else {
        console.log(`📦 Lote #${batchNumber}: ${result.users.length} usuarios, ninguno anónimo`);
      }

      pageToken = result.pageToken;
    } while (pageToken);

    console.log("\n╔════════════════════════════════════╗");
    console.log("║          RESUMEN FINAL             ║");
    console.log("╠════════════════════════════════════╣");
    console.log(`║ 👤 Anónimos detectados: ${String(totalAnónimos).padStart(10)} ║`);
    if (!DRY_RUN) {
      console.log(`║ ✅ Eliminados OK:       ${String(totalEliminados).padStart(10)} ║`);
      console.log(`║ ❌ Con errores:         ${String(totalErrores).padStart(10)} ║`);
    } else {
      console.log(`║ 🔵 Modo simulación — no se borró nada ║`);
    }
    console.log("╚════════════════════════════════════╝\n");

  } catch (error) {
    console.error("\n❌ Error inesperado:", error.message);
    process.exit(1);
  }
}

limpiarAnonimos()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
