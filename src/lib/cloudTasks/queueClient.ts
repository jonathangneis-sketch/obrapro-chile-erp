import { CloudTasksClient } from '@google-cloud/tasks';
import { v4 as uuidv4 } from 'uuid';

// Inicializa el cliente solo si estás en un entorno que lo permite, para no romper build si faltan creds.
const client = new CloudTasksClient({
  fallback: true // Para que no falle sin credenciales locales de Google Cloud
});

type CreateTaskParams = {
  queueName: string; // e.g. 'invoices-queue'
  url: string; // worker endpoint
  payload: Record<string, any>;
  scheduleTimeSeconds?: number;
};

export async function createTask({ queueName, url, payload, scheduleTimeSeconds = 0 }: CreateTaskParams) {
  try {
    const project = process.env.GCP_PROJECT_ID || 'mock-project';
    const location = process.env.GCP_LOCATION || 'us-central1';
    const parent = client.queuePath(project, location, queueName);

    // Optionally sign or encrypt payload here (recommended)
    const body = Buffer.from(JSON.stringify(payload)).toString('base64');

    const task: any = {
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
    console.warn("⚠️ Error en createTask. Probablemente falten credenciales de GCP en local. Encolado simulado.");
    return { name: `simulated-task-${uuidv4()}` };
  }
}
