import path from "path";
import { test as setup, expect } from "@playwright/test";
import { config as loadEnv } from "dotenv";
// Carga explícita de .env.local. Se usa process.cwd() (no __dirname) porque
// este archivo corre en un contexto ESM ("type": "module" en package.json)
// donde __dirname no existe; Playwright siempre se invoca desde la raíz del
// proyecto (ver "webServer.command": "npm run dev" en playwright.config.ts).
loadEnv({ path: path.resolve(process.cwd(), ".env.local") });

/**
 * e2e/auth.setup.ts — Setup de autenticación real para el "camino del dinero".
 *
 * POR QUÉ NO USAMOS EL FIREBASE AUTH EMULATOR:
 * `src/proxy.ts` (NO modificable, ver CLAUDE.md) verifica cada token de
 * `/dashboard/*` contra la JWKS pública REAL de Google
 * (`verifyFirebaseToken` en `src/lib/auth/verifySession.ts`). Los tokens que
 * emite el Auth Emulator no están firmados por esa clave, así que CUALQUIER
 * sesión emulada es rechazada por el middleware antes de llegar a cualquier
 * página del dashboard. Por eso este setup usa el proyecto Firebase REAL
 * (mismas credenciales de `.env.local`) con una cuenta de prueba dedicada,
 * en vez de infraestructura de emulador.
 *
 * Estrategia (idempotente — seguro correr muchas veces):
 *  1. Firebase Admin SDK: obtiene o crea la cuenta de prueba E2E (no toca
 *     cuentas de usuarios reales).
 *  2. Playwright conduce el login real por la UI (mismo camino que un
 *     usuario real), lo que además ejercita `/api/auth/session` y el
 *     bootstrap de organización personal en `/api/auth/claims`.
 *  3. Guarda cookies + localStorage en `playwright/.auth/user.json` para que
 *     el resto de los specs arranquen ya autenticados (sin repetir login).
 *
 * La cuenta vive en el MISMO proyecto Firebase de producción/desarrollo
 * configurado en `.env.local` — no hay entorno aislado para esto en el
 * proyecto todavía. Es una cuenta claramente marcada (correo
 * `e2e-tests@obrapro.cl`) y solo interactúa con su propia organización
 * personal (`org_{uid}`), por lo que no puede leer ni afectar datos de otros
 * tenants (Firestore Rules multi-tenant lo garantizan). Se puede borrar en
 * cualquier momento desde Firebase Console → Authentication.
 */

const E2E_EMAIL = process.env.E2E_TEST_EMAIL || "e2e-tests@obrapro.cl";
const E2E_PASSWORD = process.env.E2E_TEST_PASSWORD || "ObraProE2E!2026Test";
const authFile = path.join(process.cwd(), "playwright", ".auth", "user.json");

setup("autenticar cuenta E2E y guardar storageState", async ({ page }) => {
  // 1. Asegurar que la cuenta de prueba exista (Admin SDK, idempotente).
  await ensureTestUserExists();

  // 2. Login real vía UI.
  await page.goto("/login");
  // Selectores por tipo de campo y no por placeholder ni texto: el texto de
  // ejemplo del formulario cambia con el diseño y rompía este setup en silencio.
  await page.locator('form input[type="email"]').first().fill(E2E_EMAIL);
  await page.locator('form input[type="password"]').first().fill(E2E_PASSWORD);
  await page.locator('form button[type="submit"]').first().click();

  // 3. Esperar a que el AuthContext resuelva sesión + organizationId y
  // redirija a /dashboard (o /onboarding si la org aún no bootstrapeó —
  // en ese caso reintentamos una vez, ya que ensureOrgClaim es async).
  await page.waitForURL(/\/dashboard|\/onboarding/, { timeout: 20_000 });

  if (page.url().includes("/onboarding")) {
    // Primer login de la cuenta: el claim de organización recién se está
    // bootstrapeando server-side. Recargar fuerza a AuthContext a
    // re-resolver la sesión con el claim ya presente.
    await page.goto("/dashboard");
    await page.waitForURL(/\/dashboard/, { timeout: 20_000 });
  }

  await expect(page).toHaveURL(/\/dashboard/);

  await page.context().storageState({ path: authFile });
});

async function ensureTestUserExists(): Promise<void> {
  // Import perezoso: firebase-admin es pesado y solo se necesita en setup.
  const { getApps, initializeApp, cert } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

  if (!projectId || !privateKey || !clientEmail) {
    throw new Error(
      "[e2e/auth.setup] Faltan credenciales de Firebase Admin en .env.local " +
        "(NEXT_PUBLIC_FIREBASE_PROJECT_ID / FIREBASE_PRIVATE_KEY / FIREBASE_CLIENT_EMAIL). " +
        "No se puede crear/verificar la cuenta E2E.",
    );
  }

  const app =
    getApps().find((a) => a.name === "e2e-setup") ||
    initializeApp(
      {
        credential: cert({
          projectId,
          privateKey: privateKey.replace(/\\n/g, "\n"),
          clientEmail,
        }),
      },
      "e2e-setup",
    );

  const auth = getAuth(app);

  try {
    await auth.getUserByEmail(E2E_EMAIL);
    // Ya existe — nada que hacer, el login real la reutiliza.
  } catch {
    await auth.createUser({
      email: E2E_EMAIL,
      password: E2E_PASSWORD,
      emailVerified: true,
      displayName: "ObraPro E2E Test",
    });
  }
}
