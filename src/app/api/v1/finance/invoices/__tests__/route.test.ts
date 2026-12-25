import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const m = vi.hoisted(() => ({ sesion: vi.fn(), crear: vi.fn(), avisar: vi.fn(), modulo: vi.fn() }));

vi.mock('@/lib/auth/apiSession', () => ({ verificarSesionStaff: m.sesion }));
vi.mock('@/lib/auth/moduloGuard', () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock('@/lib/services/avisoFallos', () => ({ avisarFalla: m.avisar }));
vi.mock('@/lib/cloudTasks/queueClient', async () => {
  const real = await vi.importActual<typeof import('@/lib/cloudTasks/queueClient')>('@/lib/cloudTasks/queueClient');
  return { ...real, createTask: m.crear };
});

import { POST } from '../route';
import { ColaNoDisponibleError } from '@/lib/cloudTasks/queueClient';

const llamar = (body: unknown = { receptor_rut: '76.543.210-K', monto_total: 150000, tipo_dte: 33 }) =>
  POST(new NextRequest('http://localhost/api/v1/finance/invoices', { method: 'POST', body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  m.modulo.mockResolvedValue({ ok: true });
  process.env.INVOICE_WORKER_URL = 'https://worker.ejemplo.cl/invoice';
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: 'u1', organizationId: 'org1', rolAplicacion: 'CONTADOR' } });
  m.crear.mockResolvedValue({ name: 'projects/p/tasks/t1' });
  m.avisar.mockResolvedValue({ alertaNueva: true, correoEnviado: false });
});

describe('POST /api/v1/finance/invoices — no declara éxito si no encoló', () => {
  it('encola y responde 202 con el identificador real de la tarea', async () => {
    const res = await llamar();
    expect(res.status).toBe(202);
    expect((await res.json()).taskId).toBe('projects/p/tasks/t1');
    expect(m.crear.mock.calls[0][0].payload.tenantId).toBe('org1');
  });

  it('si la cola falla: 503, avisa y NO dice ok', async () => {
    m.crear.mockRejectedValueOnce(new ColaNoDisponibleError('falló la creación de la tarea'));
    const res = await llamar();
    expect(res.status).toBe(503);
    expect((await res.json()).ok).toBeUndefined();
    expect(m.avisar).toHaveBeenCalledTimes(1);
  });

  it('sin INVOICE_WORKER_URL: 503 y no llama a la cola', async () => {
    delete process.env.INVOICE_WORKER_URL;
    const res = await llamar();
    expect(res.status).toBe(503);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it('si la cola no devuelve identificador: 503 (no se inventa uno)', async () => {
    m.crear.mockResolvedValueOnce({});
    const res = await llamar();
    expect(res.status).toBe(503);
  });

  it('un rol sin permiso de facturación recibe 403', async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: 'Tu rol no tiene permiso para esta operación.' });
    expect((await llamar()).status).toBe(403);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it('payload inválido: 400', async () => {
    expect((await llamar({ receptor_rut: 'x' })).status).toBe(400);
  });

  it('plan sin módulo Finanzas: 402 y no encola', async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: 'Finanzas y Tesorería no está incluido en el plan.' });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith('org1', 'finanzas');
    expect(m.crear).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/finance/invoices — cuerpo que no es JSON', () => {
  it('responde 400 (no 500) y no encola', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/v1/finance/invoices', { method: 'POST', body: 'no-es-json' }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain('se esperaba JSON');
    expect(m.crear).not.toHaveBeenCalled();
  });
});
