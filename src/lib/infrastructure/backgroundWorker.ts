import { CloudTasksClient } from "@google-cloud/tasks";

/**
 * Servicio de encolamiento de tareas en background usando Google Cloud Tasks.
 * 
 * Este modelo de chunking/background soluciona los problemas de timeout de Vercel
 * (10s a 60s) al procesar licitaciones pesadas o sincronizaciones masivas.
 * 
 * Prerrequisitos (Infraestructura AR2):
 * 1. Activar Cloud Tasks API en GCP.
 * 2. Crear una cola (ej: `gcloud tasks queues create obrapro-tasks --location=us-central1`).
 * 3. Setear variables de entorno en Vercel:
 *    - GCP_PROJECT_ID
 *    - GCP_LOCATION
 *    - GCP_QUEUE_NAME
 *    - GCP_SERVICE_ACCOUNT_EMAIL
 *    - GCP_PRIVATE_KEY
 *    - VERCEL_PROJECT_URL (URL base de la app, ej: https://obrapro-chile.vercel.app)
 */

let tasksClient: CloudTasksClient | null = null;

function getClient(): CloudTasksClient {
  if (!tasksClient) {
    tasksClient = new CloudTasksClient({
      projectId: process.env.GCP_PROJECT_ID,
      credentials: {
        client_email: process.env.GCP_SERVICE_ACCOUNT_EMAIL,
        private_key: process.env.GCP_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      },
    });
  }
  return tasksClient;
}

export async function enqueueBackgroundJob(
  workerRoute: string, // ej: "/api/tasks/procesar-licitacion"
  payload: Record<string, unknown>,
  delaySeconds: number = 0
) {
  const projectId = process.env.GCP_PROJECT_ID;
  const location = process.env.GCP_LOCATION || "us-central1";
  const queue = process.env.GCP_QUEUE_NAME || "obrapro-tasks";
  const baseUrl = process.env.VERCEL_PROJECT_URL || "http://localhost:3000";

  if (!projectId || !process.env.GCP_SERVICE_ACCOUNT_EMAIL) {
    console.warn("[BackgroundWorker] Credenciales de GCP no configuradas. Simulando tarea en modo síncrono (solo dev).");
    return;
  }

  const client = getClient();
  const parent = client.queuePath(projectId, location, queue);
  const url = `${baseUrl}${workerRoute}`;

  const task: {
    httpRequest: {
      httpMethod: "POST";
      url: string;
      headers: Record<string, string>;
      body: string;
    };
    scheduleTime?: { seconds: number };
  } = {
    httpRequest: {
      httpMethod: "POST",
      url,
      headers: {
        "Content-Type": "application/json",
        // Aquí podríamos añadir un header de validación (ej: un Shared Secret)
        "Authorization": `Bearer ${process.env.CRON_SECRET || ''}`
      },
      body: Buffer.from(JSON.stringify(payload)).toString("base64"),
    },
  };

  if (delaySeconds > 0) {
    task.scheduleTime = {
      seconds: delaySeconds + Date.now() / 1000,
    };
  }

  try {
    const [response] = await client.createTask({ parent, task });
    console.log(`[BackgroundWorker] Tarea encolada en ${response.name} hacia ${url}`);
    return response.name;
  } catch (error) {
    console.error("[BackgroundWorker] Error al encolar tarea:", error);
    throw error;
  }
}
