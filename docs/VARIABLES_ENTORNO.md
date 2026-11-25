# Variables de entorno de ObraPro Chile

Lista de los **nombres** que lee el código (`process.env.*` fuera de las pruebas), generada el 25-nov-2026 a partir de `src/`. **Nunca se anotan valores aquí**: viven en Vercel (Production, Preview) y en `.env.local` del equipo, que Git ignora.

Obligatorias para que la aplicación arranque (las valida `src/env.ts`): `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`. El resto es opcional o activa una función concreta; si falta, esa función avisa o queda apagada. `SKIP_ENV_VALIDATION` omite la validación (solo para construir sin credenciales, por ejemplo en CI).

Las variables `NEXT_PUBLIC_*` viajan al navegador: jamás pongas un secreto en ellas.

## Firebase

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `CLOUD_TASKS_QUEUE` | no | `src/app/api/v1/finance/invoices/route.ts` |
| `FIREBASE_ADMIN_SDK_KEY` | no | `src/lib/infrastructure/credencialesAdmin.ts (+1)` |
| `FIREBASE_AUTH_EMULATOR_HOST` | no | `src/app/api/portal/login/route.ts (+3)` |
| `FIREBASE_CLIENT_EMAIL` | sí | `src/scripts/seed-demo.ts (+2)` |
| `FIREBASE_PRIVATE_KEY` | sí | `src/scripts/seed-demo.ts (+2)` |
| `FIREBASE_PROJECT_ID` | sí | `src/scripts/backfill-gastos-ocid.ts (+1)` |
| `GCP_LOCATION` | no | `src/lib/infrastructure/backgroundWorker.ts (+1)` |
| `GCP_PRIVATE_KEY` | no | `src/lib/infrastructure/backgroundWorker.ts` |
| `GCP_PROJECT_ID` | no | `src/lib/infrastructure/backgroundWorker.ts (+2)` |
| `GCP_QUEUE_NAME` | no | `src/lib/infrastructure/backgroundWorker.ts` |
| `GCP_SERVICE_ACCOUNT_EMAIL` | no | `src/lib/infrastructure/backgroundWorker.ts` |
| `INVOICE_WORKER_URL` | no | `src/app/api/v1/finance/invoices/route.ts` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | sí | `src/app/api/portal/login/route.ts (+4)` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | no | `src/lib/firebase.ts (+1)` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | no | `src/lib/firebase.ts (+1)` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | no | `src/lib/firebase.ts (+1)` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | sí | `src/scripts/seed-demo.ts (+6)` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | no | `src/lib/firebase.ts (+2)` |
| `TASKS_HMAC_KEY` | no | `src/workers/invoiceWorker.ts` |

## Correo y avisos

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `ALERTAS_EMAIL` | no | `src/app/api/salud/correo/route.ts (+1)` |
| `LIQUIDACION_EMAIL_ADJUNTAR_PDF` | no | `src/lib/services/email/liquidacion.ts` |
| `RESEND_API_KEY` | no | `src/app/api/auth/reset-password/route.ts (+4)` |
| `RESEND_FROM_EMAIL` | no | `src/lib/services/email/transporteResend.ts` |
| `RESEND_FROM_LIQUIDACIONES` | no | `src/lib/services/email/portalTrabajador.ts (+1)` |
| `RESEND_FROM_REPORTES` | no | `src/lib/services/email/reporteSemanal.ts` |
| `SMTP_FROM` | no | `src/lib/services/email/transporteSmtp.ts` |
| `SMTP_HOST` | no | `src/lib/services/email/transporteSmtp.ts` |
| `SMTP_PASS` | no | `src/lib/services/email/transporteSmtp.ts` |
| `SMTP_PORT` | no | `src/lib/services/email/transporteSmtp.ts` |
| `SMTP_USER` | no | `src/lib/services/email/transporteSmtp.ts` |

