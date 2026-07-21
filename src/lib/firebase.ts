import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  enableIndexedDbPersistence,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Validacion: Evitar que Firebase intente conectarse a buckets inexistentes
const isConfigValid = !!firebaseConfig.apiKey && !!firebaseConfig.storageBucket;

if (!isConfigValid && typeof window !== "undefined") {
  console.warn(
    "WARNING: Falta configuracion de Firebase en .env.local. Entrando en Modo Demo.",
  );
}

// Inicializar app solo si la configuracion es valida.
let app: ReturnType<typeof initializeApp> | undefined;
let authInstance: ReturnType<typeof getAuth> | undefined;
let firestoreInstance: ReturnType<typeof getFirestore> | undefined;
let storageInstance: ReturnType<typeof getStorage> | undefined;

if (isConfigValid) {
  try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    if (typeof window !== "undefined") {
      authInstance = getAuth(app);
    }
    // Si no hay window, dejamos authInstance = undefined.
    // Al final del archivo se exporta ({} as ...) evitando throws en SSR.

    firestoreInstance = initializeFirestore(app, {
      experimentalForceLongPolling: true,
    });
    storageInstance = getStorage(app);

    if (typeof window !== "undefined") {
      enableIndexedDbPersistence(firestoreInstance).catch((err) => {
        if (err.code == "failed-precondition") {
          console.warn("Persistence failed: Multiple tabs open.");
        } else if (err.code == "unimplemented") {
          console.warn("Persistence not supported by this browser.");
        }
      });

      // App Check (reCAPTCHA v3) — se activa SOLO si hay site key configurada.
      // Sin esto, activar "Enforce" en Firebase Console rompe la app entera
      // (todo request a Auth/Firestore/Storage sin token de App Check es
      // rechazado). Mientras NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY no exista en
      // .env.local, este bloque no hace nada — es seguro dejarlo en el
      // código antes de configurar Console. Ver Firebase Console → Project
      // Settings → App Check para registrar la app y obtener la site key.
      const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY;
      if (recaptchaSiteKey) {
        try {
          initializeAppCheck(app, {
            provider: new ReCaptchaV3Provider(recaptchaSiteKey),
            isTokenAutoRefreshEnabled: true,
          });
        } catch (err) {
          console.warn("[firebase] No se pudo inicializar App Check:", err);
        }
      }
    }
  } catch (error) {
    console.warn(
      "WARNING: Error al inicializar Firebase. Entrando en Modo Demo.",
      error,
    );
    app = undefined;
  }
}

/**
 * Indica si Firebase esta realmente inicializado (false = Modo Demo).
 * Las capas de persistencia usan este flag para degradar a localStorage.
 */
export const isFirebaseReady = !!firestoreInstance;

// Exportar instancias reales si existe app, de lo contrario stubs minimos seguros
export const auth = authInstance || ({} as ReturnType<typeof getAuth>);
export const db = firestoreInstance || ({} as ReturnType<typeof getFirestore>);
export const storage = storageInstance || ({} as ReturnType<typeof getStorage>);
export const googleProvider = app
  ? new GoogleAuthProvider()
  : ({} as GoogleAuthProvider);
