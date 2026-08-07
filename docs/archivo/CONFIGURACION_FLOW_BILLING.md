# Configuración de Billing (Flow) — ObraPro Chile

> Cómo activar el cobro de suscripciones con **Flow** (pasarela chilena). El código
> ya está implementado y testeado (`src/__tests__/billing.test.ts`). Esto es lo que
> falta para que funcione end-to-end: configurar credenciales y registrar el webhook.

---

## 1. Crear cuenta y obtener credenciales

1. Crear cuenta de comercio en **flow.cl**.
2. En el panel de Flow → **Integración** → copiar:
   - **apiKey** → `FLOW_API_KEY`
   - **secretKey** → `FLOW_SECRET_KEY`
3. Flow tiene dos ambientes:
   - **Sandbox** (pruebas): `https://sandbox.flow.cl/api`
   - **Producción**: `https://www.flow.cl/api`

---

## 2. Variables de entorno

En `.env.local` (dev) y en el host de producción (Vercel/etc.):

```bash
FLOW_API_KEY=tu_api_key
FLOW_SECRET_KEY=tu_secret_key
FLOW_BASE_URL=https://sandbox.flow.cl/api      # cambiar a www.flow.cl/api en prod
NEXT_PUBLIC_APP_URL=https://app.obrapro.cl     # usado para urlConfirmation/urlReturn
```

> Sin `FLOW_API_KEY` + `FLOW_SECRET_KEY`, `/api/billing/checkout` responde 503
> ("Pasarela no configurada") — comportamiento intencional y seguro.

---

## 3. Registrar el webhook en Flow

Flow llama a tu servidor cuando un pago se confirma. La URL de confirmación se
envía automáticamente en cada pago como `urlConfirmation`:

```
https://app.obrapro.cl/api/billing/webhook
```

No requiere configuración extra en el panel de Flow (se pasa por pago), pero el
dominio **debe ser público y accesible** (en local, usar un túnel tipo ngrok para
probar el webhook).

---

## 4. Cómo funciona el flujo (ya implementado)

```
Usuario → /dashboard/billing → "Suscribirme a Pro"
   │
   ├─ POST /api/billing/checkout
   │     · verifica sesión + membresía de la org
   │     · crea pago en Flow (createFlowPayment)
   │     · guarda billing_orders/{commerceOrder} estado="pending"
   │     · devuelve redirectUrl → el cliente va a Flow a pagar
   │
   └─ (usuario paga en Flow)
         │
         └─ Flow → POST /api/billing/webhook
               · verifica firma HMAC del body
               · RE-CONSULTA el estado real a Flow (getFlowPaymentStatus) ← no confía en el body
               · valida monto >= plan y commerceOrder coincide ← anti-fraude
               · idempotente (no reactiva si ya estaba paid)
               · activa subscriptions/{orgId} estado="active", venceEn=+1 mes

Lectura del estado: GET /api/billing/status (Bearer idToken) → plan actual.
Reglas: subscriptions = lectura solo del miembro; escritura solo Admin SDK.
```

---

## 5. Probar en Sandbox (antes de prod)

1. Configurar las env con las credenciales de **sandbox** y `FLOW_BASE_URL=https://sandbox.flow.cl/api`.
2. Levantar la app + un túnel público al `/api/billing/webhook` (ngrok).
3. En `/dashboard/billing`, suscribirse a Pro → completar el pago de prueba en Flow.
4. Verificar:
   - [ ] Se creó `billing_orders/{commerceOrder}` con estado `pending` → luego `paid`.
   - [ ] Se creó `subscriptions/{orgId}` con estado `active` y `venceEn` a +1 mes.
   - [ ] `GET /api/billing/status` devuelve `plan: "pro"`.
   - [ ] Un segundo webhook con el mismo token NO duplica (idempotencia).
   - [ ] Un pago por monto menor NO activa (probar en sandbox si es posible).

---

## 6. Pasar a producción

- [ ] Cambiar `FLOW_BASE_URL` a `https://www.flow.cl/api` y usar credenciales de prod.
- [ ] Confirmar que `NEXT_PUBLIC_APP_URL` apunta al dominio real (HTTPS).
- [ ] Verificar que `/api/billing/webhook` es accesible públicamente.

---

## 7. Enforcement del plan (implementado) y lo que falta

**Fuente única de límites:** `types/billing.ts` → `PLAN_LIMITS` (maxProyectos, ia,
pdfExport) + `planLimits(plan)`.

**Server-side (a prueba de bypass):**
- `lib/services/planService.ts` → `getActivePlan(orgId)` resuelve el plan real
  desde `subscriptions` (degrada a `free` si no hay, no activa o vencida).
- **Copiloto IA** (`/api/ia/copilot`): bloqueado a plan Pro (403 + `upgrade:true`
  para plan free). Tests en `iaCopilotGate.test.ts` y `planService.test.ts`.

**Cliente (UX):** hook `useSubscription()` expone `plan`, `isPro`, `canUseIA`,
`canExportPdf`, `maxProyectos` para mostrar candados / prompts de upgrade.

- **Límite de proyectos del plan free (1) ENFORCED server-side**: la creación pasa
  solo por `POST /api/projects` (Admin SDK, cuenta los existentes y rechaza con 403
  si se alcanzó el límite). La regla Firestore `proyectos create: if false` hace que
  sea no-burlable (no se puede crear directo desde el cliente). Tests en
  `projectsApi.test.ts`. La página `/dashboard/proyectos/nuevo` usa el endpoint y
  redirige a `/dashboard/billing` al toparse con el límite.

**Gate de exportación PDF (UX, no seguridad):** primitivo reutilizable
`hooks/useProGate.ts` → `requirePro(action, "pdfExport")`. Aplicado a las 4
memorias normativas (eléctrico, gas, sanitario, térmico). El PDF se genera
client-side, así que esto es un NUDGE de upgrade, no enforcement duro.

**Falta (honesto):**
- Aplicar el mismo `requirePro(..., "pdfExport")` a los demás botones de export
  (APU, presupuesto, itemizado, cubicaciones, liquidaciones, licitación, etc.) —
  es el mismo one-liner por botón, mecánico.
- **Renovación / vencimiento**: `subscriptions.venceEn` se setea a +1 mes; falta
  un job que marque `past_due` y/o re-cobre. Hoy `/api/billing/status` degrada a
  `past_due` de forma perezosa al consultarse vencida.
- **Recibo / comprobante** por email al pagar.
