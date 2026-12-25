/**
 * MIGRACIÓN RBAC — Paso 8
 * ========================
 * Asigna `rolAplicacion` (RolObrasPro) a todos los usuarios en `usuarios/{uid}`
 * que aún no tienen ese campo. Deriva el valor desde el `rolTenancy` del mapa
 * `organizaciones/{orgId}.members`.
 *
 * Ejecución:
 *   npx ts-node -e "require('dotenv').config({ path: '.env.local' })" scripts/migrate-rbac-roles.ts
 *   npx ts-node scripts/migrate-rbac-roles.ts   (simula; es el modo por defecto)
 *
 * Requisitos:
 *   - FIREBASE_ADMIN_SDK_KEY  → JSON del service account (recomendado)
 *   - O FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL + NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *
 * Seguridad:
 *   - Idempotente: solo escribe si `rolAplicacion` NO existe en el documento
 *   - Batch writes de 450 (margen bajo el límite de 500 de Firestore)
 *   - Sin --apply simula sin escribir (modo por defecto)
 */

import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import { modoEscritura } from "./_guardia";
// ── Init Admin SDK ─────────────────────────────────────────────────────────────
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

  // Application Default Credentials (GCP / emulador)
  initializeApp();
}

initAdmin();

const db = getFirestore();
const auth = getAuth();
// Por defecto SIMULA (EST-16). Para escribir: --apply (o APLICAR=true) + CONFIRMAR_PROYECTO=<id>.
const DRY_RUN = modoEscritura("migrate-rbac-roles").dryRun;

// ── Tipos ──────────────────────────────────────────────────────────────────────
type RolTenancy = "owner" | "editor" | "lector";
type RolAplicacion =
  | "SUPER_ADMIN" | "ADMIN" | "GERENTE_PROYECTO" | "JEFE_TERRENO"
  | "PRESUPUESTADOR" | "RRHH" | "CONTADOR" | "BODEGUERO"
  | "ITO" | "CLIENTE" | "SUBCONTRATISTA";

function deriveRolAplicacion(rolTenancy: RolTenancy): RolAplicacion {
  if (rolTenancy === "owner") return "SUPER_ADMIN";
  if (rolTenancy === "editor") return "ADMIN";
  return "CLIENTE";
}

// ── Helpers ────────────────────────────────────────────────────────────────────
async function commitBatch(
  batch: FirebaseFirestore.WriteBatch,
  count: number,
): Promise<void> {
  if (DRY_RUN) {
    console.log("  [DRY-RUN] Saltando commit de " + count + " escrituras");
    return;
  }
  await batch.commit();
  console.log("  Batch de " + count + " escrituras commiteado");
}

// ── Main ───────────────────────────────────────────────────────────────────────
async function main() {
  console.log("\nIniciando migracion RBAC" + (DRY_RUN ? " (DRY-RUN)" : "") + "...\n");

  const orgsSnap = await db.collection("organizaciones").get();
  console.log("Organizaciones encontradas: " + orgsSnap.docs.length);

  let totalMigrados = 0;
  let totalSkipped = 0;
  let totalErrores = 0;
  const claimsQueue: Array<{
    uid: string;
    organizationId: string;
    rolAplicacion: string;
    rolTenancy: string;
  }> = [];

  for (const orgDoc of orgsSnap.docs) {
    const orgData = orgDoc.data();
    const organizationId = orgDoc.id;
    const members = (orgData.members ?? {}) as Record<string, string>;
    const uids = Object.keys(members);

    if (uids.length === 0) continue;
    console.log("\nOrg: " + organizationId + " (" + uids.length + " miembros)");

    let batch = db.batch();
    let batchCount = 0;

    for (const uid of uids) {
      try {
        const rolTenancyRaw = members[uid];
        const rolTenancy: RolTenancy =
          rolTenancyRaw === "owner" || rolTenancyRaw === "editor" || rolTenancyRaw === "lector"
            ? rolTenancyRaw
            : "lector";

        const userRef = db.collection("usuarios").doc(uid);
        const userSnap = await userRef.get();

        // Idempotente: skip si ya tiene rolAplicacion
        if (userSnap.exists && userSnap.data()?.rolAplicacion) {
          const existing = userSnap.data()?.rolAplicacion as string;
          console.log("  Skip " + uid + " (ya tiene " + existing + ")");
          totalSkipped++;
          continue;
        }

        const rolAplicacion = deriveRolAplicacion(rolTenancy);
        console.log("  " + uid + ": " + rolTenancy + " -> " + rolAplicacion);

        batch.set(
          userRef,
          {
            rolAplicacion,
            organizationId,
            _rbacMigratedAt: new Date().toISOString(),
          },
          { merge: true },
        );
        batchCount++;
        totalMigrados++;
        claimsQueue.push({ uid, organizationId, rolAplicacion, rolTenancy });

        // Commit cada 450 (margen bajo el límite de 500 de Firestore)
        if (batchCount >= 450) {
          await commitBatch(batch, batchCount);
          batch = db.batch();
          batchCount = 0;
        }
      } catch (err) {
        console.error("  Error procesando uid " + uid + ":", err);
        totalErrores++;
      }
    }

    if (batchCount > 0) {
      await commitBatch(batch, batchCount);
    }
  }

  // Refrescar custom claims JWT para cada usuario migrado
  console.log("\nRefrescando custom claims (" + claimsQueue.length + " usuarios)...");
  for (const { uid, organizationId, rolAplicacion, rolTenancy } of claimsQueue) {
    try {
      if (!DRY_RUN) {
        await auth.setCustomUserClaims(uid, {
          organizationId,
          role: rolTenancy,
          rolAplicacion,
        });
      }
      console.log("  " + uid + " -> role=" + rolTenancy + ", rolAplicacion=" + rolAplicacion);
    } catch (err) {
      console.error("  Error actualizando claims de " + uid + ":", err);
      totalErrores++;
    }
  }

  console.log("\nMigracion " + (DRY_RUN ? "(DRY-RUN) " : "") + "completada:");
  console.log("  Migrados:  " + totalMigrados);
  console.log("  Skipped:   " + totalSkipped);
  console.log("  Errores:   " + totalErrores);

  if (totalErrores > 0) {
    console.warn("Hubo errores — el script es idempotente, puedes volver a ejecutar.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Error fatal:", err);
  process.exit(1);
});
