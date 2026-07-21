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

const SENTINEL = "PENDIENTE";

function ensureAdminApp(): App {
  const existing = getApps();
  if (existing.length) return existing[0];

  // 1. JSON completo del service account
  const sdkKey = process.env.FIREBASE_ADMIN_SDK_KEY;
  if (sdkKey && sdkKey !== SENTINEL) {
    try {
      return initializeApp({ credential: cert(JSON.parse(sdkKey)) });
    } catch {
      console.warn(
        "[firebaseAdmin] FIREBASE_ADMIN_SDK_KEY no es JSON válido, probando vars individuales...",
      );
    }
  }

  // 2. Variables individuales (extraídas del JSON del service account)
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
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
      console.warn("[firebaseAdmin] Credenciales individuales inválidas:", e);
    }
  }

  // 3. Application Default Credentials (GCP / emulador / gcloud ADC)
  console.warn(
    "[firebaseAdmin] Sin credenciales explícitas — usando ADC. " +
      "Si estás en local, descarga el JSON del service account desde Firebase Console " +
      "y configura FIREBASE_PRIVATE_KEY + FIREBASE_CLIENT_EMAIL en .env.local",
  );
  return initializeApp();
}

export function adminAuth() {
  return adminGetAuth(ensureAdminApp());
}

export function adminDb() {
  return adminGetFirestore(ensureAdminApp());
}
