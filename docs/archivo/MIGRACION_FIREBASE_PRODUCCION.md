# Migración a Firebase de Producción — ObraPro Chile

> Objetivo: dejar de usar el proyecto `estudios-mvp` (nombre de experimento académico)
> y mover los datos a un proyecto de producción con nombre real, reglas v2
> desplegadas y configuración limpia. Bloquea cualquier venta a empresa mediana.
>
> **Importante:** un proyecto de Firebase NO se puede renombrar. El `projectId`
> es inmutable. Hay que **crear un proyecto nuevo y migrar**.

---

## Resumen de la decisión

- **Proyecto nuevo sugerido:** `obrapro-prod` (o `obrapro-cl`).
- **Estrategia:** crear proyecto → desplegar reglas v2 → migrar datos → repuntar
  variables de entorno → verificar → cortar tráfico al nuevo.
- **Downtime:** mínimo si se hace en ventana de baja actividad. Las sesiones
  activas se invalidan al cambiar `projectId` (cambia el issuer/audience del JWT),
  por lo que todos los usuarios deberán volver a iniciar sesión — esperado y aceptable.

---

## Pre-requisitos

- [ ] `firebase-tools` actualizado (`npm i -g firebase-tools`, ya está en devDependencies).
- [ ] `gcloud` CLI instalado y autenticado (para export/import de Firestore).
- [ ] Acceso de Owner a la cuenta de facturación de Google Cloud.
- [ ] Plan **Blaze** (pago por uso) en el proyecto nuevo — requerido para export/import
      de Firestore y para Cloud Functions/Storage en producción.

---

## Paso 1 — Crear el proyecto de producción

```bash
# Crear el proyecto (o hazlo desde console.firebase.google.com)
firebase projects:create obrapro-prod --display-name "ObraPro Chile"

# Vincularlo localmente con un alias
firebase use --add
# → elige obrapro-prod, alias: "prod"
# (el proyecto viejo queda como alias "default" o "dev")
```

Verifica `​.firebaserc`:

```json
{
  "projects": {
    "default": "estudios-mvp",
    "prod": "obrapro-prod"
  }
}
```

---

## Paso 2 — Habilitar servicios en el proyecto nuevo

En la consola de Firebase (`console.firebase.google.com` → obrapro-prod):

- [ ] **Authentication** → habilitar proveedores: Google, Email/Password, Anonymous.
- [ ] **Firestore Database** → crear en modo producción, región `southamerica-west1`
      (Santiago) para latencia y residencia de datos en Chile.
- [ ] **Storage** → habilitar, misma región.
- [ ] **Authorized domains** (Authentication → Settings) → agregar el dominio real
      de producción (ej. `app.obrapro.cl`) y `localhost` para dev.

> La región de Firestore **no se puede cambiar** después. Elegir `southamerica-west1`
> es relevante para la futura conversación de residencia de datos con clientes
> (y para la Ley 21.719).

---

## Paso 3 — Desplegar las reglas v2 al proyecto nuevo

Las reglas multi-tenant (claims-based) ya están en `firestore.rules`.

```bash
firebase deploy --only firestore:rules --project prod
```

- [ ] Confirmar en consola que las reglas activas son las v2 (con
      `request.auth.token.organizationId`).
- [ ] Desplegar índices si existen: `firebase deploy --only firestore:indexes --project prod`.

---

## Paso 4 — Service Account del Admin SDK (server)

Las API routes (`/api/auth/claims`, `/api/org/invite`, `/api/org/join`) usan el
Admin SDK vía `FIREBASE_ADMIN_SDK_KEY`.

- [ ] En la consola de GCP del proyecto nuevo → IAM → Service Accounts → crear/usar
      la cuenta `firebase-adminsdk@obrapro-prod.iam.gserviceaccount.com`.
- [ ] Generar una clave JSON nueva.
- [ ] Guardarla como **string JSON** en la variable `FIREBASE_ADMIN_SDK_KEY` del
      entorno de producción (Vercel/host). **NUNCA** commitearla al repo.

---

## Paso 5 — Migrar los datos de Firestore

```bash
# 1. Exportar desde el proyecto viejo a un bucket de Cloud Storage
gcloud config set project estudios-mvp
gcloud firestore export gs://estudios-mvp.appspot.com/backup-$(date +%Y%m%d)

# 2. Dar permiso al proyecto nuevo para leer ese bucket (o copiar el bucket)
#    Opción simple: copiar el export a un bucket del proyecto nuevo
gsutil -m cp -r gs://estudios-mvp.appspot.com/backup-YYYYMMDD \
  gs://obrapro-prod.appspot.com/import/

# 3. Importar al proyecto nuevo
gcloud config set project obrapro-prod
gcloud firestore import gs://obrapro-prod.appspot.com/import/backup-YYYYMMDD
```

