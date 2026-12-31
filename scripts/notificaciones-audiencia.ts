/**
 * Completa `audiencia` y `expiraEn` en las notificaciones creadas antes del
 * 30-dic-2026 (lanzamiento a escala).
 *
 * Para qué: la campana ahora pide a Firestore solo las notificaciones dirigidas
 * a cada usuario con `audiencia array-contains-any` (antes revisaba hasta 500
 * por usuario y por minuto). Las notificaciones antiguas no tienen el campo
 * `audiencia`, así que no aparecerían en la campana hasta correr este script.
 * También les pone `expiraEn` (creadaEn + 90 días) para que la política TTL de
 * Firestore las borre solas.
 *
 * Seguridad:
 *   - Simula por defecto. Para escribir: `--apply` y CONFIRMAR_PROYECTO=<id>.
 *   - IDEMPOTENTE: solo toca documentos que aún no tienen `audiencia`.
 *   - No borra nada ni cambia título, cuerpo, audiencia por rol/uid ni leídas.
 *   - Imprime solo conteos, sin contenido de las notificaciones.
 *
 * Uso (desde la carpeta del proyecto, con las credenciales de .env.local):
 *   npx tsx scripts/notificaciones-audiencia.ts                (simula)
 *   CONFIRMAR_PROYECTO=<id> npx tsx scripts/notificaciones-audiencia.ts --apply
 * En PowerShell:
 *   $env:CONFIRMAR_PROYECTO="<id>"; npx tsx scripts/notificaciones-audiencia.ts --apply
 */
import * as dotenv from "dotenv";
import * as path from "path";
import type { QueryDocumentSnapshot } from "firebase-admin/firestore";
import { modoEscritura } from "./_guardia";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const POR_PAGINA = 400;

async function main() {
  const { aplicar } = modoEscritura("completar audiencia y expiraEn en notificaciones");
  const { adminDb } = await import("../src/lib/firebaseAdmin");
  const { clavesAudiencia, DIAS_VIDA_NOTIFICACION, COLECCION_NOTIFICACIONES } = await import(
    "../src/lib/services/notificaciones/notificar"
  );
  const { FieldPath, Timestamp } = await import("firebase-admin/firestore");

  const db = adminDb();
  let revisadas = 0;
  let pendientes = 0;
  let escritas = 0;
  let ultimo: QueryDocumentSnapshot | undefined;

  for (;;) {
    const pagina = db.collection(COLECCION_NOTIFICACIONES).orderBy(FieldPath.documentId()).limit(POR_PAGINA);
    const snap = await (ultimo ? pagina.startAfter(ultimo) : pagina).get();
    if (snap.empty) break;
    const batch = db.batch();
    let enLote = 0;
    for (const doc of snap.docs) {
      revisadas++;
      const d = doc.data() as {
        audiencia?: unknown;
        audienciaRoles?: string[];
        audienciaUids?: string[];
        creadaEn?: string;
      };
      if (Array.isArray(d.audiencia)) continue;
      pendientes++;
      const creada = Date.parse(d.creadaEn ?? "");
      const desde = Number.isFinite(creada) ? creada : Date.now();
      batch.update(doc.ref, {
        audiencia: clavesAudiencia(d.audienciaRoles ?? [], d.audienciaUids ?? []),
        expiraEn: Timestamp.fromMillis(desde + DIAS_VIDA_NOTIFICACION * 86_400_000),
      });
      enLote++;
    }
    if (aplicar && enLote > 0) {
      await batch.commit();
      escritas += enLote;
    }
    ultimo = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < POR_PAGINA) break;
  }

  console.log(`  Notificaciones revisadas: ${revisadas}`);
  console.log(`  Sin el campo audiencia:   ${pendientes}`);
  console.log(aplicar ? `  Actualizadas:             ${escritas}` : "  (simulación: no se escribió nada)");
}

main().catch((e) => {
  console.error("Falló el script:", e instanceof Error ? e.message : e);
  process.exit(1);
});
