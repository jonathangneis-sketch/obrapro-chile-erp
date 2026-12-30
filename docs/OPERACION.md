# Operación de ObraPro Chile — guía para el dueño

**Para quién:** Tatan (no técnico). **Fecha:** 11-dic-2026.
Todo lo de este documento son **acciones tuyas en pantallas de Firebase, Vercel o GitHub** (nadie más puede hacerlas por ti), o comandos cortos que pegas tal cual. Si un nombre de botón se ve distinto en tu pantalla, busca el más parecido: las consolas cambian de texto de vez en cuando.

> Regla de oro antes de cobrar a clientes: **respaldo encendido, alertas probadas y un plan de vuelta atrás**. Los tres puntos de abajo (1, 2 y 3) son lo mínimo.

---

## 1. Respaldo de la base de datos (Firestore)

Hoy **no hay respaldo**: si un error borra o pisa datos de clientes, no se puede deshacer. Se arregla con dos cosas.

### 1.1 Encender la recuperación a un punto en el tiempo (PITR)
Permite "volver" la base a cualquier minuto de los últimos 7 días.

1. Entra a <https://console.firebase.google.com> y abre el proyecto de ObraPro.
2. Menú izquierdo: **Build** > **Firestore Database**.
3. Arriba, pestaña **Disaster recovery** (Recuperación ante desastres).
4. En **Point-in-time recovery**, pulsa **Enable** (Habilitar) y confirma.
5. Verifica: debe decir **Enabled** con la ventana de **7 days**.

> Requiere que el proyecto tenga facturación activada (plan Blaze) y tiene un costo pequeño de almacenamiento. Si la consola te lo pide, es normal. *(No pude confirmar el costo exacto desde aquí: míralo en la pantalla antes de aceptar.)*

### 1.2 Respaldo programado (exportación diaria)
Es una copia completa que se guarda aparte, por si el problema se descubre tarde.

1. Misma pantalla: **Firestore Database** > **Disaster recovery**.
2. En **Scheduled backups** (Respaldos programados) pulsa **Create schedule** (Crear programación).
3. Frecuencia: **Daily** (diaria). Retención: **14 días** (o más, si el presupuesto lo permite).
4. Guarda. Verifica que aparezca el primer respaldo al día siguiente.

*Alternativa por comando* (si prefieres, con `gcloud` ya conectado al proyecto):
`gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=14d`

### 1.3 Ensayar UNA restauración (importante)
Un respaldo que nunca se probó no es un respaldo.
1. En **Disaster recovery**, elige un respaldo y **Restore** hacia una base **nueva de pruebas** (nunca sobre la real).
2. Abre la base de pruebas y revisa que estén las colecciones principales (`proyectos`, `trabajadores`, `organizaciones`).
3. Anota fecha y quién lo hizo en este archivo (sección 9).
4. Borra la base de pruebas para no pagar de más.

### 1.4 Fotos y documentos (Storage)
Si Firebase Storage está activado, también necesita respaldo (por ejemplo, copiar el bucket a otro bucket una vez a la semana). Si **no** está activado, anótalo aquí: *"Storage no se usa"* (el `.bat` antiguo decía que no estaba activado; confírmalo).

---

## 2. Volver a la versión anterior de la web (rollback en Vercel)

Úsalo si publicaste algo y la página quedó rota.

1. Entra a <https://vercel.com> > proyecto de ObraPro > pestaña **Deployments**.
2. Busca el último despliegue **que funcionaba** (estado **Ready**, etiqueta *Production* o uno anterior con fecha conocida).
3. Pulsa los tres puntos **⋯** a la derecha de ese despliegue y elige **Instant Rollback** (o **Promote to Production**, según lo que ofrezca tu pantalla). Confirma.
4. Espera unos segundos y abre el sitio. Revisa `/api/salud`: debe decir `"estado":"ok"`, y la `version` debe ser la del despliegue al que volviste.
5. Importante: después de un rollback, Vercel **deja de publicar automáticamente** los cambios nuevos hasta que vuelvas a promover uno. Cuando el arreglo esté listo, en **Deployments** pulsa **Promote** sobre el despliegue nuevo.

