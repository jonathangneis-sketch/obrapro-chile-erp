#!/usr/bin/env node
/**
 * Diagnóstico de solo lectura: contrasta la suma diaria de un proyecto con
 * presupuesto_partidas.cantidadEjecutada. No repara ni escribe documentos.
 * Requiere ADC de Firebase y argumentos explícitos para evitar consultar otro tenant.
 */
import { initializeApp, applicationDefault, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  const key = process.argv[i];
  if (key.startsWith("--")) args.set(key.slice(2), process.argv[i + 1]);
}
const projectId = args.get("project-id");
const organizationId = args.get("organization-id");
if (!projectId || !organizationId) {
  console.error("Uso: node scripts/diagnostico-avance-partes-diarios.mjs --project-id <id> --organization-id <id>");
  process.exit(2);
}

if (!getApps().length) initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const proyecto = await db.collection("proyectos").doc(projectId).get();
if (!proyecto.exists || proyecto.data()?.organizationId !== organizationId) {
  console.error("El proyecto no existe o no pertenece a la organización indicada.");
  process.exit(3);
}

const [partesSnap, partidasSnap] = await Promise.all([
  db.collection("proyectos").doc(projectId).collection("partes_diarios").get(),
  db.collection("proyectos").doc(projectId).collection("presupuesto_partidas").get(),
]);
const diario = new Map();
for (const parte of partesSnap.docs) {
  for (const linea of parte.data().avance ?? []) {
    if (typeof linea.partidaId !== "string" || !Number.isFinite(linea.cantidadHoy)) continue;
    diario.set(linea.partidaId, (diario.get(linea.partidaId) ?? 0) + linea.cantidadHoy);
  }
}
const partidas = new Map(partidasSnap.docs.map((doc) => [doc.id, doc.data()]));
const ids = new Set([...diario.keys(), ...partidas.keys()]);
const diferencias = [...ids].sort().flatMap((id) => {
  const acumulado = Number(partidas.get(id)?.cantidadEjecutada ?? 0);
  const sumaDiaria = diario.get(id) ?? 0;
  const delta = sumaDiaria - acumulado;
  if (Math.abs(delta) < 1e-9) return [];
  return [{ partidaId: id, nombre: String(partidas.get(id)?.descripcion ?? partidas.get(id)?.nombre ?? "Sin registro"), sumaDiaria, cantidadEjecutada: acumulado, diferencia: delta }];
});
console.log(JSON.stringify({ soloLectura: true, proyectoId: projectId, organizationId, partesLeidos: partesSnap.size, partidasLeidas: partidasSnap.size, diferencias }, null, 2));
