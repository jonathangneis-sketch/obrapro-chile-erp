# Variables de entorno de ObraPro Chile

Lista de los **nombres** que lee el código (`process.env.*` fuera de las pruebas), generada el 25-nov-2026 a partir de `src/`. **Nunca se anotan valores aquí**: viven en Vercel (Production, Preview) y en `.env.local` del equipo, que Git ignora.

Obligatorias para que la aplicación arranque (las valida `src/env.ts`): `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`. El resto es opcional o activa una función concreta; si falta, esa función avisa o queda apagada. `SKIP_ENV_VALIDATION` omite la validación (solo para construir sin credenciales, por ejemplo en CI).

Las variables `NEXT_PUBLIC_*` viajan al navegador: jamás pongas un secreto en ellas.

La plantilla para un clon nuevo es `.env.example` (en la raíz, versionada, sin secretos): cópiala a `.env.local` y completa los valores. Las que pone la plataforma (`NODE_ENV`, `NEXT_RUNTIME`, `VERCEL_ENV`) no van en la plantilla.

**Recomendadas en producción** aunque el código las trate como opcionales: `ALERTAS_EMAIL`, `CRON_SECRET`, `FLOW_BASE_URL` (si se cobra), `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` (o `KV_REST_API_*`).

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

## Indicadores económicos

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `CMF_API_KEY` | no. Llave gratuita de la CMF (api.cmfchile.cl): activa la fuente ALTERNA de UF/UTM cuando mindicador.cl no responde. Sin ella el cron solo usa mindicador.cl | `src/app/api/cron/indicadores-chile/route.ts` |

El cron de indicadores guarda la UF por adelantado (hasta 35 días o el día 9 del mes siguiente, lo que llegue primero, con `anticipado: true`) cada vez que mindicador.cl responde, así que una caída de la fuente no deja un día sin UF: el valor oficial reemplaza al anticipado cuando llega su día. Además completa con la misma serie anual los días sin UF/UTM desde el día 1 de hace 3 meses hasta ayer (así Previred de un período reciente no queda bloqueado por un hueco), y deja un aviso de gravedad baja si el relleno o el guardado anticipado fallan o descartan datos. Por eso mismo, la generación del archivo de Previred exige la UF del día EXACTO del cierre del período (sin tolerancia de días): si no está cargada, responde 409 con el código `UF_NO_ACTUALIZADA` y avisa, en vez de generar el archivo.

## Correo y avisos

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `ALERTAS_EMAIL` | **sí en producción** (el código no la exige): sin ella los avisos de fallas se pierden en un log de 1 hora. Si falta `OPERADORES_PLATAFORMA`, sus direcciones también ven la configuración técnica en Correo y avisos | `src/app/api/salud/correo/route.ts (+2)` |
| `CORREO_RESPONDER_A` | no: dirección de respuesta (Reply-To) de los correos que no traen una propia; sin ella salen sin Reply-To | `src/lib/services/email/transporteResend.ts` |
| `ENLACES_SEGURIDAD_SECRETO` | no: secreto (32+ caracteres) para firmar el enlace «No fui yo». Sin ella se deriva de la clave privada de Firebase Admin | `src/lib/auth/enlaceSeguridad.ts` |
| `OPERADORES_PLATAFORMA` | no: correos (separados por coma) del equipo de OBRA PRO que ven la configuración técnica del correo. Recomendada: sin ella se usa `ALERTAS_EMAIL` | `src/lib/auth/operadorPlataforma.ts` |
| `LIQUIDACION_EMAIL_ADJUNTAR_PDF` | no | `src/lib/services/email/liquidacion.ts` |
| `RESEND_API_KEY` | no | `src/app/api/auth/reset-password/route.ts (+4)` |
| `RESEND_FROM_EMAIL` | no | `src/lib/services/email/transporteResend.ts` |
| `RESEND_FROM_SEGURIDAD` | no: remitente de los avisos de seguridad («¿Fuiste tú?»), con respaldo en `RESEND_FROM_EMAIL` | `src/lib/services/accesoPanelService.ts (+2)` |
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
| `FLOW_BASE_URL` | no (ver nota abajo) | `src/lib/services/flowService.ts` |
| `FLOW_SECRET_KEY` | no | `src/app/api/billing/webhook/route.ts (+1)` |
| `STRIPE_SECRET_KEY` | no | `src/env.ts` |
| `STRIPE_WEBHOOK_SECRET` | no | `src/app/api/webhooks/stripe/route.ts (+1)` |

