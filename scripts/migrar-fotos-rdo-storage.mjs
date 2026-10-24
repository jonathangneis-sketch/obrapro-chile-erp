#!/usr/bin/env node
/** Migra data URLs de fotos de un proyecto a Storage. Dry-run por defecto. */
import { createHash } from "node:crypto";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) if (process.argv[i].startsWith("--")) args.set(process.argv[i].slice(2), process.argv[i + 1]);
const projectId = args.get("project-id");
const organizationId = args.get("organization-id");
const aplicar = process.argv.includes("--apply");
if (!projectId || !organizationId) {
  console.error("Uso: node scripts/migrar-fotos-rdo-storage.mjs --project-id <id> --organization-id <id> [--apply]");
  process.exit(2);
}
if (aplicar && !process.argv.includes("--confirm-production")) {
  console.error("Para escribir datos agrega --confirm-production después de recibir autorización explícita.");
  process.exit(2);
}
if (!getApps().length) initializeApp({
  credential: applicationDefault(),
  projectId: process.env.GCLOUD_PROJECT,
  ...(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ? { storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET } : {}),
});
const db = getFirestore();
const proyectoRef = db.collection("proyectos").doc(projectId);
const proyecto = await proyectoRef.get();
if (!proyecto.exists || proyecto.data()?.organizationId !== organizationId) {
  console.error("El proyecto no existe o no pertenece a la organización indicada.");
  process.exit(3);
}
const partes = await proyectoRef.collection("partes_diarios").get();
let encontradas = 0;
let migradas = 0;
for (const parte of partes.docs) {
  const data = parte.data();
  const clima = data.clima && typeof data.clima === "object" ? data.clima : {};
  const urls = Array.isArray(clima.fotosUrls) ? clima.fotosUrls : [];
  const pendientes = urls.flatMap((url, indice) => {
    if (typeof url !== "string") return [];
    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(url);
    return match ? [{ indice, mime: match[1] === "jpg" ? "jpeg" : match[1], base64: match[2] }] : [];
  });
  if (!pendientes.length) continue;
  encontradas += pendientes.length;
  const fotos = Array.isArray(clima.fotos) ? [...clima.fotos] : [];
  const sobrantes = [...urls];
  for (const pendiente of pendientes) {
    const buffer = Buffer.from(pendiente.base64, "base64");
    const digest = createHash("sha256").update(buffer).digest("hex");
    const id = `migrada-${digest.slice(0, 32)}`;
    const extension = pendiente.mime === "jpeg" ? "jpg" : pendiente.mime;
    const ruta = `obras/${organizationId}/${projectId}/parte-diario/${parte.id}/${id}.${extension}`;
    sobrantes[pendiente.indice] = null;
    if (fotos.some((foto) => foto?.ruta === ruta)) continue;
    console.log(JSON.stringify({ fecha: parte.id, ruta, bytes: buffer.length, accion: aplicar ? "subir" : "dry-run" }));
    if (aplicar) {
      await getStorage().bucket().file(ruta).save(buffer, {
        resumable: false,
        metadata: { contentType: `image/${pendiente.mime}`, metadata: { sha256: digest, width: "0", height: "0", takenAt: "" } },
      });
    }
    fotos.push({ ruta, ancho: null, alto: null, bytes: buffer.length, tomadaEn: "", leyenda: `Foto migrada ${pendiente.indice + 1}` });
    migradas += 1;
  }
  if (aplicar) {
    const update = { "clima.fotos": fotos };
    const restantes = sobrantes.filter((url) => typeof url === "string");
    if (restantes.length) update["clima.fotosUrls"] = restantes;
    else update["clima.fotosUrls"] = FieldValue.delete();
    await parte.ref.update(update);
  }
}
console.log(JSON.stringify({ soloLectura: !aplicar, proyectoId, organizationId, fotosDataUrl: encontradas, fotosMigradas: aplicar ? migradas : 0 }));
