/**
 * BACKFILL organizaciones/{orgId}/trabajadores/{rut} → trabajadores/{id}
 * =========================================================================
 * Contexto: el commit `8b5b3cc` (04-ago-2026) migró `RRHHRepo.ts` para leer
 * y escribir la colección plana canónica `trabajadores/` (con
 * `organizationId`), dejando de tocar la subcolección legada
 * `organizaciones/{orgId}/trabajadores`. Esa migración citaba
 * `scripts/backfill-users-a-usuarios.ts` como su script de backfill — ERROR:
 * ese script migra identidad de usuario (`users/`→`usuarios/`), no tiene
 * nada que ver con trabajadores. Este es el script real.
 *
 * Hay evidencia de una ventana corta de escritura real en el path anidado
 * (23-jul-2026, entre los commits `a11a3fca` y `0c43d422`, antes de que el
 * CRUD de RRHH se migrara a la colección plana vía RRHHDocumentosRepository).
 * Cualquier trabajador dado de alta en esa ventana solo existe en
 * `organizaciones/{orgId}/trabajadores` y hoy es invisible para:
 *   - El Hub de Asistencia (RRHHRepo.listTrabajadores, ya migrado)
 *   - El marcaje por QR (api/asistencia/qr/[token], migrado en este mismo commit)
 *   - El marcaje directo (api/asistencia/marcar, migrado en este mismo commit)
 *
 * Este script AGREGA (merge, sin pisar) cada doc de la subcolección anidada
 * a `trabajadores/{mismoId}` cuando ese id no existe ya en la colección
 * plana — el id se conserva tal cual (era el RUT en el esquema legado) para
 * no romper ninguna referencia externa. NUNCA borra ni modifica el origen.
 *
 * Ejecución:
 *   npx ts-node scripts/backfill-trabajadores-organizacion-a-plana.ts   (simula; es el modo por defecto)
 *   CONFIRMAR_PROYECTO=<id> npx ts-node scripts/backfill-trabajadores-organizacion-a-plana.ts --apply   (ejecuta de verdad)
 *
 * Requisitos (igual que los demás scripts de backfill de este repo):
 *   - FIREBASE_ADMIN_SDK_KEY → JSON del service account (recomendado), o
 *   - FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL + NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *
 * Seguridad:
 *   - IDEMPOTENTE: solo toca documentos donde falta el destino en trabajadores/.
 *   - NO borra ni modifica organizaciones/{orgId}/trabajadores.
 *   - Inyecta organizationId (derivado del padre en la ruta anidada) si el
 *     doc origen no lo traía ya.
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
const DRY_RUN = modoEscritura("backfill-trabajadores-organizacion-a-plana").dryRun;

async function main() {
  console.log(
    `\n── Backfill organizaciones/{orgId}/trabajadores → trabajadores/ ${DRY_RUN ? "(DRY RUN)" : "(EJECUCIÓN REAL)"} ──\n`,
  );

  // collectionGroup("trabajadores") trae TANTO la colección plana raíz como
  // cualquier subcolección anidada con ese nombre — filtramos por
  // ref.parent.parent (null en la colección raíz, el doc de organización en
  // la anidada) para quedarnos solo con las docs legadas que nos importan.
  const snap = await db.collectionGroup("trabajadores").get();
  const nested = snap.docs.filter((d) => d.ref.parent.parent !== null);

  let total = 0;
  let yaExistian = 0;
  let migrados = 0;
  let batch = db.batch();
  let enBatch = 0;

  for (const docSnap of nested) {
    total++;
    const orgId = docSnap.ref.parent.parent!.id;
    const id = docSnap.id;

    const destino = await db.collection("trabajadores").doc(id).get();
    if (destino.exists) {
      yaExistian++;
      continue;
    }

    console.log(
      `  ${DRY_RUN ? "[SIM]" : "[BACKFILL]"} organizaciones/${orgId}/trabajadores/${id} → trabajadores/${id}`,
    );

    if (!DRY_RUN) {
      const data = docSnap.data();
      batch.set(
        db.collection("trabajadores").doc(id),
        { ...data, organizationId: data.organizationId ?? orgId },
        { merge: true },
      );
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
    `\n── Resumen ──\n  Total en subcolecciones anidadas: ${total}\n  Ya existían en trabajadores/: ${yaExistian}\n  ${DRY_RUN ? "A migrar" : "Migrados"}: ${migrados}\n`,
  );
  console.log(
    DRY_RUN
      ? "DRY RUN — no se escribió nada. Corre sin DRY_RUN=true para ejecutar.\n"
      : "Backfill completo. organizaciones/{orgId}/trabajadores NO se borró.\n",
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Error en el backfill:", err);
    process.exit(1);
  });
