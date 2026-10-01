import { test, expect } from '@playwright/test';
import { RUTAS_PANEL, RUTAS_PANEL_EXTRA } from '../support/rutas';

/**
 * Sin sesión, TODAS las rutas del panel deben redirigir a /login con
 * callbackUrl, nunca responder 500 ni mostrar contenido.
 *
 * Se prueba a nivel HTTP (sin seguir redirecciones) para no gastar el límite
 * de solicitudes por minuto que tiene /login.
 */
test.describe('Protección de rutas sin sesión', () => {
  const todas = [...RUTAS_PANEL.map((r) => r.ruta), ...RUTAS_PANEL_EXTRA];

  for (const ruta of todas) {
    test(`${ruta} redirige a /login sin error`, async ({ request }) => {
      const resp = await request.get(ruta, { maxRedirects: 0, failOnStatusCode: false });
      expect(resp.status(), `${ruta} no debe responder 5xx`).toBeLessThan(500);
      expect([302, 303, 307, 308], `${ruta} debe redirigir (respondió ${resp.status()})`).toContain(resp.status());
      const destino = resp.headers()['location'] ?? '';
      expect(destino).toContain('/login');
      expect(destino).toContain('callbackUrl=');
      expect(decodeURIComponent(destino)).toContain(`callbackUrl=${ruta}`);
    });
  }
});
