import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
} from "firebase/firestore";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";

// Silenciar warnings/logs internos inocuos de lease/multi-tab en modo desarrollo
if (process.env.NODE_ENV !== "production") {
  setLogLevel("silent");
}

// Suprimir el log benigno de Firestore primary lease que Turbopack eleva a Console Error
if (typeof window !== "undefined") {
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    const serialized = args
      .map((a) => (typeof a === "string" ? a : JSON.stringify(a) || ""))
      .join(" ");
    if (serialized.includes("Failed to obtain primary lease")) {
      // Ignorar aviso interno de coordinación multi-pestaña de Firestore
      return;
    }
    originalConsoleError.apply(console, args);
  };
}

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

// Singleton en globalThis para evitar re-inicializaciones en caliente (HMR / Turbopack)
const globalFirebase = globalThis as unknown as {
  __obrapro_app__?: ReturnType<typeof initializeApp>;
  __obrapro_auth__?: ReturnType<typeof getAuth>;
  __obrapro_firestore__?: ReturnType<typeof getFirestore>;
  __obrapro_storage__?: ReturnType<typeof getStorage>;
};

let app: ReturnType<typeof initializeApp> | undefined =
  globalFirebase.__obrapro_app__;
let authInstance: ReturnType<typeof getAuth> | undefined =
  globalFirebase.__obrapro_auth__;
let firestoreInstance: ReturnType<typeof getFirestore> | undefined =
  globalFirebase.__obrapro_firestore__;
let storageInstance: ReturnType<typeof getStorage> | undefined =
  globalFirebase.__obrapro_storage__;

if (isConfigValid && !firestoreInstance) {
  try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    globalFirebase.__obrapro_app__ = app;

    if (typeof window !== "undefined") {
      authInstance = getAuth(app);
      globalFirebase.__obrapro_auth__ = authInstance;
    }
    // Si no hay window, dejamos authInstance = undefined.
    // Al final del archivo se exporta ({} as ...) evitando throws en SSR.

    try {
      firestoreInstance = initializeFirestore(app, {
        experimentalAutoDetectLongPolling: true,
        localCache:
          typeof window !== "undefined"
            ? persistentLocalCache({
                tabManager: persistentMultipleTabManager(),
              })
            : undefined,
      });
    } catch {
      // Evitar crash por lease conflict durante Hot Reload (HMR)
      firestoreInstance = getFirestore(app);
    }
    globalFirebase.__obrapro_firestore__ = firestoreInstance;

    storageInstance = getStorage(app);
    globalFirebase.__obrapro_storage__ = storageInstance;

    // Emuladores locales (pruebas de punta a punta). Solo con la bandera
    // explícita y NUNCA en un build de producción.
    if (
      process.env.NEXT_PUBLIC_USE_EMULATORS === "1" &&
      process.env.NODE_ENV !== "production"
    ) {
      if (authInstance) {
        connectAuthEmulator(authInstance, "http://127.0.0.1:9099", {
          disableWarnings: true,
        });
      }
      connectFirestoreEmulator(firestoreInstance, "127.0.0.1", 8080);
      connectStorageEmulator(storageInstance, "127.0.0.1", 9199);
    }

    if (typeof window !== "undefined") {
      // La persistencia ya se configura arriba en initializeFirestore
      // (persistentLocalCache + multi-pestaña). No hace falta llamar a
      // enableIndexedDbPersistence, que además está deprecada.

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
