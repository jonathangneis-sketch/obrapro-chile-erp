# Checklist de salida a producción — ObraPro Chile

> Lista condensada y ordenada para ejecutar. El detalle paso a paso de cada bloque
> está en `MIGRACION_FIREBASE_PRODUCCION.md` y `CONFIGURACION_FLOW_BILLING.md`.
> Usar junto con `.env.production.template` (raíz del proyecto) para no olvidar
> ninguna variable al configurar Vercel.

---

## Bloque 1 — Firebase de producción

- [ ] Crear proyecto nuevo `obrapro-prod` en Firebase (el `projectId` es inmutable,
      no se puede reutilizar/renombrar el proyecto de desarrollo `estudios-mvp`).
- [ ] Habilitar Authentication (Google, Email/Password, Anonymous) y agregar el
      dominio real a "Authorized domains".
- [ ] Crear Firestore en modo producción, región `southamerica-west1` (Santiago) —
      la región no se puede cambiar después.
- [ ] Habilitar Storage en la misma región.
- [ ] Desplegar `firestore.rules` (reglas v2, multi-tenant por claims) al proyecto
      nuevo: `firebase deploy --only firestore:rules --project prod`.
- [ ] Generar la Service Account del Admin SDK → pegar el JSON en
      `FIREBASE_ADMIN_SDK_KEY` (servidor, nunca en el bundle del cliente).
- [ ] Migrar datos de Firestore (export/import vía `gcloud firestore export/import`).
- [ ] Migrar usuarios de Authentication (`firebase auth:export` / `auth:import`,
      preservando UID y los parámetros de hash de password del proyecto viejo).
- [ ] Confirmar que no quedan referencias hardcodeadas a `estudios-mvp`:
      `grep -rn "estudios-mvp" src/`.
- [ ] Activar plan **Blaze** (pago por uso) — requerido para export/import y para
      Cloud Functions/Storage reales.
- [ ] Configurar backups automáticos de Firestore (schedule diario).

→ Detalle completo: `docs/MIGRACION_FIREBASE_PRODUCCION.md`

---

## Bloque 2 — Billing (Flow)

- [ ] Crear cuenta de comercio en flow.cl.
- [ ] Copiar `apiKey` / `secretKey` desde Panel Flow → Integración.
- [ ] Probar primero en **Sandbox** (`FLOW_BASE_URL=https://sandbox.flow.cl/api`)
      con un túnel ngrok para validar el webhook `/api/billing/webhook` end-to-end:
  - [ ] Se crea `billing_orders/{commerceOrder}` pending → paid.
  - [ ] Se crea `subscriptions/{orgId}` active con `venceEn` a +1 mes.
  - [ ] `GET /api/billing/status` devuelve `plan: "pro"`.
  - [ ] Idempotencia: un segundo webhook con el mismo token no duplica.
- [ ] Pasar a producción: `FLOW_BASE_URL=https://www.flow.cl/api` + credenciales
      reales, y confirmar que `NEXT_PUBLIC_APP_URL` es el dominio HTTPS real.
- [ ] Confirmar que `/api/billing/webhook` es accesible públicamente desde Flow.

→ Detalle completo: `docs/CONFIGURACION_FLOW_BILLING.md`

**Pendiente de código conocido (no bloqueante para lanzar):** falta aplicar
`requirePro(..., "pdfExport")` a los botones de export de APU/presupuesto/
itemizado/cubicaciones/liquidaciones/licitación (hoy solo las 4 memorias
normativas lo tienen), y falta un job de renovación/vencimiento de suscripción.

---

## Bloque 3 — Variables de entorno en Vercel

Usar `.env.production.template` (raíz) como checklist de qué pegar en
**Vercel → Project Settings → Environment Variables → Production**:

- [ ] Firebase cliente (6 vars `NEXT_PUBLIC_FIREBASE_*`).
- [ ] `FIREBASE_ADMIN_SDK_KEY` (JSON completo en una línea, marcado como secreto).
- [ ] `FLOW_API_KEY`, `FLOW_SECRET_KEY`, `FLOW_BASE_URL`.
- [ ] `NEXT_PUBLIC_APP_URL` (dominio real).
- [ ] `RESEND_API_KEY` / `RESEND_FROM_EMAIL` (si no se setea, las invitaciones de
      equipo no se envían por email — no rompe el resto de la app).
- [ ] `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (si no se setea, el
      rate limiter degrada a modo permisivo — revisar si es aceptable para el
      lanzamiento o si hay que crear la base Upstash antes).
- [ ] `ANTHROPIC_API_KEY` y/o `GEMINI_API_KEY` (al menos una, si se va a ofrecer
      el Copiloto IA / Academia en producción).
- [ ] Sentry (`NEXT_PUBLIC_SENTRY_DSN` + `SENTRY_AUTH_TOKEN`/`ORG`/`PROJECT`) si
      se quiere monitoreo de errores en prod — opcional pero recomendado.
- [ ] `NODE_ENV=production`.

---

## Bloque 4 — Verificación end-to-end antes de cortar tráfico

- [ ] `npm run build` pasa limpio con las env vars de producción.
- [ ] Registro de empresa nueva → crea org → setea claim → entra al dashboard.
- [ ] Invitación de equipo → segundo usuario se une → ve los mismos proyectos.
- [ ] Un usuario de la organización A **no** ve datos de la organización B.
- [ ] Flujo de pago completo en sandbox antes de pasar Flow a real.
- [ ] Usuarios migrados pueden iniciar sesión con su contraseña anterior.
- [ ] Política de privacidad y términos publicados (`src/app/legal/`) y enlazados.

---

## Bloque 5 — Post-lanzamiento

- [ ] Monitorear errores 401 / "Missing or insufficient permissions" las primeras
      horas (típico síntoma de `NEXT_PUBLIC_FIREBASE_PROJECT_ID` desalineado).
- [ ] Mantener el proyecto Firebase viejo en solo-lectura unos días como respaldo.
- [ ] Confirmar cuotas y alertas de facturación en GCP (plan Blaze).
