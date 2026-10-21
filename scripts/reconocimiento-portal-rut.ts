/**
 * Reconocimiento de solo lectura (Parte B): estado real de las cuentas del
 * Portal del Trabajador y del RUT en la ficha.
 *
 * NO escribe nada. Sirve para responder, con datos y no con supuestos:
 *   - Cuántas cuentas del portal usan correo sintético (rut@portal.obrapro.cl).
 *   - Cuántas usan un correo real.
 *   - Si hay RUT duplicados entre organizaciones (rompería el login por RUT).
 *   - Si hay RUT mal guardados (con puntos/guion) en la ficha.
 *   - Cuántos trabajadores NO tienen correo real en la ficha (no recibirían
 *     su liquidación una vez corregido el orden de destinatarios).
 *
 * Se ejecuta con: npx tsx scripts/reconocimiento-portal-rut.ts
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

/** Carga .env.local a process.env sin dependencias externas. */
function cargarEnvLocal() {
  const texto = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  for (const linea of texto.split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith("#")) continue;
    const i = limpia.indexOf("=");
    if (i === -1) continue;
    const clave = limpia.slice(0, i).trim();
    let valor = limpia.slice(i + 1).trim();
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }
    if (!process.env[clave]) process.env[clave] = valor;
  }
}

const DOMINIO_PORTAL = "@portal.obrapro.cl";

/** Solo dígitos + K en mayúsculas. */
function canonRut(bruto: unknown): string {
  return String(bruto ?? "")
    .replace(/[^0-9Kk]/g, "")
    .toUpperCase();
}

/** ¿El RUT guardado ya está en forma canónica (sin puntos ni guion, con DV)? */
function estaCanonico(bruto: unknown): boolean {
  const s = String(bruto ?? "");
  return s === canonRut(s) && canonRut(s).length >= 2;
}

async function main() {
  cargarEnvLocal();

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const sdkKey = process.env.FIREBASE_ADMIN_SDK_KEY;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

  if (sdkKey && sdkKey !== "PENDIENTE") {
    initializeApp({ credential: cert(JSON.parse(sdkKey)) });
  } else if (privateKey && clientEmail && projectId) {
    initializeApp({
      credential: cert({
        projectId,
        privateKey: privateKey.replace(/\\n/g, "\n"),
        clientEmail,
      }),
    });
  } else {
    if (getApps().length === 0) initializeApp();
  }

  const db = getFirestore();

  const orgs = await db.collection("organizaciones").get();

  let totalTrabajadores = 0;
  let conPortalUid = 0;
  let portalSintetico = 0;
  let portalReal = 0;
  let sinCorreoReal = 0;
  let rutNoCanonico = 0;
  let rutVacio = 0;
  const rutADuenos = new Map<string, string[]>();
  const ejemplosNoCanonico: string[] = [];

  for (const org of orgs.docs) {
    const trab = await org.ref.collection("trabajadores").get();
    for (const t of trab.docs) {
      totalTrabajadores++;
      const d = t.data();
      const rutCanon = canonRut(d.rut);
      const etiqueta = `${org.id}/${t.id}`;

      if (!rutCanon) rutVacio++;
      else {
        const dueños = rutADuenos.get(rutCanon) ?? [];
        dueños.push(etiqueta);
        rutADuenos.set(rutCanon, dueños);
      }

      if (d.rut && !estaCanonico(d.rut)) {
        rutNoCanonico++;
        if (ejemplosNoCanonico.length < 10) {
          ejemplosNoCanonico.push(`${etiqueta}: "${d.rut}"`);
        }
      }

      const portalEmail = String(d.portalEmail ?? "");
      if (d.portalUid) {
        conPortalUid++;
        if (portalEmail.toLowerCase().endsWith(DOMINIO_PORTAL))
          portalSintetico++;
        else portalReal++;
      }

      const personal = String(d.emailPersonal ?? "").trim();
      const empresa = String(d.emailEmpresa ?? "").trim();
      if (!personal && !empresa) sinCorreoReal++;
    }
  }

  const duplicados = [...rutADuenos.entries()].filter(([, v]) => v.length > 1);

  console.log("──────── Reconocimiento Portal / RUT ────────");
  console.log(`Organizaciones:              ${orgs.size}`);
  console.log(`Trabajadores (total):        ${totalTrabajadores}`);
  console.log(`Con cuenta de portal:        ${conPortalUid}`);
  console.log(`  · correo sintético:        ${portalSintetico}`);
  console.log(`  · correo real:             ${portalReal}`);
  console.log(`Sin correo real en ficha:    ${sinCorreoReal}`);
  console.log(`RUT no canónico (con formato/puntos/guion): ${rutNoCanonico}`);
  console.log(`RUT vacío:                   ${rutVacio}`);
  console.log(`RUT duplicados:              ${duplicados.length}`);
  if (ejemplosNoCanonico.length) {
    console.log("\nEjemplos de RUT no canónico:");
    for (const e of ejemplosNoCanonico) console.log(`  - ${e}`);
  }
  if (duplicados.length) {
    console.log("\nRUT duplicados (colisión de login por RUT):");
    for (const [rut, dueños] of duplicados.slice(0, 20)) {
      console.log(`  - ${rut}: ${dueños.join("  |  ")}`);
    }
    if (duplicados.length > 20)
      console.log(`  … y ${duplicados.length - 20} más`);
  }
  console.log("─────────────────────────────────────────────");
}

main().catch((e) => {
  console.error("Fallo el reconocimiento:", e);
  process.exit(1);
});
