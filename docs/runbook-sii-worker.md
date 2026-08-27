# Runbook: Worker de Emisión SII (Cloud Tasks + Cloud Function)

## Objetivo
Procesar encolado de facturas (DTE) de forma asíncrona, con reintentos y DLQ.

## Componentes
- Next.js API Route: `/api/v1/finance/invoices` (encola)
- Cloud Tasks queue: `invoices-queue`
- Worker: Cloud Function / Cloud Run (`invoiceWorker`)
- Secret Manager: certificados SII por tenant
- Pub/Sub / Notifications: alertas en caso de DLQ

## Comandos Operativos (Local y Despliegue)

### 1. Testear Worker Localmente
Puedes levantar un emulador para enviar un payload y probar la firma XML antes de enviar la task a la nube:
```bash
# Iniciar emulador local del worker
npm run worker:dev

# Enviar curl de prueba (simulando tarea de Cloud Tasks)
curl -X POST http://localhost:8080/ \
  -H "Content-Type: application/json" \
  -H "X-CloudTasks-QueueName: test-queue" \
  -d '{"invoiceId": "TEST-001", "tenantId": "empresa-demo"}'
```

### 2. Despliegue del Worker a Cloud Run
```bash
# Construir imagen de contenedor
gcloud builds submit --tag gcr.io/PROJECT_ID/invoice-worker

# Desplegar en Cloud Run (Asegurar que Service Account tiene roles de Secret Manager y Datastore/Firestore)
gcloud run deploy invoice-worker \
  --image gcr.io/PROJECT_ID/invoice-worker \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated # O requerir auth OIDC desde Cloud Tasks
```

### 3. Creación y Gestión de la Cola (Cloud Tasks)
```bash
# Crear la cola
gcloud tasks queues create invoices-queue --location=us-central1

# Ver la cola
gcloud tasks queues describe invoices-queue --location=us-central1
```

## Reintentos y DLQ
- Si hay errores 5xx en SII: Cloud Tasks reintentará automáticamente.
- Si la tarea llega a DLQ: revisar topic `invoices-dlq` y ejecutar playbook manual.

## Pasos ante Caída del SII (503 Service Unavailable)
1. **Activar feature flag**: detener emisión síncrona en el frontend.
2. **Pausar la cola**: `gcloud tasks queues pause invoices-queue --location=us-central1`
3. **Verificar Cloud Tasks**: `gcloud tasks queues list` y `gcloud tasks tasks list`.
4. **Notificar**: Alertar a stakeholders (Slack `#ops`).
5. **Reanudar la cola**: `gcloud tasks queues resume invoices-queue --location=us-central1`

## Rollback
- Si el worker falla masivamente por un error de código, pausar la cola inmediatamente.
- Revertir a la versión anterior en Cloud Run:
```bash
gcloud run services update-traffic invoice-worker --to-revisions=PREVIOUS_REVISION_NAME=100
```
- Permitir descarga manual de XML en frontend como contingencia.

## Contactos
- DevOps: devops@empresa.cl
- Soporte SII: soporte@empresa.cl