**Lo que el rollback NO deshace:** los datos de Firestore, las reglas y los índices (viven en Firebase, no en Vercel). Si el problema es de datos, ve a la sección 1.

---

## 3. Qué alertas existen y cómo probarlas

### 3.1 Qué avisa hoy el sistema
| Qué falló | Cómo te enteras |
|---|---|
| Un cron (indicadores UF/UTM, parámetros legales, plazos, vencimientos de RR.HH., licitaciones, reporte semanal) falló mientras corría | Alerta en la colección `alertas_sistema` + **correo a `ALERTAS_EMAIL`** (una por origen y por día) |
| El limitador de peticiones (Redis/Upstash) dejó de responder | Mismo aviso, gravedad "aviso" (el sistema sigue, con un límite menos preciso) |
| Un error inesperado en una ruta de la API (error 500) | **Sentry** (si tiene DSN) con el código `requestId` que ve el usuario |
| La página entera falla en el navegador | Sentry (errores del navegador) |
| El sitio completo no responde | **Solo si activas el monitor externo (sección 4)** |

**Ojo:** Vercel Hobby guarda los registros **1 hora**. Por eso el correo y Sentry son lo único que queda de una falla de anoche.
**Hueco conocido:** si un cron **nunca llega a ejecutarse** (por ejemplo, falta `CRON_SECRET`), no hay aviso: el monitor de la sección 4 no lo ve todavía. Pendiente: "latido" de crons (ver sección 8).

### 3.2 Probar que el correo de alertas llega (hazlo UNA vez, hoy)
1. Confirma en Vercel > Settings > Environment Variables (Production) que **existen** (solo mira que estén, sin copiar valores): `ALERTAS_EMAIL`, y el correo: o `SMTP_HOST/PORT/USER/PASS/FROM`, o `RESEND_API_KEY` + `RESEND_FROM_EMAIL` con dominio verificado.
2. Entra al sitio como administrador > **Configuración > Correo y avisos**. La pantalla debe decir que el correo está listo y no mostrar problemas en rojo (si el remitente es "De pruebas", solo entrega a tu propio correo).
3. Pide a quien te ayuda con el código que ejecute en el computador del proyecto (con `.env.local` de producción):
   `npx tsx scripts/alerta-prueba.ts --enviar`
   Debe llegar un correo con el asunto "Alerta de PRUEBA…" a `ALERTAS_EMAIL`. Revisa también la carpeta de spam.
4. Si no llega: revisa de nuevo el paso 2 y 1. No sigas hasta que llegue.

### 3.3 Probar Sentry
1. En Vercel confirma que existe `NEXT_PUBLIC_SENTRY_DSN` (Production). Como empieza con `NEXT_PUBLIC_`, si la cambias hay que **volver a desplegar**.
2. En Vercel > Settings > Environment Variables, deja marcada la opción **"Automatically expose System Environment Variables"** (así el navegador también conoce el commit y el ambiente).
3. En Sentry crea una alerta por correo para "error nuevo" (Alerts > Create Alert).
4. Provoca un error de prueba en producción (pide ayuda técnica) y confirma que aparece en Sentry con la `release` igual al código del commit.
- Qué NO viaja a Sentry: RUT, correos, tokens, cuerpos de peticiones ni cookies (se tapan antes de enviar).

---

## 4. Monitor externo gratuito para `/api/salud`

La ruta pública `GET /api/salud` responde en 1 segundo:
`{"estado":"ok","version":"abc1234","firestore":"ok","hora":"…"}` con código **200**, o **503** si Firestore no responde (no muestra ningún dato de clientes ni secretos).

**UptimeRobot (gratis, 50 monitores, revisa cada 5 minutos):**
1. Crea cuenta en <https://uptimerobot.com>.
2. **Add New Monitor** > tipo **HTTP(s)**.
3. Nombre: `ObraPro salud`. URL: `https://TU-DOMINIO/api/salud` (usa el dominio real de producción).
4. Intervalo: 5 minutos.
5. En **Alert contacts** agrega tu correo (y el de una segunda persona).
6. Guarda. Si el sitio se cae 2 revisiones seguidas, te llega un correo.
7. (Opcional) Pestaña **Status pages**: crea una página pública simple para tus clientes.

Alternativas gratuitas: Better Stack, Healthchecks.io.

