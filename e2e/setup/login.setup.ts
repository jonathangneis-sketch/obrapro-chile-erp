import fs from 'node:fs';
import path from 'node:path';
import { test as setup, expect } from '@playwright/test';
import {
  ARCHIVO_SESION,
  E2E_EMAIL,
  E2E_PASSWORD,
  HAY_CREDENCIALES,
  MOTIVO_SIN_CREDENCIALES,
} from '../support/entorno';

/**
 * Login real por la interfaz con la cuenta de pruebas (E2E_EMAIL / E2E_PASSWORD)
 * y guardado de la sesión en `playwright/.auth/e2e-user.json`.
 *
 * Por qué no se usa el emulador de Firebase Auth: `src/proxy.ts` verifica el
 * token de /dashboard contra las claves públicas REALES de Google, así que un
 * token del emulador sería rechazado. Se necesita una cuenta real de un
 * proyecto Firebase de PRUEBAS (ver e2e/README.md).
 *
 * La cuenta debe existir y tener una organización activa (haber entrado alguna
 * vez al panel). Este setup NO crea cuentas.
 */
setup('iniciar sesión con la cuenta de pruebas y guardar la sesión', async ({ page }) => {
  setup.skip(!HAY_CREDENCIALES, MOTIVO_SIN_CREDENCIALES);

  await page.goto('/login');
  await page.locator('form input[type="email"]').fill(E2E_EMAIL);
  await page.locator('form input[type="password"]').fill(E2E_PASSWORD);
  // Hay dos botones "Ingresar" (la pestaña y el envío del formulario): se usa el submit.
  await page.locator('form button[type="submit"]').click();

  await page.waitForURL(/\/(dashboard|onboarding)/, { timeout: 60_000 }).catch(() => {
    throw new Error(
      'El login no avanzó. Revisa E2E_EMAIL/E2E_PASSWORD, que la cuenta exista en el proyecto Firebase de pruebas, ' +
        'y que no haya saltado el límite de intentos (espera 1 minuto y reintenta).',
    );
  });

  if (/\/onboarding/.test(page.url())) {
    throw new Error(
      'La cuenta de pruebas no tiene organización activa (redirige a /onboarding). ' +
        'Entra una vez manualmente con esa cuenta y completa el alta de la organización.',
    );
  }

  await expect(page).toHaveURL(/\/dashboard/);
  // Deja que AuthContext resuelva sesión y escriba el usuario de Firebase en IndexedDB.
  await page.waitForLoadState('load');
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              const abrir = indexedDB.open('firebaseLocalStorageDb');
              abrir.onerror = () => resolve(0);
              abrir.onsuccess = () => {
                const db = abrir.result;
                if (!db.objectStoreNames.contains('firebaseLocalStorage')) {
                  db.close();
                  resolve(0);
                  return;
                }
                const cuenta = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').count();
                cuenta.onsuccess = () => {
                  db.close();
                  resolve(cuenta.result);
                };
                cuenta.onerror = () => {
                  db.close();
                  resolve(0);
                };
              };
            }),
        ),
      { message: 'Firebase Auth no escribió al usuario en IndexedDB', timeout: 15_000 },
    )
    .toBeGreaterThan(0);

  fs.mkdirSync(path.dirname(ARCHIVO_SESION), { recursive: true });
  // indexedDB: true es imprescindible: Firebase Auth guarda al usuario ahí, no en cookies.
  await page.context().storageState({ path: ARCHIVO_SESION, indexedDB: true });
});
