#!/usr/bin/env node
/**
 * ObraPro Chile — Migración: asignar propietario a proyectos legacy
 * ============================================================================
 * Los docs de `proyectos` sin `userId` son ilegibles bajo firestore.rules
 * (owner-only read). Este script asigna `userId` y `tenantId` a los docs
 * que no lo tengan.
 *
 * Requisitos (una sola vez):
 *   npm i -D firebase-admin
 *   set GOOGLE_APPLICATION_CREDENTIALS=C:\ruta\serviceAccount.json
 *   (Firebase Console → Configuración → Cuentas de servicio → Generar clave)
 *
 * Uso:
 *   node scripts/migrate-project-owner.cjs --uid <UID_DEL_DUEÑO>           # dry-run (no escribe)
 *   node scripts/migrate-project-owner.cjs --uid <UID_DEL_DUEÑO> --apply   # ejecuta
 *
 * También audita docs cuyo userId sea "anonymous" (huérfanos del bug
 * corregido en nuevo/page.tsx) y los reasigna al uid indicado.
 */

const args = process.argv.slice(2);
const getArg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const APPLY = args.includes("--apply");
const TARGET_UID = getArg("uid");

if (!TARGET_UID) {
  console.error("ERROR: falta --uid <UID_DEL_DUEÑO>. Obtén el uid en Firebase Console → Authentication.");
  process.exit(1);
}

async function main() {
  let admin;
  try {
    admin = require("firebase-admin");
  } catch {
    console.error("ERROR: firebase-admin no instalado. Ejecuta: npm i -D firebase-admin");
    process.exit(1);
  }

  admin.initializeApp(); // usa GOOGLE_APPLICATION_CREDENTIALS
  const db = admin.firestore();

  const snap = await db.collection("proyectos").get();
  console.log(`Proyectos totales: ${snap.size}`);

  const pendientes = snap.docs.filter((d) => {
    const data = d.data();
    return !data.userId || data.userId === "anonymous";
  });

  if (pendientes.length === 0) {
    console.log("✔ Nada que migrar: todos los proyectos tienen userId válido.");
    return;
  }

  console.log(`Docs a migrar (${pendientes.length}):`);
  for (const d of pendientes) {
    console.log(`  - ${d.id}  nombre="${d.data().nombre ?? "(sin nombre)"}"  userId=${JSON.stringify(d.data().userId)}`);
  }

  if (!APPLY) {
    console.log("\nDRY-RUN: no se escribió nada. Agrega --apply para ejecutar.");
    return;
  }

  // Firestore admite máx. 500 ops por batch
  const BATCH_SIZE = 400;
  for (let i = 0; i < pendientes.length; i += BATCH_SIZE) {
    const batch = db.batch();
    for (const d of pendientes.slice(i, i + BATCH_SIZE)) {
      batch.update(d.ref, {
        userId: TARGET_UID,
        tenantId: TARGET_UID,
        migradoEn: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    console.log(`✔ Batch ${Math.floor(i / BATCH_SIZE) + 1} aplicado.`);
  }
  console.log(`✔ Migración completa: ${pendientes.length} proyectos asignados a ${TARGET_UID}.`);
}

main().catch((err) => {
  console.error("ERROR en migración:", err);
  process.exit(1);
});
