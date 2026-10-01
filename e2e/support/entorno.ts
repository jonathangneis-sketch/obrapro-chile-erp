import path from 'node:path';

/**
 * Variables de entorno de las pruebas E2E.
 *
 * Se leen desde el entorno del proceso. `playwright.config.ts` además carga
 * el archivo `.env.e2e` (ignorado por git) si existe, de modo que en Windows
 * basta con crear ese archivo; no hace falta tocar variables del sistema.
 */
export const E2E_EMAIL = process.env.E2E_EMAIL ?? '';
export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? '';

/** Las pruebas autenticadas solo corren si ambas variables existen. */
export const HAY_CREDENCIALES = Boolean(E2E_EMAIL && E2E_PASSWORD);

export const MOTIVO_SIN_CREDENCIALES =
  'Define E2E_EMAIL y E2E_PASSWORD (variables de entorno o archivo .env.e2e) para activar las pruebas autenticadas.';

/**
 * Dónde el proyecto "setup" deja la sesión guardada (cookies + localStorage +
 * IndexedDB, que es donde Firebase Auth guarda el usuario). La carpeta
 * `playwright/.auth/` ya está en .gitignore.
 */
export const ARCHIVO_SESION = path.join(process.cwd(), 'playwright', '.auth', 'e2e-user.json');

/** Milisegundos de espera tras cargar cada ruta del panel para que lleguen las lecturas de Firestore. */
export const ESPERA_ASENTAR_MS = Number(process.env.E2E_SETTLE_MS ?? 3000);
