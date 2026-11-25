import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ createTask: vi.fn() }));
vi.mock('@google-cloud/tasks', () => ({
  CloudTasksClient: class {
    queuePath(p: string, l: string, q: string) {
      return `projects/${p}/locations/${l}/queues/${q}`;
    }
    createTask = m.createTask;
  },
}));

import { ColaNoDisponibleError, createTask } from '../queueClient';

const params = { queueName: 'invoices-queue', url: 'https://w.cl/x', payload: { a: 1 } };

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GCP_PROJECT_ID = 'proyecto';
});

describe('createTask', () => {
  it('devuelve la tarea real que crea la cola', async () => {
    m.createTask.mockResolvedValue([{ name: 'projects/proyecto/tasks/1' }]);
    expect((await createTask(params)).name).toBe('projects/proyecto/tasks/1');
  });

  it('sin GCP_PROJECT_ID lanza en vez de inventar una tarea', async () => {
    delete process.env.GCP_PROJECT_ID;
    await expect(createTask(params)).rejects.toBeInstanceOf(ColaNoDisponibleError);
    expect(m.createTask).not.toHaveBeenCalled();
  });

  it('si la cola rechaza, lanza (no hay encolado simulado)', async () => {
    m.createTask.mockRejectedValue(new Error('PERMISSION_DENIED'));
    await expect(createTask(params)).rejects.toBeInstanceOf(ColaNoDisponibleError);
  });
});
