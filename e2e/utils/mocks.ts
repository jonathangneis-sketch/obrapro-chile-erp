import { userJonathan } from '../fixtures/users';
import { sessionsFixture } from '../fixtures/sessions';
import { Page } from '@playwright/test';

export function setupProfileMocks(page: Page) {
  // GET /api/v1/users/{id}
  page.route('**/api/v1/users/*', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(userJonathan),
    });
  });

  // GET /api/v1/users/{id}/sessions
  page.route('**/api/v1/users/*/sessions', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ sessions: sessionsFixture }),
    });
  });

  // POST change-password (happy path)
  page.route('**/api/v1/users/*/change-password', async route => {
    const req = route.request();
    const payload = await req.postDataJSON().catch(() => ({}));
    if (payload.current !== 'OldP@ssw0rd!') {
      route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'invalid_current', message: 'Contraseña actual inválida' }) });
      return;
    }
    // Simulate 2FA challenge if header present (example)
    if (payload.new && payload.new.includes('2FA-REQUIRED')) {
      route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '2fa_required', message: 'OTP required' }) });
      return;
    }
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, message: 'Password changed', invalidateSessions: true }) });
  });

  // POST /api/v1/users/{id}/2fa/enroll
  page.route('**/api/v1/users/*/2fa/enroll', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ qr: 'data:image/png;base64,QR_PLACEHOLDER', secret: 'ABCD-EFGH-1234' }),
    });
  });

  // POST /api/v1/integrations/*/test
  page.route('**/api/v1/integrations/*/test', async route => {
    const req = route.request();
    const payload = await req.postDataJSON().catch(() => ({}));
    // Simulate success/failure based on credentials content
    if (payload?.credentials?.secret === 'bad') {
      route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ ok: false, msg: 'Invalid credentials' }) });
      return;
    }
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, msg: 'Connection successful' }) });
  });
}
