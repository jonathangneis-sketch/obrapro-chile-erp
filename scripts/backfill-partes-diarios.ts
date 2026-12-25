/**
 * MIGRACIÓN obras/ → proyectos/ — Paso 2: Backfill de Partes Diarios
 * ==================================================================
 * Copia los partes diarios del hogar LEGADO
 *   obras/{empresaId}/proyectos/{proyectoId}/partes_diarios/{fecha}
 * al hogar CANÓNICO
 *   proyectos/{proyectoId}/partes_diarios/{fecha}
 *
 * Contexto: desde el 21-jul-2026 parteDiarioService escribe en AMBOS paths
 * (doble escritura, Paso 1). Este script trae los partes HISTÓRICOS que solo
 * existen en obras/. Tras verificar conteos, el Paso 3 retira el write legado.
 *
 * Ejecución:
 *   npx ts-node scripts/backfill-partes-diarios.ts   (simula; es el modo por defecto)
 *   CONFIRMAR_PROYECTO=<id> npx ts-node scripts/backfill-partes-diarios.ts --apply   (ejecuta de verdad)
 *
 * Requisitos (igual que migrate-rbac-roles.ts):
 *   - FIREBASE_ADMIN_SDK_KEY  → JSON del service account (recomendado), o
 *   - FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL + NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *
 * Seguridad:
 *   - IDEMPOTENTE: usa merge; correrlo N veces deja el mismo resultado.
 *   - NO borra nada del path legado (eso es el Paso 3, manual y revisado).
 *   - Sin --apply simula e imprime el plan sin tocar la BD (modo por defecto).
 *   - Batch de 400 (margen bajo el límite de 500 de Firestore).
 */

import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { modoEscritura } from "./_guardia";
// ── Init Admin SDK ──────────────────────────────────────────────────────────────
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
// Por defecto SIMULA (EST-16). Para escribir: --apply (o APLICAR=true) + CONFIRMAR_PROYECTO=<id>.
const DRY_RUN = modoEscritura("backfill-partes-diarios").dryRun;

/**
 * Extrae {proyectoId, docId} de una ruta legada
 * obras/{empresaId}/proyectos/{proyectoId}/partes_diarios/{docId}.
 * Devuelve null si la ruta no calza con ese patrón exacto.
 */
function parseLegacyPath(
  path: string,
): { proyectoId: string; docId: string } | null {
  const segs = path.split("/");
  // ["obras", empresaId, "proyectos", proyectoId, "partes_diarios", docId]
  if (
    segs.length === 6 &&
    segs[0] === "obras" &&
    segs[2] === "proyectos" &&
    segs[4] === "partes_diarios"
  ) {
    return { proyectoId: segs[3], docId: segs[5] };
  }
  return null;
}

async function main() {
  console.log(
    `\n── Backfill Partes Diarios obras/ → proyectos/ ${DRY_RUN ? "(DRY RUN)" : "(EJECUCIÓN REAL)"} ──\n`,
  );

  // collectionGroup trae TODOS los docs de cualquier subcolección "partes_diarios"
  // (tanto obras/ como proyectos/). Filtramos solo los del path legado.
  const snap = await db.collectionGroup("partes_diarios").get();

  let candidatos = 0;
  let copiados = 0;
  let yaExistian = 0;
  let batch = db.batch();
  let enBatch = 0;

  for (const docSnap of snap.docs) {
    const parsed = parseLegacyPath(docSnap.ref.path);
    if (!parsed) continue; // no es del path legado (o ya es canónico)
    candidatos++;

    const destRef = db.doc(
      `proyectos/${parsed.proyectoId}/partes_diarios/${parsed.docId}`,
    );

    const destSnap = await destRef.get();
    if (destSnap.exists) {
      yaExistian++;
      continue; // idempotencia: ya migrado
    }

    console.log(
      `  ${DRY_RUN ? "[SIM]" : "[COPIA]"} ${docSnap.ref.path}  →  ${destRef.path}`,
    );

    if (!DRY_RUN) {
      batch.set(destRef, docSnap.data(), { merge: true });
      enBatch++;
      copiados++;
      if (enBatch >= 400) {
        await batch.commit();
        batch = db.batch();
        enBatch = 0;
      }
    } else {
      copiados++;
    }
  }

  if (!DRY_RUN && enBatch > 0) {
    await batch.commit();
  }

  console.log(
    `\n── Resumen ──\n  Partes en path legado: ${candidatos}\n  Ya existían en canónico: ${yaExistian}\n  ${DRY_RUN ? "A copiar" : "Copiados"}: ${copiados}\n`,
  );
  console.log(
    DRY_RUN
      ? "DRY RUN — no se escribió nada. Corre sin DRY_RUN=true para ejecutar.\n"
      : "Backfill completo. Verifica conteos antes del Paso 3 (retirar write legado).\n",
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Error en el backfill:", err);
    process.exit(1);
  });
