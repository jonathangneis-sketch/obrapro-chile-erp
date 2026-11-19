# Correo y avisos de sistema — diagnóstico y Parte 20 (18-nov-2026)

## Lo que se encontró en producción

- **El remitente es el de pruebas de Resend.** Todos los correos del sistema que
  llegaron en 90 días (avisos de Previred, inicio de sesión, recuperación de
  clave, una liquidación de prueba) vienen de `onboarding@resend.dev`. Resend
  solo entrega ese remitente al correo dueño de la cuenta; a cualquier otro
  destinatario responde 403 ([documentación de Resend](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)).
  Consecuencia: **ningún trabajador ni usuario distinto del dueño recibe
  liquidaciones, invitaciones, avisos de vencimiento ni recuperación de clave.**
- Siete módulos hablaban directo con Resend, sin reintentos ni registro. Un
  correo fallido solo dejaba un log, y en el plan de Vercel el log dura 1 hora.
- Solo el cron de Previred avisaba al fallar, y ni ese siempre: el 13-nov se
  cortó por el límite de 60 s sin aviso.
- El centro de notificaciones de la aplicación es solo del navegador (sin
  servidor) y no hay notificaciones push.

## Qué cambió (Parte 20)

- Transporte único `src/lib/services/email/transporteResend.ts`: reintentos solo
  ante fallas transitorias, clasificación del error (incluido
  `remitente_de_prueba`), bitácora `correos_salientes` y aviso cuando un correo
  no sale.
- `avisarFalla` (`src/lib/services/avisoFallos.ts`): una alerta por origen y día
  en `alertas_sistema` + correo a `ALERTAS_EMAIL`. El aviso al dueño funciona
  incluso con el remitente de pruebas, porque `ALERTAS_EMAIL` es su correo.
- `ejecutarCronVigilado` en los cinco cron: avisa por excepción y antes del corte
  por tiempo.
- `GET /api/salud/correo` (SUPER_ADMIN/ADMIN): estado de la configuración y lista
  de problemas en castellano.

## Opción sin costo: enviar con Gmail por SMTP (Parte 22)

Sin dominio propio, Resend no puede entregar a terceros. La Parte 22 agrega
envío por SMTP: con una cuenta de Gmail los correos llegan a cualquier
destinatario, gratis. Google limita la cantidad diaria de envíos de las cuentas
gratuitas; para el volumen de una constructora chica alcanza. Pasos (los hace
el dueño, porque son credenciales de su cuenta):

1. En la cuenta de Google que enviará los correos (idealmente una creada para
   la empresa, no la personal): Seguridad → activar la **Verificación en dos
   pasos**.
2. Seguridad → **Contraseñas de aplicaciones** → crear una llamada «ObraPro».
   Google muestra un código de 16 letras (se ve una sola vez).
3. En Vercel → proyecto `obrapro-chile` → Settings → Environment Variables,
   para *Production*:
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `465`
   - `SMTP_USER` = la dirección de Gmail
   - `SMTP_PASS` = el código de 16 letras (marcarla como *Sensitive*)
4. Volver a desplegar (Deployments → el último → Redeploy).
5. Configuración → Correo y avisos debe decir «Proveedor: SMTP» y «Todo en
   orden».

Si algún día hay dominio propio, se borran las cuatro variables `SMTP_*` y el
sistema vuelve a Resend solo.

## Lo que falta y es del dueño (no se puede hacer desde el código)

1. **Verificar un dominio propio en Resend** ([guía oficial](https://resend.com/docs/add-a-domain)):
   en resend.com/domains → *Add Domain*. Resend recomienda un subdominio (por
   ejemplo `avisos.tudominio.cl`). Copiar los registros DNS que muestra la
   pestaña *Records* (DKIM y SPF, y el de *Return-Path* en `send.`) en el
   proveedor del dominio, exactamente como aparecen; si el DNS está en
   Cloudflare, los CNAME van sin proxy. Suele verificar en 15 minutos (hasta 72
   horas). Después, agregar un registro DMARC.
2. En Vercel, cambiar `RESEND_FROM_EMAIL` a una dirección de ese dominio
   (por ejemplo `ObraPro <rrhh@avisos.tudominio.cl>`) en *Production* y
   *Preview*, y volver a desplegar.
3. Comprobar en Configuración → Correo y avisos que diga «Todo en orden».
4. Desplegar las reglas de Firestore (`desplegar-reglas-firestore.bat`): agregan
   la regla de `correos_salientes`. Sin desplegarlas la bitácora igual se
   escribe (Admin SDK); solo no se puede leer desde la aplicación.

## Pendiente técnico (no incluido aquí)

- Webhook de Resend (entregado / rebotado / queja) y lista de supresión.
- Centro de notificaciones con servidor (colección `notificaciones`, campana),
  preferencias por usuario y baja de un clic.
- Conciliación nocturna del ledger: bloqueada a propósito (Parte 21). La mano de
  obra y los equipos suben el costo de la partida sin escribir en el
  `cost_ledger`; corregir el rollup contra el ledger borraría ese costo. Antes de
  programarla, esos caminos deben escribir también en el ledger.
