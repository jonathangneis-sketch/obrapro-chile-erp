/**
 * ObraPro Chile — Firebase Admin SDK (server-only)
 *
 * Inicialización única y perezosa. Nunca importar desde código de cliente.
 *
 * Orden de credenciales (el primero válido gana):
 *  1. FIREBASE_ADMIN_SDK_KEY — JSON completo del service account
 *  2. FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL — vars individuales (más fácil)
 *  3. Application Default Credentials (GCP, `gcloud auth application-default login`)
 */
import { getApps, initializeApp, cert, type App } from "firebase-admin/app";
import { getAuth as adminGetAuth } from "firebase-admin/auth";
import { getFirestore as adminGetFirestore } from "firebase-admin/firestore";
import { getStorage as adminGetStorage } from "firebase-admin/storage";
import { env } from "@/env";

const SENTINEL = "PENDIENTE";

function ensureAdminApp(): App {
  const existing = getApps();
  if (existing.length) return existing[0];

  // 0. Emuladores locales: el Admin SDK los usa solo con estas variables y no
  // necesita credenciales. Nunca aplica en producción.
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.FIRESTORE_EMULATOR_HOST &&
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  ) {
    return initializeApp({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    });
  }

  // 1. JSON completo del service account (Opcional, legacy)
  const sdkKey = process.env.FIREBASE_ADMIN_SDK_KEY;
  if (sdkKey && sdkKey !== SENTINEL) {
    try {
      return initializeApp({ credential: cert(JSON.parse(sdkKey)) });
    } catch {
      console.warn(
        "[firebaseAdmin] FIREBASE_ADMIN_SDK_KEY no es JSON válido, probando vars validadas por env...",
      );
    }
  }

  // 2. Variables validadas (Fail-fast a través de env.ts)
  // Como env.ts lanza error si faltan en arranque, aquí estamos seguros de que existen en prod.
  const privateKey = env.FIREBASE_PRIVATE_KEY;
  const clientEmail = env.FIREBASE_CLIENT_EMAIL;
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (
    privateKey &&
    privateKey !== SENTINEL &&
    clientEmail &&
    clientEmail !== SENTINEL &&
    projectId
  ) {
    try {
      return initializeApp({
        credential: cert({
          projectId,
          privateKey: privateKey.replace(/\\n/g, "\n"),
          clientEmail,
        }),
      });
    } catch (e) {
      console.error(
        "[firebaseAdmin] Fallo crítico al inicializar con credenciales validadas:",
        e,
      );
    }
  }

  // 3. Application Default Credentials (GCP / emulador / gcloud ADC)
  console.warn(
    "[firebaseAdmin] Sin credenciales explícitas — usando ADC. " +
      "Si estás en local, asegúrate de proveer FIREBASE_PRIVATE_KEY y FIREBASE_CLIENT_EMAIL en .env.local",
  );
  return initializeApp();
}

export function adminAuth() {
  return adminGetAuth(ensureAdminApp());
}

let ajustesAplicados = false;

/**
 * Firestore del servidor. `ignoreUndefinedProperties`: un campo opcional
 * vacío (`ciudad: undefined`) hacía fallar la escritura completa con un error
 * técnico (p. ej. no se podía crear la factura de un EDP sin ciudad del
 * mandante). Con el ajuste, la clave simplemente no se escribe — igual que si
 * no viniera. Se aplica una sola vez, antes del primer uso.
 */
export function adminDb() {
  const db = adminGetFirestore(ensureAdminApp());
  if (!ajustesAplicados) {
    ajustesAplicados = true;
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Ya se usó o ya se configuró en otra instancia del módulo (HMR): seguir.
    }
  }
  return db;
}

/**
 * Bucket de Firebase Storage (server-only, Admin SDK).
 * Usa NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET (mismo bucket que el cliente,
 * ver src/lib/firebase.ts) — así un PDF subido por Admin SDK y uno subido
 * por el cliente conviven en el mismo bucket con las mismas storage.rules.
 */
export function adminStorage() {
  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  return adminGetStorage(ensureAdminApp()).bucket(bucketName);
}
