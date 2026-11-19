/**
 * ObraPro Chile — ¿Hay credenciales de Admin SDK en este proceso?
 *
 * `adminDb()` inicializa de forma perezosa y, sin credenciales explícitas, cae
 * en Application Default Credentials: en un contenedor sin metadata server esa
 * ruta no falla al instante, se queda esperando. Para código que escribe «por
 * si acaso» (la bitácora de correos, el aviso de una falla) eso es inaceptable:
 * son caminos secundarios que jamás deben frenar ni romper la operación
 * principal.
 *
 * Por eso aquí se comprueba, SIN tocar la red, si existen las credenciales que
 * `firebaseAdmin.ts` sabe usar. Devuelve `false` en local y en las pruebas, y
 * `true` en producción (Vercel) y contra el emulador.
 *
 * No reemplaza el manejo de errores: quien use esto igual envuelve su escritura
 * en try/catch.
 */
const SENTINEL = "PENDIENTE";

const usable = (valor: string | undefined): boolean =>
  typeof valor === "string" && valor.length > 0 && valor !== SENTINEL;

export function hayCredencialesAdmin(): boolean {
  // Emuladores locales: el Admin SDK no necesita credenciales.
  if (process.env.FIRESTORE_EMULATOR_HOST) return true;
  if (usable(process.env.FIREBASE_ADMIN_SDK_KEY)) return true;
  return (
    usable(process.env.FIREBASE_PRIVATE_KEY) &&
    usable(process.env.FIREBASE_CLIENT_EMAIL)
  );
}