## Pagos

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `FLOW_API_KEY` | no | `src/lib/services/flowService.ts` |
| `FLOW_BASE_URL` | no | `src/lib/services/flowService.ts` |
| `FLOW_SECRET_KEY` | no | `src/app/api/billing/webhook/route.ts (+1)` |
| `STRIPE_SECRET_KEY` | no | `src/env.ts` |
| `STRIPE_WEBHOOK_SECRET` | no | `src/app/api/webhooks/stripe/route.ts (+1)` |

## IA

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `ANTHROPIC_API_KEY` | no | `src/app/api/ia/copilot/route.ts` |
| `ANTHROPIC_MODEL` | no | `src/app/api/ia/copilot/route.ts` |
| `GEMINI_API_KEY` | no | `src/app/api/ai/route.ts (+4)` |
| `GEMINI_MODEL` | no | `src/lib/ai/asistentes/gemini.ts` |
| `OPENWEATHER_API_KEY` | no | `src/app/api/integraciones/openweather/route.ts` |

## SII y mercado público

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `MERCADO_PUBLICO_TICKET` | no | `src/app/api/mercadopublico/route.ts (+1)` |
| `SII_AMBIENTE` | no | `src/lib/services/sii/dteXml.ts` |
| `SII_CERT_PASSWORD` | no | `src/env.ts` |
| `SII_HOMOLOG_ENDPOINT` | no | `src/workers/invoiceProcessor.ts` |
| `SII_PROD_ENDPOINT` | no | `src/workers/invoiceProcessor.ts` |

## Protección, límites y sesión

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `CRON_SECRET` | no | `src/lib/infrastructure/apiError.ts (+1)` |
| `INTEGRACIONES_SECRET_KEY` | no | `src/lib/services/sii/proveedores/credenciales.ts` |
| `KV_REST_API_TOKEN` | no | `src/lib/infrastructure/rateLimiterFactory.ts` |
| `KV_REST_API_URL` | no | `src/lib/infrastructure/rateLimiterFactory.ts` |
| `NEXT_PUBLIC_MFA_TOTP` | no | `src/lib/auth/mfaPolicy.ts` |
| `NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY` | no | `src/lib/firebase.ts` |
| `STAGING_PASSWORD` | no | `src/middleware.ts` |
| `UPSTASH_REDIS_REST_TOKEN` | no | `src/lib/infrastructure/rateLimiterFactory.ts (+1)` |
| `UPSTASH_REDIS_REST_URL` | no | `src/lib/infrastructure/rateLimiterFactory.ts (+1)` |

## Aplicación y entorno

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `N8N_SYNC_WEBHOOK` | no | `src/lib/infrastructure/sync-engine.ts` |
| `N8N_WEBHOOK_URL` | no | `src/app/api/webhooks/n8n/route.ts` |
| `NEXT_PUBLIC_APP_URL` | no | `src/middleware.ts (+9)` |
| `NEXT_PUBLIC_SENTRY_DSN` | no | `src/instrumentation.ts (+1)` |
| `NEXT_PUBLIC_USE_EMULATORS` | no | `src/lib/firebase.ts (+1)` |
| `NEXT_RUNTIME` | no | `src/instrumentation.ts` |
| `NODE_ENV` | no | `src/components/DebugErrorBoundary.tsx (+19)` |
| `PORTAL_IMPERSONACION_DEV` | no | `src/lib/auth/apiSession.ts` |
| `SKIP_ENV_VALIDATION` | no | `src/env.ts` |
| `VERCEL_ENV` | no | `src/app/robots.ts (+2)` |
| `VERCEL_PROJECT_URL` | no | `src/lib/infrastructure/backgroundWorker.ts` |

## Otras

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `FIRESTORE_EMULATOR_HOST` | no | `src/lib/infrastructure/credencialesAdmin.ts (+1)` |

## Mantener esta lista

Al agregar una variable nueva al código, súmala aquí en el mismo cambio (solo el nombre y para qué sirve). Para regenerar la tabla: `grep -rhoE "process\.env\.[A-Z0-9_]+" src --include=*.ts --include=*.tsx | sort -u`.