Nota sobre `FLOW_BASE_URL`: si falta, `flowService.ts` cae al sandbox (`https://sandbox.flow.cl/api`) aunque `FLOW_API_KEY`/`FLOW_SECRET_KEY` sean de producción; el cobro falla con un error engañoso. Producción debería usar `https://www.flow.cl/api`. Decisión del dueño: ¿se vuelve obligatoria en producción (y se incluye en `flowConfigured()`)? Mientras tanto, definirla siempre al activar el cobro.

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

## Solo scripts y pruebas

Estas no las lee la aplicación en ejecución; solo `scripts/`, `next.config.ts` o las pruebas.

| Variable | Obligatoria | Se lee en |
|---|---|---|
| `BASE_URL` | no | `scripts/humo.mjs` (URL base de la prueba de humo; por defecto `http://localhost:3000`) |
| `DRY_RUN` | no | scripts de migración y backfill en `scripts/` (`DRY_RUN=true` simula sin escribir) |
| `GCLOUD_PROJECT` | no | `scripts/migrar-fotos-rdo-storage.mjs` (id del proyecto para Storage) |
| `GENERAR_MUESTRA_PDF` | no | `src/lib/services/pdf/generators/__tests__/memoriaElectricaReactPdf.test.ts` (con `1` la prueba escribe un PDF de muestra a disco; no usar en CI) |
| `GOOGLE_APPLICATION_CREDENTIALS` | no | `scripts/count-rrhh-forks.cjs`, `scripts/migrate-clientes-archivado.cjs` (ruta al JSON de cuenta de servicio) |
| `SENTRY_AUTH_TOKEN` | no | `next.config.ts` (sube sourcemaps a Sentry; sin él esa subida queda desactivada) |
| `SENTRY_ORG` | no | `next.config.ts` (organización de Sentry para la subida de sourcemaps) |
| `SENTRY_PROJECT` | no | `next.config.ts` (proyecto de Sentry para la subida de sourcemaps) |
| `TZ` | no | pruebas de fechas (`lreArchivo.test.ts`, `obligacionPrevisional.test.ts`, `f29Calculator.test.ts`) la cambian a propósito para comprobar que los cálculos no dependen de la zona horaria; en el servidor la fija el proveedor |

## Memoria del build (Vercel)

El build (`npm run build` = `next build --webpack`) es pesado. El 8-dic-2026 un despliegue murió con `out_of_memory` (SIGKILL) y se resolvió volviendo a desplegar. Qué está hecho y qué falta:

- **En el código** (`next.config.ts`): se evaluó `experimental.webpackMemoryOptimizations` y se descartó. Medido el 10-dic-2026 en un entorno de 8 GB, el pico de memoria fue casi igual con y sin la opción (5.712 MB vs 5.846 MB, 2 % menos) y ninguna de las dos compilaciones terminó, así que no hay evidencia de que ayude. Next la marca como experimental.
- **En CI** (`.github/workflows/ci.yml` y `ci-e2e.yml`): `NODE_OPTIONS=--max-old-space-size=6144`, puesto como variable del paso, no en el script. Por eso `package.json` NO lleva `NODE_OPTIONS` en el script `build`: la sintaxis `VAR=valor comando` no funciona en Windows (los `.bat` del equipo corren en PC) y `cross-env` no es una dependencia.
- **Recomendación para Vercel (pendiente, la hace el dueño)**: en Project Settings → Environment Variables agregar `NODE_OPTIONS` = `--max-old-space-size=6144` para el entorno Production (y Preview si se usa). Es el mismo valor que ya usa el CI; no subirlo más (el contenedor de build estándar de Vercel tiene unos 8 GB en total —dato de su documentación, no verificado en este proyecto— y el heap es solo una parte), porque un valor mayor puede volver a terminar en SIGKILL en lugar de un error de heap. Esta variable solo afecta al build y al runtime de Node, no es un secreto.
- **Sin comprobar**: el efecto de `NODE_OPTIONS` no se ha medido en Vercel. Tras aplicarlo, comparar en los siguientes despliegues si vuelve a aparecer `out_of_memory`.

## Mantener esta lista

Al agregar una variable nueva al código, súmala aquí en el mismo cambio (solo el nombre y para qué sirve). Para regenerar la tabla: `grep -rhoE "process\.env\.[A-Z0-9_]+" src --include=*.ts --include=*.tsx | sort -u`.
