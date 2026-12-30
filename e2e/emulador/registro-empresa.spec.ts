import { test, expect, type Page } from '@playwright/test';

/**
 * Registro de una empresa NUEVA de punta a punta, SOLO contra los emuladores
 * locales de Firebase (Auth + Firestore). Nunca toca datos reales: sin
 * `E2E_EMULADOR=1` se omite por completo.
 *
 * Recorre lo que hace una empresa el primer día:
 *   registrarse → ver "Verifica tu correo" → confirmar el correo → entrar al panel
 *   y comprobar que la sesión que recibe el servidor ya dice "correo verificado".
 *
 * Lo último es la comprobación que importa: antes, "Ya verifiqué, continuar"
 * dejaba el token viejo y el servidor seguía rechazando a la empresa nueva.
 */
const USA_EMULADOR = process.env.E2E_EMULADOR === '1';
const AUTH_EMULADOR = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
const PROYECTO = process.env.GCLOUD_PROJECT ?? 'estudios-mvp';

/** RUT chileno válido (módulo 11), distinto en cada corrida. */
function rutValidoUnico(): string {
  const cuerpo = String(76_000_000 + (Date.now() % 9_000_000));
  let suma = 0;
  let mult = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const resto = 11 - (suma % 11);
  const dv = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return `${cuerpo}-${dv}`;
}

async function textoDeToasts(page: Page): Promise<string> {
  return (await page.locator('[data-sonner-toast]').allInnerTexts()).join(' | ');
}

/** Confirma el correo como lo haría el enlace del mensaje, usando el emulador de Auth. */
async function confirmarCorreoEnEmulador(email: string): Promise<void> {
  const lista = await fetch(
    `http://${AUTH_EMULADOR}/emulator/v1/projects/${PROYECTO}/oobCodes`,
  );
  const { oobCodes } = (await lista.json()) as {
    oobCodes: { email: string; requestType: string; oobLink: string }[];
  };
  const codigo = oobCodes.filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL').pop();
  if (!codigo) throw new Error('El emulador no tiene un correo de verificación para esta cuenta.');
  const res = await fetch(codigo.oobLink);
  expect(res.ok, 'El emulador rechazó el enlace de verificación').toBeTruthy();
}

function payloadDeJwt(jwt: string): Record<string, unknown> {
  const parte = jwt.split('.')[1] ?? '';
  return JSON.parse(Buffer.from(parte, 'base64url').toString('utf8')) as Record<string, unknown>;
}

test.describe('Registro de empresa nueva en emulador (sin datos reales)', () => {
  test.skip(!USA_EMULADOR, 'Define E2E_EMULADOR=1 con los emuladores de Firebase levantados.');

  test('se registra, confirma el correo y el servidor ya la ve como verificada', async ({ page, context }) => {
    test.setTimeout(180_000);
    const correo = `registro-${Date.now()}@obrapro-prueba.cl`;
    const clave = 'ObraProRegistro2026x';

    await page.addInitScript(() => {
      try {
        localStorage.setItem('obrapro:cookie-notice-visto', '1');
        localStorage.setItem('obrapro:recorrido_v1', 'visto');
      } catch {
        // Sin almacenamiento en entornos restringidos.
      }
    });

    await page.goto('/login', { waitUntil: 'load' });
    await page.getByRole('tab', { name: 'Registrarse' }).click();
    await page.getByRole('button', { name: 'Empresa' }).click();
    await page.locator('#reg-empresa').fill('Constructora Prueba SpA');
    await page.locator('#reg-rut').fill(rutValidoUnico());
    await page.locator('#reg-nombre').fill('Ana Prueba');
    await page.locator('#reg-email').fill(correo);
    await page.locator('#reg-password').fill(clave);
    await page.locator('#reg-password-confirm').fill(clave);
    await page.locator('#reg-legal').check();
    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    await page.waitForURL(/\/dashboard/, { timeout: 90_000 }).catch(async () => {
      throw new Error(`El registro no llegó al panel. Avisos: ${await textoDeToasts(page)}`);
    });

    // Cuenta con contraseña sin confirmar: el panel pide verificar el correo.
    await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('body')).toContainText(correo, { timeout: 30_000 });

    // Sin confirmar todavía: "Ya verifiqué" debe avisar y NO dejar pasar.
    await page.getByRole('button', { name: 'Ya verifiqué, continuar' }).click();
    await expect(page.getByText(/Todavía no detectamos la confirmación/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeVisible();

    await confirmarCorreoEnEmulador(correo);
    await page.getByRole('button', { name: 'Ya verifiqué, continuar' }).click();
    await expect(page.getByRole('heading', { name: 'Verifica tu correo' })).toBeHidden({ timeout: 30_000 });

    // La cookie de sesión que usa el servidor debe traer el correo ya verificado.
    await expect
      .poll(
        async () => {
          const cookie = (await context.cookies()).find((c) => c.name === '__session');
          return cookie ? payloadDeJwt(cookie.value).email_verified === true : null;
        },
        { timeout: 30_000, message: 'La sesión del servidor sigue diciendo "correo sin verificar".' },
      )
      .toBe(true);

    // Primer día: el Inicio guía a la empresa nueva y no le inventa obras.
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Primeros pasos', { exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Aún no tienes obras')).toBeVisible();

    // Crea su primera obra con lo mínimo que pide el formulario.
    const nombreObra = `Primera obra ${Date.now()}`;
    await page.goto('/dashboard/proyectos/nuevo', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[name="nombre"]')).toBeVisible({ timeout: 60_000 });
    await page.fill('input[name="nombre"]', nombreObra);
    await page.fill('input[name="cliente"]', 'Mandante de Prueba SpA');
    await page.getByRole('button', { name: /INICIAR ESTUDIO/i }).click();
    await page.waitForURL(/\/dashboard\/proyectos\/[^/]+\/resumen/, { timeout: 90_000 }).catch(async () => {
      throw new Error(`La empresa nueva no pudo crear su primera obra. Avisos: ${await textoDeToasts(page)}`);
    });
    await expect(page.locator('body')).toContainText(nombreObra, { timeout: 45_000 });

    // De vuelta en el Inicio, la guía ya ve la obra y deja de pedirla.
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(nombreObra, { timeout: 60_000 });
    await expect(page.getByText('Aún no tienes obras')).toBeHidden();
  });
});
