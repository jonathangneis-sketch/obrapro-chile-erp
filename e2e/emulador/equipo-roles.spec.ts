import { test, expect } from '@playwright/test';
import {
  USA_EMULADOR,
  authEmulador,
  contextoDueno,
  crearMiembroEmulador,
  dbEmulador,
  iniciarSesionEnPanel,
  idTokenEmulador,
  sufijoCorrida,
} from '../support/emulador';

/**
 * Equipo y roles, SOLO contra los emuladores:
 *  1. el dueño invita a una persona con el rol «Bodeguero» desde Configuración › Equipo
 *     y la invitación queda guardada con ese correo y ese rol;
 *  2. un miembro con un rol SIN permiso (Bodeguero) no ve el botón de invitar, no puede
 *     entrar a Configuración ni a RR.HH. (lo devuelven al Inicio con un aviso), y las
 *     rutas de la API que protegen esas acciones le responden 403.
 *
 * Si alguien abre de más los permisos de un rol, esta prueba falla.
 */
const CLAVE_BODEGUERO = 'ClaveBodega-E2E-2026!';

test.describe('Invitar usuarios y límites por rol (emulador)', () => {
  test.skip(!USA_EMULADOR, 'Define E2E_EMULADOR=1 con los emuladores de Firebase levantados y sembrados.');
  test.setTimeout(240_000);

  test('el dueño invita con el rol Bodeguero y la invitación queda registrada', async ({ page }) => {
    const correo = `bodega-${sufijoCorrida()}@invitados-e2e.cl`;

    await iniciarSesionEnPanel(page);
    await page.goto('/dashboard/configuracion/equipo', { waitUntil: 'domcontentloaded' });

    const invitar = page.getByRole('button', { name: /Invitar Miembro/ });
    await expect(invitar).toBeVisible({ timeout: 90_000 });
    await invitar.click();

    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible({ timeout: 15_000 });

    // Elegir el rol: el selector arranca en «Jefe de Terreno»; se abre la lista y se escoge «Bodeguero».
    await modal.getByRole('button', { name: /Jefe de Terreno/ }).click();
    await modal.getByRole('button', { name: /Bodeguero/ }).click();
    await expect(modal.getByRole('button', { name: /Jefe de Terreno/ })).toHaveCount(0);

    await modal.getByLabel(/Correo Electrónico/).fill(correo);
    await modal.getByRole('button', { name: /Generar Enlace de Invitación/ }).click();

    const enlace = modal.getByLabel('Enlace de invitación');
    await expect(enlace).toBeVisible({ timeout: 60_000 });
    await expect(enlace).toHaveValue(/^https?:\/\/.+/);
    await expect(modal.getByText(`solo funciona con el correo ${correo}`).or(modal.getByText(/Invitación enviada por correo/))).toBeVisible();

    // Quedó guardada con ese correo, ese rol y la empresa del dueño.
    const { orgId } = await contextoDueno();
    const guardadas = await dbEmulador().collection('invitaciones').where('email', '==', correo).get();
    expect(guardadas.size, 'La invitación no quedó registrada').toBe(1);
    const inv = guardadas.docs[0].data();
    expect(inv.rolAplicacion).toBe('BODEGUERO');
    expect(inv.organizationId).toBe(orgId);

    await modal.locator('button', { hasText: /^Cerrar$/ }).click();
    await expect(page.getByText(correo).first()).toBeVisible({ timeout: 30_000 });
  });

  test('un Bodeguero no ve ni puede invitar, ni entrar a Configuración o RR.HH.', async ({ page }) => {
    const sufijo = sufijoCorrida();
    const email = `bodeguero-${sufijo}@e2e-obrapro.cl`;
    await crearMiembroEmulador({
      email,
      clave: CLAVE_BODEGUERO,
      nombre: 'Bodeguero Prueba E2E',
      rolAplicacion: 'BODEGUERO',
      rolTenancy: 'editor',
    });

    // ── API: el servidor rechaza, no solo la pantalla ──────────────────────────
    const token = await idTokenEmulador(email, CLAVE_BODEGUERO);
    const invitacion = await page.request.post('/api/org/invitations', {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      data: { rol: 'ADMIN', email: `intruso-${sufijo}@e2e-obrapro.cl` },
    });
    expect(invitacion.status(), 'Un Bodeguero pudo invitar gente a la empresa').toBe(403);
    const sinInvitacion = await dbEmulador()
      .collection('invitaciones')
      .where('email', '==', `intruso-${sufijo}@e2e-obrapro.cl`)
      .get();
    expect(sinInvitacion.empty, 'Se creó una invitación aunque la API respondió 403').toBe(true);

    // La nómina también está cerrada para ese rol; el dueño sí llega (404: el id no existe).
    const pdfBodeguero = await page.request.get('/api/rrhh/liquidaciones/no-existe/pdf', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(pdfBodeguero.status(), 'Un Bodeguero llegó a las liquidaciones').toBe(403);
    const tokenDueno = await idTokenEmulador('e2e-dueno@obrapro.cl', 'ObraProE2E!2026Test');
    const pdfDueno = await page.request.get('/api/rrhh/liquidaciones/no-existe/pdf', {
      headers: { Authorization: `Bearer ${tokenDueno}` },
    });
    expect(pdfDueno.status(), 'El dueño debería pasar el permiso (y no encontrar el id)').toBe(404);

    // ── Pantalla ────────────────────────────────────────────────────────────────
    await iniciarSesionEnPanel(page, { email, clave: CLAVE_BODEGUERO });

    await page.goto('/dashboard/configuracion/equipo', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('[data-sonner-toast]').filter({ hasText: 'No tienes permisos para acceder a esta sección.' }).first(),
    ).toBeVisible({ timeout: 90_000 });
    await expect(page).toHaveURL(/\/dashboard\/?$/);
    await expect(page.getByRole('button', { name: /Invitar Miembro/ })).toHaveCount(0);

    await page.goto('/dashboard/rrhh/liquidaciones', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('[data-sonner-toast]').filter({ hasText: 'No tienes permisos para acceder a esta sección.' }).first(),
    ).toBeVisible({ timeout: 90_000 });
    await expect(page).toHaveURL(/\/dashboard\/?$/);
    await expect(page.getByRole('button', { name: /Nueva liquidación/ })).toHaveCount(0);

    // Su cuenta es la que se creó con ese rol (no un efecto de otra sesión).
    const cuenta = await authEmulador().getUserByEmail(email);
    expect((cuenta.customClaims as { rolAplicacion?: string }).rolAplicacion).toBe('BODEGUERO');
  });
});
