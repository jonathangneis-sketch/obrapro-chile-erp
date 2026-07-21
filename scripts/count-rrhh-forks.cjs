const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const path = require("path");
const fs = require("fs");

const SERVICE_ACCOUNT_PATH =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  path.join(process.cwd(), "scripts", "serviceAccountKey.json");

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error(`❌ No se encontró el service account en: ${SERVICE_ACCOUNT_PATH}`);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf8"));

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();

async function main() {
  console.log("\n🔍 Iniciando diagnóstico de forks en colecciones de RRHH...\n");

  // 1. Trabajadores (Raíz)
  const trabRootSnap = await db.collection("trabajadores").get();
  console.log(`[FORK 1] Colección plana raíz 'trabajadores': ${trabRootSnap.size} documentos`);

  // 2. organizaciones/*/trabajadores
  let trabNestedCount = 0;
  const orgsSnap = await db.collection("organizaciones").get();
  for (const org of orgsSnap.docs) {
    const subSnap = await db.collection("organizaciones").doc(org.id).collection("trabajadores").get();
    trabNestedCount += subSnap.size;
  }
  console.log(`[FORK 1] Subcolecciones 'organizaciones/*/trabajadores': ${trabNestedCount} documentos`);

  console.log("---");

  // 3. liquidaciones (Raíz)
  const liqRootSnap = await db.collection("liquidaciones").get();
  console.log(`[FORK 2] Colección plana raíz 'liquidaciones': ${liqRootSnap.size} documentos`);

  // 4. liquidaciones_sueldo (Raíz)
  const liqSueldoSnap = await db.collection("liquidaciones_sueldo").get();
  console.log(`[FORK 2] Colección plana raíz 'liquidaciones_sueldo': ${liqSueldoSnap.size} documentos\n`);
}

main().catch((err) => {
  console.error("\n❌ Error durante el conteo:", err);
  process.exit(1);
});
