import { CloudTasksClient } from '@google-cloud/tasks';
import { v4 as uuidv4 } from 'uuid';

// Inicializa el cliente solo si estás en un entorno que lo permite, para no romper build si faltan creds.
const client = new CloudTasksClient({
  fallback: true // Para que no falle sin credenciales locales de Google Cloud
});

/**
 * La cola no está configurada o no respondió. Hasta nov-2026, en ese caso
 * `createTask` devolvía una tarea inventada (`simulated-task-…`) y la ruta de
 * facturas respondía 202 «ok»: el usuario creía que su factura quedaba en cola
 * y nunca se emitía. Ahora el fallo sube hasta quien llama.
 */
export class ColaNoDisponibleError extends Error {
  constructor(motivo: string) {
    super(`Cola de tareas no disponible: ${motivo}`);
    this.name = 'ColaNoDisponibleError';
  }
}

type CreateTaskParams = {
  queueName: string; // e.g. 'invoices-queue'
  url: string; // worker endpoint
  payload: Record<string, unknown>;
  scheduleTimeSeconds?: number;
};

export async function createTask({ queueName, url, payload, scheduleTimeSeconds = 0 }: CreateTaskParams) {
  const project = process.env.GCP_PROJECT_ID;
  if (!project) throw new ColaNoDisponibleError('falta GCP_PROJECT_ID');
  try {
    const location = process.env.GCP_LOCATION || 'us-central1';
    const parent = client.queuePath(project, location, queueName);

    // Optionally sign or encrypt payload here (recommended)
    const body = Buffer.from(JSON.stringify(payload)).toString('base64');

    const task: {
      httpRequest: {
        httpMethod: 'POST';
        url: string;
        headers: Record<string, string>;
        body: string;
      };
      scheduleTime?: { seconds: number };
    } = {
      httpRequest: {
        httpMethod: 'POST',
        url,
        headers: {
          'Content-Type': 'application/json',
          'X-Task-Id': uuidv4(),
          // Optionally include HMAC header for worker verification
        },
        body,
      },
    };

    if (scheduleTimeSeconds && scheduleTimeSeconds > 0) {
      task['scheduleTime'] = { seconds: scheduleTimeSeconds };
    }

    const request = { parent, task };
    const [response] = await client.createTask(request);
    return response;
  } catch (error) {
    console.error('[cloudTasks] No se pudo crear la tarea:', error);
    throw new ColaNoDisponibleError('falló la creación de la tarea');
  }
}