---

## 5. Publicar reglas e índices de Firestore

Los cambios en `firestore.rules` y `firestore.indexes.json` **no se publican solos** con Vercel. Haz doble clic en `desplegar-reglas-firestore.bat`. Hace tres pasos y se detiene entre ellos:

1. **Reglas:** publica `firestore.rules`.
2. **Muestra los índices que hay hoy en producción** (`firebase firestore:indexes`) para que los compares con el archivo.
3. **Índices:** publica `firestore.indexes.json`.

> **IMPORTANTE en el paso 3:** si en producción existen índices que **no están** en el archivo (por ejemplo, creados a mano en la consola), Firebase pregunta si quieres **borrarlos**. **Responde `N` (no) para conservarlos.** Un índice borrado por error hace fallar pantallas hasta que se reconstruye (minutos u horas). Solo responde `Y` si tienes la seguridad de que ese índice ya no se usa.
> Por eso el `.bat` nunca usa la opción que borra sin preguntar.

- Los índices nuevos tardan de unos minutos a media hora en construirse. Estado: Firebase > Firestore > pestaña **Indexes** (deben quedar en "Enabled").
- Mientras un índice se construye, las pantallas que lo usan pueden mostrar error. Haz esto **antes** de publicar la versión de la web que los necesita.
- Hay una prueba automática (`firestoreIndexesConsultas.test.ts`) que avisa si alguien escribe una consulta que necesita un índice que no existe.

### 5.1 Campana de notificaciones (desde el 30-dic-2026)

La campana ahora pide a Firestore solo los avisos de cada usuario. Para que eso rija:

1. Publica los índices con `desplegar-reglas-firestore.bat` (paso 3). Mientras el índice nuevo de `notificaciones` se construye, la campana sigue funcionando a la manera antigua, más cara.
2. Completa los avisos antiguos (sin esto no aparecen en la campana). Primero simula y después aplica:
   - `npx tsx scripts/notificaciones-audiencia.ts`
   - `$env:CONFIRMAR_PROYECTO="<id del proyecto>"; npx tsx scripts/notificaciones-audiencia.ts --apply`
3. Enciende el borrado automático: consola de Firebase > **Firestore Database** > pestaña **Time-to-live (TTL)** > **Create policy**. Colección `notificaciones`, campo `expiraEn`. Los avisos se borran solos 90 días después de creados. Requiere el plan Blaze; el borrado se cobra como borrado normal (muy barato).

---

## 6. Límite de solicitudes (anti-abuso) y Redis

- Variables: el sistema acepta `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` **o** `KV_REST_API_URL` + `KV_REST_API_TOKEN` (las que crea Vercel). Basta con **uno** de los dos pares completos.
- Si Redis no está configurado o **no responde** (más de 1,5 s o con error): el sistema **no deja todo abierto**; aplica un límite en memoria de cada servidor (login y rutas de autenticación: 10 por minuto por IP). Es menos preciso, pero frena la fuerza bruta. Además llega un aviso por correo.

---

## 7. Scripts que escriben o borran datos (para quien mantiene el código)

Todos **simulan por defecto**. Para escribir de verdad hay que agregar `--apply` **y** `CONFIRMAR_PROYECTO=<id del proyecto>` (contra el emulador local no se pide). Antes: respaldo (sección 1) y mirar la simulación.
`scripts/upgrade_owner.ts` ya no trae ningún UID fijo: se pasa con `--uid`. No lo uses con clientes que deban pagar.

---

## 8. Lo que todavía NO está resuelto (decisiones tuyas)

