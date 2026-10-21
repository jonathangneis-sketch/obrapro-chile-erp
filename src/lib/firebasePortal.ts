/**
 * OBRAPRO CHILE — Instancia de Firebase Auth AISLADA para el Portal del Trabajador.
 *
 * ── Por qué una app secundaria y no la de siempre ───────────────────────────
 * Firebase Auth mantiene UNA sesión por instancia de app. Si el portal usara la
 * misma instancia que el ERP (`@/lib/firebase`), entrar al portal cerraría la
 * sesión del usuario del ERP en ese navegador, y viceversa. En una obra eso es
 * cotidiano: el jefe de terreno abre el ERP en el mismo equipo o teléfono donde
 * un trabajador acaba de mirar su liquidación.
 *
 * Con una app secundaria (`initializeApp(config, "portal-trabajador")`) las dos
 * sesiones conviven: cada una guarda su token bajo una clave distinta y
 * `onAuthStateChanged` de `AuthContext` (que escucha la app principal) ni se
 * entera de lo que pasa en el portal.
 *
 * Solo se expone Auth. El portal NO habla con Firestore ni con Storage desde el
 * navegador — sus datos llegan por `/api/portal/*`, que verifica el token en el
 * servidor. Por eso aquí no se inicializa `getFirestore` ni `getStorage`: no
 * hace falta y evita dejar abierta una vía de acceso directo.
 */
import { initializeApp, getApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, connectAuthEmulator, type Auth } from "firebase/auth";

const NOMBRE_APP = "portal-trabajador";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** ¿Hay configuración suficiente para autenticar de verdad? */
export const portalFirebaseListo = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let appPortal: FirebaseApp | undefined;
let authPortal: Auth | undefined;

/**
 * Devuelve la instancia de Auth del portal, creándola la primera vez.
 *
 * Devuelve `null` en vez de un stub vacío si falta configuración: un stub
 * dejaría que la pantalla de acceso "funcione" sin autenticar realmente, que es
 * justo el modo demo que hay que eliminar de este flujo. Sin Firebase, el
 * portal debe decir que no puede iniciar sesión.
 */
export function getPortalAuth(): Auth | null {
  if (!portalFirebaseListo) return null;
  if (authPortal) return authPortal;

  try {
    appPortal = getApps().find((a) => a.name === NOMBRE_APP)
      ? getApp(NOMBRE_APP)
      : initializeApp(firebaseConfig, NOMBRE_APP);
    authPortal = getAuth(appPortal);
    if (
      process.env.NEXT_PUBLIC_USE_EMULATORS === "1" &&
      process.env.NODE_ENV !== "production"
    ) {
      connectAuthEmulator(authPortal, "http://127.0.0.1:9099", {
        disableWarnings: true,
      });
    }
    return authPortal;
  } catch (error) {
    console.error("[firebasePortal] No se pudo inicializar la sesión del portal:", error);
    return null;
  }
}