- [ ] Verificar conteo de documentos en colecciones clave (`proyectos`,
      `organizaciones`, `users`, `apus`, `resources`).

> **Nota multi-tenant:** los usuarios migrados conservan su `organizationId` en
> `users/{uid}` y su membresía en `organizaciones/{orgId}.members`. Al primer login
> en producción, `AuthContext.ensureOrgClaim` les volverá a setear el custom claim
> contra el proyecto nuevo (los claims **no** se exportan con Firestore — viven en
> Firebase Auth y se regeneran solos). No requiere migración manual de claims.

---

## Paso 6 — Migrar los usuarios de Authentication

Los claims se regeneran, pero las **cuentas** de Auth sí hay que migrarlas:

```bash
# Exportar usuarios del proyecto viejo
firebase auth:export usuarios.json --project default

# Importar al nuevo (preserva uid → mantiene el match con users/{uid} y members)
firebase auth:import usuarios.json --project prod \
  --hash-algo=SCRYPT \
  --hash-key=<key> --salt-separator=<sep> --rounds=8 --mem-cost=14
```

- [ ] Los parámetros de hash (`hash-key`, `salt-separator`) se obtienen en
      consola → Authentication → ⋮ → Configuración de hash de contraseña del
      proyecto **viejo**. Críticos para que las contraseñas existentes sigan funcionando.
- [ ] **Preservar los UID** es esencial: `users/{uid}` y `members[uid]` dependen de
      que el uid no cambie. `auth:import` los preserva por defecto.

---

## Paso 7 — Repuntar las variables de entorno

En el host de producción (Vercel / similar), reemplazar **todas** estas con los
valores del proyecto nuevo (Project Settings → General → tus apps):

```bash
# Cliente (públicas)
NEXT_PUBLIC_FIREBASE_API_KEY=...           # del proyecto obrapro-prod
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=obrapro-prod.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=obrapro-prod
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=obrapro-prod.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Servidor (secretas — NO commitear)
FIREBASE_ADMIN_SDK_KEY={...json del service account...}
```

- [ ] `NEXT_PUBLIC_FIREBASE_PROJECT_ID` también lo usa `apiAuth.ts` para validar el
      issuer/audience del JWT (JWKS de Google). Debe coincidir o todas las API
      routes devolverán 401.
- [ ] Revisar que no queden referencias hardcodeadas a `estudios-mvp` en el código:

```bash
grep -rn "estudios-mvp" src/
```

---

## Paso 8 — Verificación end-to-end (antes de cortar tráfico)

Con las env vars de prod apuntando al proyecto nuevo:

- [ ] `npm run build` pasa limpio.
- [ ] Registro de empresa nueva → crea org → setea claim → entra al dashboard.
- [ ] Generar link de invitación → segundo usuario (otra cuenta) se une → ve los
      mismos proyectos (aislamiento correcto).
- [ ] Un usuario de org A **no** ve datos de org B.
- [ ] Tests de reglas contra el emulador (no tocan prod):
      `firebase emulators:start --only firestore` + `npm run test -- firestore.rules`.
- [ ] Los usuarios migrados pueden iniciar sesión con su contraseña anterior.

---

## Paso 9 — Corte y post-migración

- [ ] Apuntar el dominio de producción al deploy con las nuevas env vars.
- [ ] Monitorear errores 401 / "Missing or insufficient permissions" las primeras horas.
- [ ] Mantener `estudios-mvp` en solo-lectura unos días como respaldo; no borrar
      hasta confirmar estabilidad.
- [ ] Configurar **backups automáticos** de Firestore en el proyecto nuevo
      (Firestore → Backups → schedule diario).

---

## Checklist de seguridad de producción (rápido)

- [ ] Reglas v2 desplegadas (no las de Fase 1 con `org_+uid`).
- [ ] `FIREBASE_ADMIN_SDK_KEY` solo en variables de entorno del servidor, nunca en el bundle.
- [ ] App Check habilitado (opcional pero recomendado) para frenar abuso de la API pública.
- [ ] Cuota y alertas de facturación configuradas (plan Blaze).
- [ ] Política de privacidad publicada y enlazada (ver `POLITICA_PRIVACIDAD.md`).
