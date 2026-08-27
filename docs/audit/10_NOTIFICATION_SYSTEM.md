# 10 NOTIFICATION SYSTEM

## 1. Motor de Notificaciones
- **[INCIERTO / NO ENCONTRADO]** En la inspección de la capa `services/` y `engines/`, no se ha encontrado un `NotificationEngine` robusto y centralizado o un sistema de colas (RabbitMQ/PubSub) que dispare correos/WhatsApp automáticamente.
- Sí existe la carpeta `src/lib/services/email/` lo cual indica integración para enviar correos transaccionales directos.

## 2. Alertas y Vencimientos
- **Base:** `alertasVencimientoService.ts` y `vencimientosRRHHService.ts`.
- Las alertas (Ej: "La boleta de garantía vence en 5 días" o "El contrato del trabajador X finaliza mañana") no se gestionan vía Push/Email pasivo, sino de forma **Reactiva** en la UI.
- El Dashboard de la aplicación carga componentes (ej. `RRHHSemaphoreWidget` y alertas de DOM) que consultan el backend en tiempo real para mostrar las alertas rojas en pantalla.

## 3. Gap Analysis
Para llegar al grado "Enterprise", OBRAPro requerirá:
1. Una integración central con CRON (ej. Google Cloud Tasks, el cual tiene una carpeta en `src/lib/cloudTasks` pero está sub-utilizado).
2. Un worker diario que evalúe `alertasVencimientoService.ts` y dispare notificaciones a una API como SendGrid o Twilio WhatsApp (recomendado para constructoras en terreno).
