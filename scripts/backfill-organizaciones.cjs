#!/usr/bin/env node
/**
 * OBRAPRO CHILE — Backfill organizationId (Fase 1 · Paso 4)
 *
 * Asigna a cada documento existente en Firestore (proyectos, apus, resources)
 * la organización personal de su userId, creando la org si no existe.
 * Los documentos sin userId se marcan con { huerfano: true }.
 *
 * USO (EST-16: sin --apply NO hace nada, porque este script escribe en cada paso):
 *   node scripts/backfill-organizaciones.cjs --apply
 *
 * PREREQUISITOS:
 *   - GOOGLE_APPLICATION_CREDENTIALS apuntando a una service account
 *     con permisos de lectura/escritura sobre Firestore del proyecto.
 *   - O: firebase login + firebase use <project>
 *
 * SEGURO: idempotente — documentos que ya tienen organizationId se saltan.
 */

const admin = require("firebase-admin");

if (!process.argv.includes("--apply")) {
  console.log(
    "Este script ESCRIBE en Firestore y no tiene modo simulación.\n" +
      "Si de verdad quieres ejecutarlo (con respaldo hecho): node scripts/backfill-organizaciones.cjs --apply",
  );
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Init Firebase Admin
// ---------------------------------------------------------------------------
if (!admin.apps.length) {
  admin.initializeApp({
    // Si GOOGLE_APPLICATION_CREDENTIALS está seteada, se usa automáticamente.
    // Alternativa: credential: admin.credential.cert(require("./service-account.json"))
  });
}
const db = admin.firestore();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** ID de organización personal para un uid dado — idéntico a orgPersonalId en types/organizacion.ts */
const orgPersonalId = (uid) => `org_${uid}`;

/**
 * Crea (o confirma existencia de) una organización personal para el uid dado.
 */
async function garantizarOrganizacion(uid, batch) {
  const orgId = orgPersonalId(uid);
  const orgRef = db.collection("organizaciones").doc(orgId);
  const snap = await orgRef.get();
  if (!snap.exists) {
    batch.set(orgRef, {
      id: orgId,
      nombre: `Organización de ${uid}`,
      members: { [uid]: "owner" },
      creadoEn: new Date().toISOString(),
      creadoPor: uid,
      _backfill: true,
    });
    console.log(`  [CREAR] organizaciones/${orgId}`);
  }
  return orgId;
}

// ---------------------------------------------------------------------------
// Backfill proyectos
// ---------------------------------------------------------------------------

async function backfillProyectos() {
  console.log("\n📁 Procesando colección: proyectos ...");
  const snap = await db.collection("proyectos").get();
  let procesados = 0, saltados = 0, huerfanos = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data();

    // Ya tiene organizationId → saltar
    if (data.organizationId) { saltados++; continue; }

    const batch = db.batch();
    const ref = docSnap.ref;

    if (data.userId) {
      const orgId = await garantizarOrganizacion(data.userId, batch);
      batch.update(ref, {
        organizationId: orgId,
        _backfillAt: new Date().toISOString(),
      });
      console.log(`  [OK] proyectos/${docSnap.id} → ${orgId}`);
      procesados++;
    } else {
      // Sin userId — marcar huérfano
      batch.update(ref, { huerfano: true, _backfillAt: new Date().toISOString() });
      console.warn(`  [HUÉRFANO] proyectos/${docSnap.id} (sin userId)`);
      huerfanos++;
    }

    await batch.commit();
  }

  console.log(`  → Procesados: ${procesados} | Saltados (ya OK): ${saltados} | Huérfanos: ${huerfanos}`);
  return { procesados, saltados, huerfanos };
}

// ---------------------------------------------------------------------------
// Backfill apus (tenantId → organizationId)
// ---------------------------------------------------------------------------

async function backfillApus() {
  console.log("\n🔧 Procesando colección: apus ...");
  const snap = await db.collection("apus").get();
  let procesados = 0, saltados = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data();

    // Ya migrado si organizationId es una org_ (no un uid raw)
    if (data.organizationId && data.organizationId.startsWith("org_")) { saltados++; continue; }

    const uid = data.tenantId || data.organizationId;
    if (!uid) {
      console.warn(`  [HUÉRFANO] apus/${docSnap.id} sin tenantId ni organizationId`);
      continue;
    }

    const orgId = orgPersonalId(uid);
    const batch = db.batch();
    await garantizarOrganizacion(uid, batch);
    batch.update(docSnap.ref, {
      organizationId: orgId,
      tenantId: orgId, // mantener campo para compatibilidad temporal
      _backfillAt: new Date().toISOString(),
    });
    await batch.commit();
    console.log(`  [OK] apus/${docSnap.id} → ${orgId}`);
    procesados++;
  }

  console.log(`  → Procesados: ${procesados} | Saltados: ${saltados}`);
  return { procesados, saltados };
}

// ---------------------------------------------------------------------------
// Backfill resources
// ---------------------------------------------------------------------------

async function backfillResources() {
  console.log("\n📦 Procesando colección: resources ...");
  const snap = await db.collection("resources").get();
  let procesados = 0, saltados = 0;

  for (const docSnap of snap.docs) {
    const data = docSnap.data();
    if (data.organizationId && data.organizationId.startsWith("org_")) { saltados++; continue; }

    const uid = data.tenantId || data.organizationId;
    if (!uid) { console.warn(`  [HUÉRFANO] resources/${docSnap.id}`); continue; }

    const orgId = orgPersonalId(uid);
    const batch = db.batch();
    await garantizarOrganizacion(uid, batch);
    batch.update(docSnap.ref, {
      organizationId: orgId,
      tenantId: orgId,
      _backfillAt: new Date().toISOString(),
    });
    await batch.commit();
    console.log(`  [OK] resources/${docSnap.id} → ${orgId}`);
    procesados++;
  }

  console.log(`  → Procesados: ${procesados} | Saltados: ${saltados}`);
  return { procesados, saltados };
}

// ---------------------------------------------------------------------------
// Verificación final
// ---------------------------------------------------------------------------

async function verificar() {
  console.log("\n🔍 Verificación final ...");
  const snap = await db.collection("proyectos").get();
  const sinOrg = snap.docs.filter(d => !d.data().organizationId && !d.data().huerfano);
  console.log(`  proyectos sin organizationId: ${sinOrg.length}`);
  if (sinOrg.length > 0) {
    sinOrg.forEach(d => console.warn(`    ⚠️  ${d.id}`));
  }
  return sinOrg.length;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log("🚀 ObraPro — Backfill organizationId (Fase 1 · Paso 4)");
  console.log("=".repeat(60));

  try {
    await backfillProyectos();
    await backfillApus();
    await backfillResources();
    const pendientes = await verificar();

    console.log("\n" + "=".repeat(60));
    if (pendientes === 0) {
      console.log("✅ Backfill completado — proyectos sin organizationId: 0");
    } else {
      console.error(`❌ Quedan ${pendientes} proyectos sin organizationId — revisar manualmente`);
      process.exit(1);
    }
  } catch (err) {
    console.error("💥 Error durante backfill:", err);
    process.exit(1);
  }
}

main();