- **Plan de Vercel:** los términos de Vercel (sección 4, revisados el 30-dic-2026) dicen que el plan Hobby es solo para uso personal o no comercial. Cobrar a empresas con ObraPro es uso comercial, así que **hay que pasar a Pro (US$20 al mes por asiento de desarrollador) antes de cobrar**. Hobby además guarda registros 1 hora y pausa el proyecto si se pasa de lo incluido.
- **Latido de los crons:** que cada cron deje "estuve vivo" y el monitor avise si pasan 36 horas sin señal (hoy un cron que nunca arranca no avisa).
- **Panel de no conformidades:** lee proyecto por proyecto desde el navegador; arreglarlo bien requiere una consulta por grupo de colecciones y su regla de Firestore (lo hace el equipo de reglas).
- **Dependencias con vulnerabilidades que quedan:** `jspdf` (crítica; el arreglo exige subir a la versión 4, un cambio mayor que hay que probar con los PDF), `firebase` (alta; arreglo en versión 13), `exceljs` (alta; sin arreglo compatible). Detalle en el informe técnico.
- **Protección de rama en GitHub:** pasos en `docs/PROTECCION_DE_RAMA.md`.
- **Cobertura de Sentry:** hoy capturan las rutas que usan el manejador común de errores y los errores no atrapados; las rutas que atrapan su propio error y responden 500 a mano aún no reportan.

---

## 9. Registro de pruebas hechas (rellénalo tú)

| Fecha | Qué se probó | Quién | Resultado |
|---|---|---|---|
|  | PITR encendido (captura de la consola) |  |  |
|  | Respaldo diario creado y primer respaldo visible |  |  |
|  | Restauración ensayada en base de pruebas |  |  |
|  | Correo de alerta recibido (`alerta-prueba`) |  |  |
|  | Error de prueba visible en Sentry |  |  |
|  | Rollback de Vercel ensayado y `/api/salud` correcto |  |  |
|  | Monitor externo recibiendo 200 |  |  |

---

## 10. Lista final GO / NO-GO para empezar a cobrar

Marca solo con evidencia (captura o comando). **Si falta una casilla de la sección A, la respuesta es NO-GO.**

### A. Bloqueantes
- [ ] `CRON_SECRET` existe en Vercel Production y una llamada manual a un cron con la clave responde 200
- [ ] PITR de Firestore encendido y visible en la consola
- [ ] Respaldo programado diario de Firestore (y de Storage si se usa), con retención definida
- [ ] Una restauración ensayada y anotada (sección 9)
- [ ] `ALERTAS_EMAIL` definido y correo de alerta de prueba recibido en una bandeja real
- [ ] Correo del sistema operativo (SMTP completo o Resend con dominio verificado); pantalla Configuración > Correo sin problemas
- [ ] `NEXT_PUBLIC_SENTRY_DSN` real en Vercel y un error de prueba visible en Sentry con su `release`
- [ ] Decisión escrita sobre el plan de Vercel (Pro, o riesgo de Hobby aceptado por escrito)
- [ ] Reglas **e índices** de Firestore publicados desde esta versión (`desplegar-reglas-firestore.bat`) y todos los índices en estado "Enabled"

### B. Configuración
- [ ] Variables de Production confirmadas (solo que existan): Firebase (servidor y navegador), `NEXT_PUBLIC_APP_URL`, `CRON_SECRET`, `ALERTAS_EMAIL`, correo, Redis (`UPSTASH_*` o `KV_*`), Sentry, `GEMINI_API_KEY`, `MERCADO_PUBLICO_TICKET`, Flow
- [ ] `FLOW_BASE_URL=https://www.flow.cl/api` si se cobra (sin ella usa el sandbox)
- [ ] **No existen** en Production: `STAGING_PASSWORD`, `PORTAL_IMPERSONACION_DEV`, `NEXT_PUBLIC_USE_EMULATORS`, `SKIP_ENV_VALIDATION`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`
- [ ] Clave web de Firebase con restricción de dominio (Google Cloud > Credenciales)
- [ ] Firebase Storage activado y `storage.rules` publicado (o confirmado que no se usa)

### C. Calidad
- [ ] `CI / ci` en verde en el commit exacto que se publica
- [ ] Protección de rama activa (`docs/PROTECCION_DE_RAMA.md`)
- [ ] `npm audit --omit=dev` sin críticas (o la excepción de `jspdf` aceptada por escrito)
- [ ] Prueba manual en un teléfono: login, portal del trabajador, marcar asistencia por QR, parte diario

### D. Operación
- [ ] `/api/salud` monitoreado (sección 4) y respondiendo 200
- [ ] Rollback de Vercel ensayado una vez (sección 2)
- [ ] Escrito quién recibe las alertas, quién responde y en cuánto tiempo
- [ ] Mensaje al cliente definido para una caída de más de 1 hora
