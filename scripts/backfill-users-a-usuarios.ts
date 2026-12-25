/**
 * BACKFILL users/{uid} → usuarios/{uid}
 * ======================================
 * Contexto: split-brain de identidad detectado en la auditoría de ago-2026.
 * `AuthContext.tsx` prefiere leer `usuarios/{uid}` (hogar canónico en
 * español) con fallback a `users/{uid}` (hogar legado en inglés), pero hasta
 * este mismo commit varios sitios de escritura (AuthRepository al registrar
 * un usuario nuevo, onboarding, ProfileSettingsModal, persistTheme) seguían
 * escribiendo solo en `users/`. Ya corregido el código de la app — este
 * script es para los usuarios que se registraron ANTES de ese fix y cuyo
 * único documento vive en `users/`.
 *
 * Este script AGREGA (merge) el documento completo de `users/{uid}` a
 * `usuarios/{uid}` cuando este último no existe — no toca `usuarios/{uid}`
 * si ya existe (evita pisar datos más nuevos), y NUNCA borra ni modifica
 * `users/{uid}` (el fallback de lectura sigue vivo hasta que se verifique
 * el backfill y se decida limpiarlo — paso 3, no incluido aquí).
 *
 * Ejecución:
 *   npx ts-node scripts/backfill-users-a-usuarios.ts   (simula; es el modo por defecto)
 *   CONFIRMAR_PROYECTO=<id> npx ts-node scripts/backfill-users-a-usuarios.ts --apply   (ejecuta de verdad)
 *
 * Requisitos (igual que los demás scripts de backfill de este repo):
 *   - FIREBASE_ADMIN_SDK_KEY → JSON del service account (recomendado), o
 *   - FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL + NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *
 * Seguridad:
 *   - IDEMPOTENTE: solo toca documentos donde falta usuarios/{uid}.
 *   - NO borra users/{uid} — solo copia hacia el destino canónico.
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
const DRY_RUN = modoEscritura("backfill-users-a-usuarios").dryRun;

async function main() {
  console.log(
    `\n── Backfill users/{uid} → usuarios/{uid} ${DRY_RUN ? "(DRY RUN)" : "(EJECUCIÓN REAL)"} ──\n`,
  );

  const snap = await db.collection("users").get();

  let total = 0;
  let yaExistian = 0;
  let migrados = 0;
  let batch = db.batch();
  let enBatch = 0;

  for (const docSnap of snap.docs) {
    total++;
    const uid = docSnap.id;

    const destino = await db.collection("usuarios").doc(uid).get();
    if (destino.exists) {
      yaExistian++;
      continue;
    }

    console.log(
      `  ${DRY_RUN ? "[SIM]" : "[BACKFILL]"} users/${uid} → usuarios/${uid}`,
    );

    if (!DRY_RUN) {
      batch.set(db.collection("usuarios").doc(uid), docSnap.data(), {
        merge: true,
      });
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
    `\n── Resumen ──\n  Total en users/: ${total}\n  Ya existían en usuarios/: ${yaExistian}\n  ${DRY_RUN ? "A migrar" : "Migrados"}: ${migrados}\n`,
  );
  console.log(
    DRY_RUN
      ? "DRY RUN — no se escribió nada. Corre sin DRY_RUN=true para ejecutar.\n"
      : "Backfill completo. users/ NO se borró — queda como fallback hasta verificar y hacer la limpieza (paso 3, aparte).\n",
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Error en el backfill:", err);
    process.exit(1);
  });
