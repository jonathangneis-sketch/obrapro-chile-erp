/**
 * BACKFILL ordenes_compra.empresaId → organizationId
 * ==================================================
 * Contexto: `abastecimientoRepository.ts` escribía y consultaba `ordenes_compra`
 * por el campo `empresaId`, mientras el resto del ERP usa `organizationId` como
 * campo canónico de tenancy (ver DATA_MODEL.md y `esColeccionPlanaConTenancy()`
 * en firestore.rules). Ambos campos son válidos ante las reglas (XOR), pero
 * mantener dos nombres para el mismo concepto es una mina latente: cualquier
 * código nuevo que consulte `ordenes_compra` por `organizationId` (el patrón
 * que usa el resto de la app) no encontraba las OC existentes.
 *
 * Este script AGREGA `organizationId` a los documentos que solo tienen
 * `empresaId` — no borra `empresaId` (lo deja para no romper el fallback de
 * lectura en `ocFromDoc`, ni cualquier código que aún no se haya migrado).
 * El código de la app (jul-2026) ya escribe `organizationId` en las OC nuevas;
 * este script es solo para las OC que ya existían antes de ese cambio.
 *
 * Ejecución:
 *   npx ts-node scripts/backfill-ordenes-compra-organizationId.ts   (simula; es el modo por defecto)
 *   CONFIRMAR_PROYECTO=<id> npx ts-node scripts/backfill-ordenes-compra-organizationId.ts --apply   (ejecuta de verdad)
 *
 * Requisitos (igual que migrate-rbac-roles.ts / backfill-partes-diarios.ts):
 *   - FIREBASE_ADMIN_SDK_KEY → JSON del service account (recomendado), o
 *   - FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL + NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *
 * Seguridad:
 *   - IDEMPOTENTE: solo toca documentos donde falta organizationId.
 *   - NO borra ni modifica empresaId — solo agrega el campo canónico.
 *   - Sin --apply simula e imprime el plan sin tocar la BD (modo por defecto).
 *   - Batch de 400 (margen bajo el límite de 500 de Firestore).
 */

import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { modoEscritura } from "./_guardia";
function initAdmin() {
  if (getApps().length) return;

  const sdkKey = process.env.FIREBASE_ADMIN_SDK_KEY;
  if (sdkKey && sdkKey !== "PENDIENTE") {
    initializeApp({ credential: cert(JSON.parse(sdkKey)) });
    return;
  }

  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (privateKey && clientEmail && projectId) {
    initializeApp({
      credential: cert({
        projectId,
        privateKey: privateKey.replace(/\\n/g, "\n"),
        clientEmail,
      }),
    });
    return;
  }

  initializeApp();
}

initAdmin();

const db = getFirestore();
// Por defecto SIMULA (EST-16). Para escribir: --apply (o APLICAR=true) + CONFIRMAR_PROYECTO=<id>.
const DRY_RUN = modoEscritura("backfill-ordenes-compra-organizationId").dryRun;

async function main() {
  console.log(
    `\n── Backfill ordenes_compra.empresaId → organizationId ${DRY_RUN ? "(DRY RUN)" : "(EJECUCIÓN REAL)"} ──\n`,
  );

  const snap = await db.collection("ordenes_compra").get();

  let total = 0;
  let yaTenian = 0;
  let migrados = 0;
  let sinEmpresaId = 0;
  let batch = db.batch();
  let enBatch = 0;

  for (const docSnap of snap.docs) {
    total++;
    const data = docSnap.data();

    if (data.organizationId) {
      yaTenian++;
      continue;
    }
    if (!data.empresaId) {
      sinEmpresaId++;
      console.warn(`  ⚠ ${docSnap.ref.path} no tiene ni organizationId ni empresaId`);
      continue;
    }

    console.log(
      `  ${DRY_RUN ? "[SIM]" : "[BACKFILL]"} ${docSnap.ref.path}  empresaId=${data.empresaId} → organizationId=${data.empresaId}`,
    );

    if (!DRY_RUN) {
      batch.update(docSnap.ref, { organizationId: data.empresaId });
      enBatch++;
      if (enBatch >= 400) {
        await batch.commit();
        batch = db.batch();
        enBatch = 0;
      }
    }
    migrados++;
  }

  if (!DRY_RUN && enBatch > 0) {
    await batch.commit();
  }

  console.log(
    `\n── Resumen ──\n  Total OC: ${total}\n  Ya tenían organizationId: ${yaTenian}\n  ${DRY_RUN ? "A migrar" : "Migrados"}: ${migrados}\n  Sin empresaId ni organizationId (revisar a mano): ${sinEmpresaId}\n`,
  );
  console.log(
    DRY_RUN
      ? "DRY RUN — no se escribió nada. Corre sin DRY_RUN=true para ejecutar.\n"
      : "Backfill completo.\n",
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Error en el backfill:", err);
    process.exit(1);
  });
