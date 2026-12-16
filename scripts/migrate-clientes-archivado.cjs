/**
 * migrate-clientes-archivado.cjs
 *
 * Diagnóstico + migración de una sola pasada para crm_clientes.
 *
 * Paso 1: Lee TODOS los documentos de crm_clientes (sin filtro archivado).
 * Paso 2: Imprime un resumen — cuántos tienen el campo, cuántos no.
 * Paso 3: Si hay documentos sin el campo, pregunta confirmación y hace
 *         batch write (max 500 por batch) seteando archivado: false.
 *
 * Uso:
 *   node migrate-clientes-archivado.cjs
 *   node migrate-clientes-archivado.cjs           (por defecto: solo diagnóstico, sin escribir)
 *   node migrate-clientes-archivado.cjs --apply   (escribe de verdad)
 */

const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const path = require("path");
const fs = require("fs");

// ── Config ────────────────────────────────────────────────────────────────────

// Por defecto SIMULA (EST-16): solo escribe con --apply.
const DRY_RUN = !process.argv.includes("--apply");
const BATCH_SIZE = 499; // Firestore max es 500, dejamos 1 de margen

// Reutiliza la service account que ya existe en el proyecto (scripts/serviceAccountKey.json,
// ya cubierta en .gitignore) en vez de pedir generar una nueva. Fallbacks por si
// se prefiere apuntar a otra ruta o usar la variable de entorno estándar.
const SERVICE_ACCOUNT_PATH =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.join(process.cwd(), "scripts", "serviceAccountKey.json");

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error(
    `\n❌ No se encontró el service account en: ${SERVICE_ACCOUNT_PATH}\n` +
    `   Opciones:\n` +
    `   1. Ya debería existir en scripts/serviceAccountKey.json (usada por otros scripts del proyecto)\n` +
    `   2. O setea GOOGLE_APPLICATION_CREDENTIALS=/ruta/al/archivo.json\n\n` +
    `   Importante: cualquier archivo de service account NUNCA debe subirse a git.\n` +
    `   Verificá que esté en .gitignore antes de crear uno nuevo.\n`
  );
  process.exit(1);
}

// ── Inicialización ────────────────────────────────────────────────────────────

const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf8"));

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();

// ── Migración ─────────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🔍 Consultando crm_clientes (sin filtro de archivado)...\n");

  const snapshot = await db.collection("crm_clientes").get();

  if (snapshot.empty) {
    console.log("✅ La colección crm_clientes está vacía — sin datos previos al refactor.");
    console.log("   No se necesita migración. El índice compuesto cubre datos futuros.\n");
    process.exit(0);
  }

  const total = snapshot.size;
  const sinCampo = [];
  const conCampoFalse = [];
  const conCampoTrue = [];

  for (const doc of snapshot.docs) {
    const data = doc.data();
    if (!Object.prototype.hasOwnProperty.call(data, "archivado")) {
      sinCampo.push(doc);
    } else if (data.archivado === true) {
      conCampoTrue.push(doc);
    } else {
      conCampoFalse.push(doc);
    }
  }

  console.log(`📊 Resumen de crm_clientes:`);
  console.log(`   Total documentos:          ${total}`);
  console.log(`   Con archivado = false:     ${conCampoFalse.length}`);
  console.log(`   Con archivado = true:      ${conCampoTrue.length}`);
  console.log(`   SIN campo archivado:       ${sinCampo.length}  ← los que desaparecen del filtro`);

  if (sinCampo.length === 0) {
    console.log("\n✅ Todos los documentos tienen el campo archivado. Sin acción necesaria.\n");
    process.exit(0);
  }

  // Lista los afectados
  console.log("\n📋 Documentos SIN campo archivado:");
  for (const doc of sinCampo) {
    const d = doc.data();
    console.log(`   [${doc.id}] ${d.razonSocial ?? "(sin razonSocial)"} — org: ${d.organizationId ?? "?"}`);
  }

  if (DRY_RUN) {
    console.log("\n⚠️  Simulación: no se escribió nada. Agrega --apply para aplicar la migración.\n");
    process.exit(0);
  }

  // ── Batch write ─────────────────────────────────────────────────────────────

  console.log(`\n✏️  Aplicando migración: seteando archivado = false en ${sinCampo.length} documentos...`);

  let count = 0;
  let batchNum = 1;

  for (let i = 0; i < sinCampo.length; i += BATCH_SIZE) {
    const chunk = sinCampo.slice(i, i + BATCH_SIZE);
    const batch = db.batch();

    for (const doc of chunk) {
      batch.update(doc.ref, {
        archivado: false,
        // No tocamos actualizadoEn — este es un campo de negocio,
        // la migración no es una actualización del usuario.
      });
    }

    await batch.commit();
    count += chunk.length;
    console.log(`   Batch ${batchNum}: ${chunk.length} documentos actualizados (total: ${count}/${sinCampo.length})`);
    batchNum++;
  }

  console.log(`\n✅ Migración completada: ${count} documentos actualizados.`);
  console.log(`   Todos los clientes existentes ahora tienen archivado = false.\n`);
}

main().catch((err) => {
  console.error("\n❌ Error durante la migración:", err);
  process.exit(1);
});
