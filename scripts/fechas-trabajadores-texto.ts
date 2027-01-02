/**
 * Convierte a fecha (Timestamp) las fechas de trabajadores que quedaron
 * guardadas como TEXTO (auditoría del 1-ene-2027, hallazgo P0 n.º 2).
 *
 * Para qué: hasta ene-2027, editar un trabajador guardaba `fechaIngreso` y
 * `fechaNacimiento` como texto ("2024-03-01T00:00:00"). La app ya las lee de
 * ambas formas y la edición nueva guarda fechas reales, pero conviene dejar los
 * datos parejos: otros reportes y exportaciones esperan un Timestamp.
 *
 * Seguridad:
 *   - Simula por defecto. Para escribir: `--apply` y CONFIRMAR_PROYECTO=<id>.
 *   - IDEMPOTENTE: solo toca campos que hoy son texto con una fecha válida.
 *   - Un texto que no es una fecha real se deja como está y se cuenta aparte.
 *   - No borra nada ni toca otros campos. Imprime solo conteos, sin nombres ni RUT.
 *
 * Uso (desde la carpeta del proyecto, con las credenciales de .env.local):
 *   npx tsx scripts/fechas-trabajadores-texto.ts                (simula)
 *   CONFIRMAR_PROYECTO=<id> npx tsx scripts/fechas-trabajadores-texto.ts --apply
 * En PowerShell:
 *   $env:CONFIRMAR_PROYECTO="<id>"; npx tsx scripts/fechas-trabajadores-texto.ts --apply
 */
import * as dotenv from "dotenv";
import * as path from "path";
import type { QueryDocumentSnapshot } from "firebase-admin/firestore";
import { modoEscritura } from "./_guardia";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const POR_PAGINA = 400;
const CAMPOS = ["fechaIngreso", "fechaNacimiento"] as const;

async function main() {
  const { aplicar } = modoEscritura("convertir a fecha las fechas de trabajadores guardadas como texto");
  const { adminDb } = await import("../src/lib/firebaseAdmin");
  const { fechaCalendarioDe } = await import("../src/lib/domain/rrhh/edicionTrabajador");
  const { FieldPath, Timestamp } = await import("firebase-admin/firestore");

  const db = adminDb();
  let revisados = 0;
  let conTexto = 0;
  let invalidos = 0;
  let escritos = 0;
  let ultimo: QueryDocumentSnapshot | undefined;

  for (;;) {
    const pagina = db.collection("trabajadores").orderBy(FieldPath.documentId()).limit(POR_PAGINA);
    const snap = await (ultimo ? pagina.startAfter(ultimo) : pagina).get();
    if (snap.empty) break;
    const batch = db.batch();
    let enLote = 0;
    for (const doc of snap.docs) {
      revisados++;
      const d = doc.data();
      const cambios: Record<string, unknown> = {};
      for (const campo of CAMPOS) {
        const valor = d[campo];
        if (typeof valor !== "string") continue;
        const fecha = fechaCalendarioDe(valor);
        if (fecha) cambios[campo] = Timestamp.fromDate(fecha);
        else invalidos++;
      }
      if (Object.keys(cambios).length === 0) continue;
      conTexto++;
      batch.update(doc.ref, cambios);
      enLote++;
    }
    if (aplicar && enLote > 0) {
      await batch.commit();
      escritos += enLote;
    }
    ultimo = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < POR_PAGINA) break;
  }

  console.log(`  Trabajadores revisados:        ${revisados}`);
  console.log(`  Con fechas guardadas en texto: ${conTexto}`);
  console.log(`  Textos que no son fecha real:  ${invalidos} (se dejan como están)`);
  console.log(aplicar ? `  Actualizados:                  ${escritos}` : "  (simulación: no se escribió nada)");
}

main().catch((e) => {
  console.error("Falló el script:", e instanceof Error ? e.message : e);
  process.exit(1);
});
